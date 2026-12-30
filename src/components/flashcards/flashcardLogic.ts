import type { CardMark, Deck, Flashcard, StudyFilter, StudySession, StudyStats } from '../../types/Flashcard';

/** Cards studied before each memory match. */
export const GROUP_SIZE = 10;
/** Size of a Rescue Deck hand. */
export const RESCUE_SIZE = 20;
export const DEFAULT_GOAL = 10;

/** Days until the next review, by how many times in a row a card has been known. */
const KNOWN_GAPS = [7, 14, 30, 60, 120];
const PARTIAL_GAP = 3;
const UNKNOWN_GAP = 1;

export const emptyStats = (): StudyStats => ({ goal: DEFAULT_GOAL, days: {}, rescueDoneOn: null });

export function addDays(day: string, amount: number): string {
    const [y, m, d] = day.split('-').map(Number);
    const date = new Date(y, m - 1, d + amount);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** What answering a card does to it. */
export function schedule(card: Flashcard, mark: CardMark, today: string): Flashcard {
    let level = card.level;
    let gap = UNKNOWN_GAP;
    if (mark === 'known') {
        // Answering "Known" twice on the same day doesn't push the review further away
        const again = card.status === 'known' && card.lastReviewed === today;
        level = again ? card.level : card.level + 1;
        gap = KNOWN_GAPS[Math.min(Math.max(level, 1), KNOWN_GAPS.length) - 1];
    } else if (mark === 'partial') {
        level = 0;
        gap = PARTIAL_GAP;
    } else {
        level = 0;
    }
    return { ...card, status: mark, level, due: addDays(today, gap), lastReviewed: today };
}

export interface DeckStats {
    total: number;
    known: number;
    partial: number;
    unknown: number;
    fresh: number;
    /** 0-100: share of cards answered at least once. */
    studied: number;
}

export function deckStats(cards: Flashcard[]): DeckStats {
    const stats = { total: cards.length, known: 0, partial: 0, unknown: 0, fresh: 0, studied: 0 };
    for (const card of cards) {
        if (card.status === 'new') stats.fresh += 1;
        else stats[card.status] += 1;
    }
    stats.studied = stats.total ? Math.round(((stats.total - stats.fresh) / stats.total) * 100) : 0;
    return stats;
}

/** "Unknown only" includes cards you haven't answered yet. */
export function poolFor(cards: Flashcard[], filter: StudyFilter): Flashcard[] {
    if (filter === 'partial') return cards.filter(c => c.status === 'partial');
    if (filter === 'unknown') return cards.filter(c => c.status === 'unknown' || c.status === 'new');
    return cards;
}

export function shuffle<T>(list: T[], rand: () => number = Math.random): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

/** Studied cards whose review day has arrived, the longest overdue first. */
export function duePile(cards: Flashcard[], today: string): Flashcard[] {
    return cards
        .filter(c => c.status !== 'new' && c.due !== null && c.due <= today)
        .sort((a, b) => a.due!.localeCompare(b.due!));
}

/**
 * Cards you don't know yet, taken one deck at a time so as many decks as possible take part,
 * starting with the decks you haven't played for the longest. Topped up with "Partially known".
 */
export function rescueHand(decks: Deck[], cards: Flashcard[], rand: () => number = Math.random, size = RESCUE_SIZE): string[] {
    const ordered = shuffle(decks, rand).sort((a, b) => (a.lastPlayedAt ?? '').localeCompare(b.lastPlayedAt ?? ''));
    const hand: string[] = [];

    const deal = (wanted: (c: Flashcard) => boolean) => {
        const piles = ordered.map(deck => shuffle(cards.filter(c => c.deckId === deck.id && wanted(c)), rand));
        let dealt = true;
        while (dealt && hand.length < size) {
            dealt = false;
            for (const pile of piles) {
                if (hand.length >= size) break;
                const card = pile.pop();
                if (card) {
                    hand.push(card.id);
                    dealt = true;
                }
            }
        }
    };

    deal(c => c.status === 'new' || c.status === 'unknown');
    if (hand.length < size) deal(c => c.status === 'partial');
    return shuffle(hand, rand);
}

/** Takes a card deleted mid-study out of the hand. If that ends the hand, its last group still gets a memory match. */
export function dropFromSession(session: StudySession, cardId: string): StudySession {
    const next = pruneSession(session, id => id !== cardId);
    const unmatched = next.done >= next.queue.length && next.done % GROUP_SIZE !== 0;
    return unmatched ? { ...next, matchPending: true } : next;
}

/**
 * A review hand left over from an earlier day also takes in the cards that have come due since,
 * so that finishing it really does finish the day.
 */
export function topUpReview(session: StudySession, cards: Flashcard[], today: string, startedOn: string): StudySession {
    if (startedOn >= today) return session;
    const have = new Set(session.queue);
    const added = duePile(cards, today).map(c => c.id).filter(id => !have.has(id));
    return added.length ? { ...session, queue: [...session.queue, ...added] } : session;
}

/** The cards of the group you're in (or, when its match is due, the group that just ended). */
export function currentGroup(session: StudySession): { start: number; end: number; ids: string[] } {
    const from = session.matchPending ? session.done - 1 : session.done;
    const start = Math.floor(Math.max(from, 0) / GROUP_SIZE) * GROUP_SIZE;
    const end = session.matchPending ? session.done : Math.min(start + GROUP_SIZE, session.queue.length);
    return { start, end, ids: session.queue.slice(start, end) };
}

export function answerInSession(session: StudySession): StudySession {
    const done = Math.min(session.done + 1, session.queue.length);
    return { ...session, done, matchPending: done % GROUP_SIZE === 0 || done === session.queue.length };
}

/** Forgets cards that were deleted since the hand was dealt. */
export function pruneSession(session: StudySession, exists: (id: string) => boolean): StudySession {
    const queue = session.queue.filter(exists);
    const done = session.queue.slice(0, session.done).filter(exists).length;
    return { ...session, queue, done, matchPending: session.matchPending && done > 0 };
}

export function recordAnswer(stats: StudyStats, today: string): StudyStats {
    const oldest = addDays(today, -400);
    const days = Object.fromEntries(Object.entries(stats.days).filter(([day]) => day >= oldest));
    days[today] = (days[today] ?? 0) + 1;
    return { ...stats, days };
}

/** Days in a row with the goal met. Today only counts once it is met, but doesn't break the run before that. */
export function streak(stats: StudyStats, today: string): { today: number; days: number } {
    const met = (day: string) => (stats.days[day] ?? 0) >= stats.goal;
    let day = met(today) ? today : addDays(today, -1);
    let days = 0;
    while (met(day)) {
        days += 1;
        day = addDays(day, -1);
    }
    return { today: stats.days[today] ?? 0, days };
}
