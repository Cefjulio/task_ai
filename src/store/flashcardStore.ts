import { create } from 'zustand';
import toast from 'react-hot-toast';
import { supabase } from '@/services/supabase/supabaseClient';
import type { CardMark, Deck, Flashcard, StudySession, StudyStats } from '@/types/Flashcard';
import { emptyStats, recordAnswer, schedule, streak } from '@/components/flashcards/flashcardLogic';
import { todayStr } from '@/utils/dailyLogic';
import { celebrateMilestone } from '@/utils/celebrate';
import { repairQuotes } from '@/components/flashcards/csv';

/**
 * Decks and cards are stored one row each, so answering a card only rewrites that card.
 * The database is the only copy: nothing is cached in the browser.
 */

export type FlashcardStatus = 'loading' | 'ready' | 'needs-setup' | 'error';

interface FlashcardState {
    status: FlashcardStatus;
    decks: Deck[];
    cards: Flashcard[];
    stats: StudyStats;
    sessions: Record<string, StudySession>;
    /** Pairs of look-alike cards you chose to keep. */
    keptPairs: string[];
    /** A study screen is open: pop-ups stay out of the way. */
    playing: boolean;

    load: () => Promise<void>;
    saveDeck: (deck: Deck) => Promise<boolean>;
    removeDeck: (id: string) => Promise<boolean>;
    saveCards: (cards: Flashcard[]) => Promise<boolean>;
    removeCard: (id: string) => Promise<boolean>;
    /** Empties a deck but keeps the deck itself (cover, category, tags). */
    removeAllCards: (deckId: string) => Promise<boolean>;
    /** Removes the chosen cards (in short groups, so the request never gets too long). */
    removeCards: (ids: string[]) => Promise<boolean>;
    /** An answer given while studying: moves the card, counts towards today and stamps its deck. */
    answer: (cardId: string, mark: CardMark) => void;
    /** Changing a card's mark by hand from the card list; doesn't count as studying. */
    setMark: (cardId: string, mark: CardMark) => void;
    saveSession: (session: StudySession) => void;
    clearSession: (key: string) => void;
    setGoal: (goal: number) => void;
    completeRescue: () => void;
    /** Every card of the Rescue or Review hand has been answered today. */
    clearForToday: (kind: 'rescue' | 'review') => void;
    /** Two look-alike cards you want to keep: don't list them as duplicates again. */
    keepBoth: (pair: string) => void;
    setPlaying: (playing: boolean) => void;
}

const PAGE = 1000; // Supabase returns at most this many rows per request
const BATCH = 200;
const DELETE_BATCH = 100; // ids travel in the web address, so keep each group short

const missingTable = (error: { code?: string; message?: string }) =>
    error.code === '42P01' || error.code === 'PGRST205' || /flashcard_\w+.*(not exist|schema cache)|could not find the table/i.test(error.message ?? '');

const readAll = async (table: string, columns: string, orderBy: string) => {
    const rows: any[] = [];
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase.from(table).select(columns).order(orderBy).range(from, from + PAGE - 1);
        if (error) return { rows, error };
        rows.push(...(data ?? []));
        if ((data ?? []).length < PAGE) return { rows, error: null };
    }
};

// Writes run one after another, so a slow older save can never land on top of a newer one
let queue: Promise<unknown> = Promise.resolve();
let pending = 0;
let writes = 0;

const now = () => new Date().toISOString();
const cardRow = (card: Flashcard) => ({ id: card.id, deck_id: card.deckId, data: card, updated_at: now() });

export const useFlashcardStore = create<FlashcardState>((set, get) => {
    const write = (run: () => PromiseLike<{ error: { message: string } | null }>): Promise<boolean> => {
        pending += 1;
        writes += 1;
        const result = queue.then(async () => {
            try {
                const { error } = await run();
                if (error) throw new Error(error.message);
                return true;
            } catch (e) {
                console.error('Flashcard save failed', e);
                toast.error('Couldn’t save that. Check your connection and try again.', { id: 'flashcard-save' });
                return false;
            } finally {
                pending -= 1;
            }
        });
        queue = result;
        // After a failure, show what is really saved
        void result.then(ok => { if (!ok && pending === 0) void get().load(); });
        return result;
    };

    const saveState = (key: string, data: unknown) => write(() => supabase.from('flashcard_state').upsert({ key, data, updated_at: now() }));

    const saveStats = (stats: StudyStats) => {
        set({ stats });
        void saveState('stats', stats);
    };

    const replaceCard = (card: Flashcard) => set({ cards: get().cards.map(c => (c.id === card.id ? card : c)) });

    return {
        status: 'loading',
        decks: [],
        cards: [],
        stats: emptyStats(),
        sessions: {},
        keptPairs: [],
        playing: false,

        load: async () => {
            const before = writes;
            const [decks, cards, state] = await Promise.all([
                readAll('flashcard_decks', 'id, data', 'id'),
                readAll('flashcard_cards', 'id, data', 'id'),
                readAll('flashcard_state', 'key, data', 'key'),
            ]);
            // Something was saved while we were reading: what we just read may already be old
            if (pending > 0 || writes !== before) return;
            const error = decks.error ?? cards.error ?? state.error;
            if (error) {
                if (missingTable(error)) set({ status: 'needs-setup' });
                else if (get().status !== 'ready') set({ status: 'error' });
                return;
            }
            let stats = emptyStats();
            const sessions: Record<string, StudySession> = {};
            let keptPairs: string[] = [];
            for (const row of state.rows) {
                if (row.key === 'stats') stats = { ...stats, ...row.data };
                else if (row.key === 'distinct') keptPairs = row.data.pairs ?? [];
                else if (String(row.key).startsWith('session:')) sessions[row.data.key] = row.data;
            }
            const allDecks = decks.rows.map(r => r.data as Deck).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            const allCards = cards.rows.map(r => r.data as Flashcard).sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
            set({ status: 'ready', stats, sessions, keptPairs, decks: allDecks, cards: allCards });

            // Mend text from an earlier import that wrote quotation marks as "%22"
            for (const deck of allDecks) {
                const title = repairQuotes(deck.title);
                const description = repairQuotes(deck.description);
                if (title !== deck.title || description !== deck.description) void get().saveDeck({ ...deck, title, description });
            }
            const mended = allCards
                .map(c => ({ ...c, front: repairQuotes(c.front), back: repairQuotes(c.back) }))
                .filter((c, i) => c.front !== allCards[i].front || c.back !== allCards[i].back);
            if (mended.length) void get().saveCards(mended);
        },

        saveDeck: deck => {
            const exists = get().decks.some(d => d.id === deck.id);
            set({ decks: exists ? get().decks.map(d => (d.id === deck.id ? deck : d)) : [deck, ...get().decks] });
            return write(() => supabase.from('flashcard_decks').upsert({ id: deck.id, data: deck, updated_at: now() }));
        },

        removeDeck: id => {
            set({ decks: get().decks.filter(d => d.id !== id), cards: get().cards.filter(c => c.deckId !== id) });
            get().clearSession(`deck:${id}`);
            return write(() => supabase.from('flashcard_decks').delete().eq('id', id)); // its cards go with it
        },

        saveCards: cards => {
            const incoming = new Map(cards.map(c => [c.id, c]));
            const kept = get().cards.map(c => {
                const next = incoming.get(c.id);
                incoming.delete(c.id);
                return next ?? c;
            });
            set({ cards: [...kept, ...incoming.values()] });
            let last: Promise<boolean> = Promise.resolve(true);
            for (let i = 0; i < cards.length; i += BATCH) {
                const rows = cards.slice(i, i + BATCH).map(cardRow);
                last = write(() => supabase.from('flashcard_cards').upsert(rows));
            }
            return last;
        },

        removeCard: id => {
            set({ cards: get().cards.filter(c => c.id !== id) });
            return write(() => supabase.from('flashcard_cards').delete().eq('id', id));
        },

        removeAllCards: deckId => {
            set({ cards: get().cards.filter(c => c.deckId !== deckId) });
            get().clearSession(`deck:${deckId}`);
            return write(() => supabase.from('flashcard_cards').delete().eq('deck_id', deckId));
        },

        removeCards: async ids => {
            const gone = new Set(ids);
            set({ cards: get().cards.filter(c => !gone.has(c.id)) });
            const saved: Promise<boolean>[] = [];
            for (let i = 0; i < ids.length; i += DELETE_BATCH) {
                const chunk = ids.slice(i, i + DELETE_BATCH);
                saved.push(write(() => supabase.from('flashcard_cards').delete().in('id', chunk)));
            }
            return (await Promise.all(saved)).every(Boolean);
        },

        answer: (cardId, mark) => {
            const card = get().cards.find(c => c.id === cardId);
            if (!card) return;
            const today = todayStr();
            const next = schedule(card, mark, today);
            replaceCard(next);
            void write(() => supabase.from('flashcard_cards').upsert(cardRow(next)));

            const stats = recordAnswer(get().stats, today);
            saveStats(stats);
            if (stats.days[today] === stats.goal) {
                celebrateMilestone(`Daily goal reached! 🔥 ${streak(stats, today).days}-day streak`);
            }

            const deck = get().decks.find(d => d.id === card.deckId);
            if (deck && deck.lastPlayedAt?.slice(0, 10) !== now().slice(0, 10)) void get().saveDeck({ ...deck, lastPlayedAt: now() });
        },

        setMark: (cardId, mark) => {
            const card = get().cards.find(c => c.id === cardId);
            if (card) void get().saveCards([schedule(card, mark, todayStr())]);
        },

        saveSession: session => {
            set({ sessions: { ...get().sessions, [session.key]: session } });
            void saveState(`session:${session.key}`, session);
        },

        clearSession: key => {
            if (!get().sessions[key]) return;
            const sessions = { ...get().sessions };
            delete sessions[key];
            set({ sessions });
            void write(() => supabase.from('flashcard_state').delete().eq('key', `session:${key}`));
        },

        setGoal: goal => saveStats({ ...get().stats, goal }),

        completeRescue: () => {
            const today = todayStr();
            if (get().stats.rescueDoneOn !== today) saveStats({ ...get().stats, rescueDoneOn: today });
        },

        clearForToday: kind => {
            const today = todayStr();
            const { stats } = get();
            if (stats.clearedOn?.[kind] !== today) saveStats({ ...stats, clearedOn: { ...stats.clearedOn, [kind]: today } });
        },

        keepBoth: pair => {
            if (get().keptPairs.includes(pair)) return;
            const keptPairs = [...get().keptPairs, pair];
            set({ keptPairs });
            void saveState('distinct', { pairs: keptPairs });
        },

        setPlaying: playing => set({ playing }),
    };
});

void useFlashcardStore.getState().load();

// Pick up changes made on another device when you come back to this one
if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => void useFlashcardStore.getState().load());
}
