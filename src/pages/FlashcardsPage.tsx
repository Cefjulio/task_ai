import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CopyCheck, FileUp, Plus } from 'lucide-react';
import { cn } from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/SearchInput';
import { useTaskStore } from '@/store/taskStore';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useNavStore } from '@/store/navStore';
import type { Flashcard, StudySession } from '@/types/Flashcard';
import { deckStats, duePile, pruneSession, rescueHand, RESCUE_SIZE, streak, topUpReview } from '@/components/flashcards/flashcardLogic';
import { DeckTile } from '@/components/flashcards/DeckCover';
import { DeckDetail } from '@/components/flashcards/DeckDetail';
import { DeckFormModal } from '@/components/flashcards/DeckFormModal';
import { DuplicatesModal } from '@/components/flashcards/DuplicatesModal';
import { CardFormModal } from '@/components/flashcards/CardFormModal';
import { ImportModal } from '@/components/flashcards/ImportModal';
import { StudyPlayer } from '@/components/flashcards/StudyPlayer';
import { FolderView, ViewToggle, useShelfView } from '@/components/folders/FolderView';
import { FolderPickerHost } from '@/components/folders/FolderModals';
import { DuoButton, colorOf, plainText, quietButton } from '@/components/flashcards/ui';
import { todayStr } from '@/utils/dailyLogic';

type Special = 'rescue' | 'review';

/** The saved hand for a key, if there is still something left to do in it. */
const unfinished = (key: string): StudySession | null => {
    const { sessions, cards } = useFlashcardStore.getState();
    const saved = sessions[key];
    if (!saved) return null;
    let session = pruneSession(saved, id => cards.some(c => c.id === id));
    if (key === 'review') session = topUpReview(session, cards, todayStr(), todayStr(new Date(session.startedAt)));
    return session.done < session.queue.length || session.matchPending ? session : null;
};

interface SpecialTileProps {
    color: string;
    emoji: string;
    title: string;
    text: string;
    action: string;
    disabled?: boolean;
    onClick: () => void;
}

const SpecialTile: React.FC<SpecialTileProps> = ({ color, emoji, title, text, action, disabled, onClick }) => {
    const c = colorOf(color);
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className="flex min-w-0 items-center gap-3 rounded-3xl border-b-[6px] p-4 text-left text-white transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 disabled:pointer-events-none disabled:opacity-50"
            style={{ backgroundColor: c.base, borderColor: c.shade }}
        >
            <span className="text-4xl" aria-hidden>{emoji}</span>
            <span className="min-w-0 flex-1">
                <span className="block text-base font-black">{title}</span>
                <span className="block text-xs font-bold text-white/85">{text}</span>
            </span>
            <span className="shrink-0 rounded-xl bg-white/25 px-3 py-2 text-[11px] font-black uppercase tracking-wider">{action}</span>
        </button>
    );
};

export const FlashcardsPage: React.FC = () => {
    const { status, decks, cards, stats, sessions, load, setGoal } = useFlashcardStore();
    const tags = useTaskStore(s => s.tags);
    const [deckId, setDeckId] = useState<string | null>(null);
    const [playing, setPlaying] = useState<StudySession | null>(null);
    const [deckForm, setDeckForm] = useState<{ id: string | null } | null>(null);
    const [cardForm, setCardForm] = useState<{ card: Flashcard | null } | null>(null);
    const [importing, setImporting] = useState<{ deckId: string | null } | null>(null);
    const [view, setView] = useShelfView('decks');
    const [checking, setChecking] = useState(false);
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('');
    const [tagIds, setTagIds] = useState<string[]>([]);

    const today = todayStr();
    const deck = decks.find(d => d.id === deckId) ?? null;

    const openDeck = (id: string | null) => {
        setDeckId(id);
        window.scrollTo({ top: 0 });
    };

    const start = (session: StudySession) => {
        useFlashcardStore.getState().saveSession(session);
        setPlaying(session);
    };

    const startSpecial = (kind: Special) => {
        const resume = unfinished(kind);
        if (resume) {
            setPlaying(resume);
            return;
        }
        const state = useFlashcardStore.getState();
        if (state.stats.clearedOn?.[kind] === todayStr()) {
            toast('Done for today — new cards tomorrow. 🎉');
            return;
        }
        const queue = kind === 'rescue' ? rescueHand(state.decks, state.cards) : duePile(state.cards, todayStr()).map(c => c.id);
        if (queue.length === 0) {
            toast(kind === 'rescue' ? 'Nothing to rescue — you know them all! 🎉' : 'Nothing to review today. 🎉');
            return;
        }
        start({ key: kind, queue, done: 0, matchPending: false, reverse: false, startedAt: new Date().toISOString() });
    };

    // "Start" on the Rescue Deck in the daily pop-up
    const request = useNavStore(s => s.request);
    useEffect(() => {
        if (status !== 'ready' || useNavStore.getState().request?.flashcards !== 'rescue') return;
        useNavStore.getState().clear();
        startSpecial('rescue');
    }, [request, status]);

    if (status === 'loading') return <p className="py-16 text-center text-sm font-bold text-slate-400">Loading your decks…</p>;
    if (status === 'needs-setup') {
        return (
            <div className="rounded-3xl border-2 border-dashed border-amber-300 bg-amber-50 p-8 text-center dark:border-amber-800 dark:bg-amber-900/20">
                <p className="text-base font-black text-amber-800 dark:text-amber-200">One setup step left</p>
                <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">Run <b>supabase_flashcards.sql</b> in the Supabase SQL editor, then check again.</p>
                <button type="button" className={cn(quietButton, 'mt-4')} onClick={() => void load()}>Check again</button>
            </div>
        );
    }
    if (status === 'error') {
        return (
            <div className="py-16 text-center">
                <p className="text-sm font-bold text-slate-500">Couldn’t load your decks.</p>
                <button type="button" className={cn(quietButton, 'mt-4')} onClick={() => void load()}>Try again</button>
            </div>
        );
    }

    const run = streak(stats, today);
    const resumeRescue = sessions.rescue ? unfinished('rescue') : null;
    const resumeReview = sessions.review ? unfinished('review') : null;
    const toRescue = cards.filter(c => c.status === 'new' || c.status === 'unknown').length;
    const partials = cards.filter(c => c.status === 'partial').length;
    const rescueSize = Math.min(RESCUE_SIZE, toRescue + partials);
    const due = duePile(cards, today).length;
    const rescueCleared = stats.clearedOn?.rescue === today;
    const reviewCleared = stats.clearedOn?.review === today;
    const DONE_TEXT = 'Done for today — new cards tomorrow';
    /** What is left of a saved hand, in words. */
    const leftText = (session: StudySession, tail: string) => {
        const left = session.queue.length - session.done;
        return left ? `${left} card${left === 1 ? '' : 's'} left${tail}` : 'Just the memory game left';
    };

    const categories = [...new Set(decks.map(d => d.category).filter(Boolean))].sort();
    const usedTags = tags.filter(t => decks.some(d => d.tags.includes(t.id)));
    const visible = decks.filter(d =>
        (!category || d.category === category) &&
        (tagIds.length === 0 || d.tags.some(id => tagIds.includes(id))) &&
        (!query || plainText(d.title).toLowerCase().includes(query.toLowerCase()))
    );

    const chip = (on: boolean) => cn('shrink-0 rounded-full border-2 px-3 py-1.5 text-xs font-extrabold', on ? 'border-sky-400 bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300' : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900');

    return (
        <div className="space-y-5">
            {deck ? (
                <DeckDetail
                    key={deck.id}
                    deck={deck}
                    onBack={() => openDeck(null)}
                    onEditDeck={() => setDeckForm({ id: deck.id })}
                    onAddCard={() => setCardForm({ card: null })}
                    onEditCard={card => setCardForm({ card })}
                    onImport={() => setImporting({ deckId: deck.id })}
                    onStart={session => (session.done > 0 || session.matchPending ? setPlaying(session) : start(session))}
                />
            ) : (
                <>
                    {/* Streak and today's goal */}
                    <div className="flex items-center gap-3 rounded-3xl border-2 border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                        <span className={cn('text-3xl', run.days === 0 && 'grayscale')} aria-hidden>🔥</span>
                        <div className="shrink-0">
                            <p className="text-xl font-black leading-none text-slate-900 dark:text-white">{run.days}</p>
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">day streak</p>
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                <div className="h-full rounded-full bg-[#FFC800] transition-[width] duration-500" style={{ width: `${Math.min(100, (run.today / stats.goal) * 100)}%` }} />
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] font-extrabold text-slate-400">
                                <span>{run.today} of</span>
                                <select aria-label="Daily goal" value={stats.goal} onChange={e => setGoal(Number(e.target.value))} className="rounded-lg border-2 border-slate-200 bg-white px-1 text-[11px] font-extrabold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                    {[5, 10, 20, 30, 50].map(n => <option key={n} value={n}>{n}</option>)}
                                </select>
                                <span>cards today{run.today >= stats.goal ? ' ✓' : ''}</span>
                            </div>
                        </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                        <SpecialTile
                            color="red"
                            emoji="🛟"
                            title="Rescue Deck"
                            text={resumeRescue ? leftText(resumeRescue, ' in your hand') : rescueCleared ? DONE_TEXT : rescueSize ? `${rescueSize} cards you don’t know yet, from all your decks` : 'Nothing to rescue right now'}
                            action={resumeRescue ? 'Continue' : rescueCleared ? 'Done ✓' : 'Play'}
                            disabled={!resumeRescue && (rescueCleared || rescueSize === 0)}
                            onClick={() => startSpecial('rescue')}
                        />
                        <SpecialTile
                            color="purple"
                            emoji="⏰"
                            title="Review due today"
                            text={resumeReview ? leftText(resumeReview, '') : reviewCleared ? DONE_TEXT : due ? `${due} card${due === 1 ? '' : 's'} you might be forgetting` : 'All caught up'}
                            action={resumeReview ? 'Continue' : reviewCleared ? 'Done ✓' : 'Play'}
                            disabled={!resumeReview && (reviewCleared || due === 0)}
                            onClick={() => startSpecial('review')}
                        />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-black uppercase tracking-widest text-slate-400">Your decks · {decks.length}</h3>
                        <div className="flex flex-wrap gap-2">
                            {cards.length > 1 && <button type="button" className={quietButton} onClick={() => setChecking(true)}><CopyCheck className="h-4 w-4" /> Duplicates</button>}
                            <button type="button" className={quietButton} onClick={() => setImporting({ deckId: null })}><FileUp className="h-4 w-4" /> Import</button>
                            <DuoButton color="green" onClick={() => setDeckForm({ id: null })}><Plus className="h-4 w-4" /> New deck</DuoButton>
                        </div>
                    </div>

                    {decks.length > 0 && (
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <div className="min-w-0 flex-1"><SearchInput value={query} onChange={setQuery} placeholder="Search decks…" /></div>
                                <ViewToggle view={view} onChange={setView} />
                            </div>
                            {categories.length > 0 && (
                                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" aria-label="Filter by category">
                                    <button type="button" className={chip(!category)} onClick={() => setCategory('')}>All categories</button>
                                    {categories.map(c => <button key={c} type="button" className={chip(category === c)} onClick={() => setCategory(category === c ? '' : c)}>{c}</button>)}
                                </div>
                            )}
                            {usedTags.length > 0 && (
                                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" aria-label="Filter by tag">
                                    {usedTags.map(tag => {
                                        const on = tagIds.includes(tag.id);
                                        return (
                                            <button key={tag.id} type="button" aria-pressed={on} onClick={() => setTagIds(on ? tagIds.filter(id => id !== tag.id) : [...tagIds, tag.id])} className={cn(chip(false), 'flex items-center gap-1.5', on && `${tag.color} !border-transparent !text-white`)}>
                                                {!on && <span className={`h-2 w-2 rounded-full ${tag.color}`} />}
                                                {tag.name}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {view === 'folders' && decks.length > 0 ? (
                        <FolderView
                            kind="decks"
                            items={visible.map(d => ({ id: d.id, name: plainText(d.title), category: d.category, deck: d }))}
                            render={item => (
                                <div className="h-full px-1.5 pb-4 pt-1">
                                    <DeckTile deck={item.deck} stats={deckStats(cards.filter(c => c.deckId === item.id))} onOpen={() => openDeck(item.id)} />
                                </div>
                            )}
                            filtering={!!query || !!category || tagIds.length > 0}
                            itemClass="w-[158px] sm:w-[190px]"
                            plank
                        />
                    ) : visible.length === 0 ? (
                        <div className="rounded-3xl border-2 border-dashed border-slate-200 p-10 text-center dark:border-slate-800">
                            <p className="text-5xl" aria-hidden>🃏</p>
                            <p className="mt-3 text-sm font-bold text-slate-400">{decks.length ? 'No deck matches those filters.' : 'No decks yet. Make your first one, or use Import to bring in a CSV file or picture pairs.'}</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                            {visible.map(d => <DeckTile key={d.id} deck={d} stats={deckStats(cards.filter(c => c.deckId === d.id))} onOpen={() => openDeck(d.id)} />)}
                        </div>
                    )}
                </>
            )}

            <FolderPickerHost kind="decks" />

            {deckForm && (
                <DeckFormModal
                    deck={decks.find(d => d.id === deckForm.id) ?? null}
                    onClose={() => setDeckForm(null)}
                    onSaved={saved => { setDeckForm(null); openDeck(saved.id); }}
                />
            )}
            {cardForm && deck && <CardFormModal deckId={deck.id} card={cardForm.card} onClose={() => setCardForm(null)} />}
            {importing && <ImportModal deckId={importing.deckId} onClose={() => setImporting(null)} onImported={id => { setImporting(null); openDeck(id); }} />}
            {checking && <DuplicatesModal onClose={() => setChecking(false)} />}
            {playing && <StudyPlayer key={playing.startedAt} session={playing} onClose={() => setPlaying(null)} />}
        </div>
    );
};
