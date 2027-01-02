import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, FileUp, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/components/ui/Button';
import { useTaskStore } from '@/store/taskStore';
import { useFlashcardStore } from '@/store/flashcardStore';
import type { CardMark, Deck, Flashcard, StudyFilter, StudySession } from '@/types/Flashcard';
import { deckStats, poolFor, pruneSession, shuffle } from './flashcardLogic';
import { CoverArt, StatChips } from './DeckCover';
import { FolderPath } from '@/components/folders/FolderPath';
import { flashFx } from './fx';
import { DuoButton, Rich, colorOf, firstImage, isBlank, plainText, quietButton, useBackToClose } from './ui';

const FILTERS: { value: StudyFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'partial', label: 'Partially known' },
    { value: 'unknown', label: 'Unknown' },
];

const MARK_STYLE: Record<Flashcard['status'], string> = {
    new: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300',
    known: 'bg-[#D7FFB8] text-[#2F6B00]',
    partial: 'bg-[#FFE9C7] text-[#8A5100]',
    unknown: 'bg-[#FFDFE0] text-[#B01A1A]',
};

const PAGE = 30;

const Toggle: React.FC<{ on: boolean; onClick: () => void; children: React.ReactNode }> = ({ on, onClick, children }) => (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn('rounded-full border-2 px-3 py-1.5 text-xs font-extrabold', on ? 'border-sky-400 bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300' : 'border-slate-200 text-slate-400 dark:border-slate-700')}>
        {children}
    </button>
);

const Side: React.FC<{ html: string }> = ({ html }) => {
    const image = firstImage(html);
    return (
        <span className="flex min-w-0 flex-1 items-center gap-2">
            {image && <img src={image} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />}
            <span className="line-clamp-2 text-sm font-bold [overflow-wrap:anywhere]">{plainText(html)}</span>
        </span>
    );
};

interface DeckDetailProps {
    deck: Deck;
    onBack: () => void;
    onEditDeck: () => void;
    onAddCard: () => void;
    onEditCard: (card: Flashcard) => void;
    onImport: () => void;
    onStart: (session: StudySession) => void;
}

export const DeckDetail: React.FC<DeckDetailProps> = ({ deck, onBack, onEditDeck, onAddCard, onEditCard, onImport, onStart }) => {
    useBackToClose(onBack);
    const allCards = useFlashcardStore(s => s.cards);
    const cards = allCards.filter(c => c.deckId === deck.id);
    const saved = useFlashcardStore(s => s.sessions[`deck:${deck.id}`]);
    const tags = useTaskStore(s => s.tags);
    const [filter, setFilter] = useState<StudyFilter>('all');
    const [shuffled, setShuffled] = useState(true);
    const [reverse, setReverse] = useState(false);
    const [shown, setShown] = useState(PAGE);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const selectAllBox = useRef<HTMLInputElement>(null);

    const stats = deckStats(cards);
    const color = colorOf(deck.color);
    const resume = saved ? pruneSession(saved, id => cards.some(c => c.id === id)) : null;
    const canResume = !!resume && (resume.done < resume.queue.length || resume.matchPending);
    const pool = poolFor(cards, filter);

    const start = () => {
        const ids = pool.map(c => c.id);
        onStart({ key: `deck:${deck.id}`, queue: shuffled ? shuffle(ids) : ids, done: 0, matchPending: false, reverse, startedAt: new Date().toISOString() });
    };

    // Only cards that still exist count as ticked (one may have been deleted on another device)
    const ticked = cards.filter(c => selected.has(c.id));
    const allTicked = cards.length > 0 && ticked.length === cards.length;

    useEffect(() => {
        if (selectAllBox.current) selectAllBox.current.indeterminate = ticked.length > 0 && !allTicked;
    });

    const tick = (id: string) => setSelected(current => {
        const next = new Set(current);
        if (!next.delete(id)) next.add(id);
        return next;
    });
    const tickAll = () => setSelected(allTicked ? new Set() : new Set(cards.map(c => c.id)));

    const deleteTicked = () => {
        const n = ticked.length;
        const everything = n === cards.length;
        const message = everything
            ? `Delete all ${n} card${n === 1 ? '' : 's'} in this deck? Their Known / Unknown marks go too. The deck itself stays, ready for new cards. This can’t be undone.`
            : `Delete ${n} selected card${n === 1 ? '' : 's'}? Their Known / Unknown marks go too. This can’t be undone.`;
        if (!window.confirm(message)) return;
        setSelected(new Set());
        setShown(PAGE);
        const store = useFlashcardStore.getState();
        void (everything ? store.removeAllCards(deck.id) : store.removeCards(ticked.map(c => c.id)));
    };

    const remove = () => {
        if (!window.confirm(`Delete this deck and its ${cards.length} card${cards.length === 1 ? '' : 's'}? This can’t be undone.`)) return;
        onBack();
        void useFlashcardStore.getState().removeDeck(deck.id);
    };

    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
                <button type="button" onClick={onBack} className="flex items-center gap-1.5 text-sm font-extrabold text-slate-500 dark:text-slate-400">
                    <ArrowLeft className="h-4 w-4" /> All decks
                </button>
                <div className="flex gap-1">
                    <button type="button" onClick={onEditDeck} aria-label="Edit deck" className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><Pencil className="h-4 w-4" /></button>
                    <button type="button" onClick={remove} aria-label="Delete deck" className="rounded-xl p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-slate-800"><Trash2 className="h-4 w-4" /></button>
                </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
                <div className="overflow-hidden rounded-3xl border-2 border-b-[6px] border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                    <CoverArt deck={deck} stats={stats} className="aspect-[16/10] w-full">
                        <StatChips stats={stats} className="absolute inset-x-3 bottom-3" />
                    </CoverArt>
                    <div className="space-y-2 p-4">
                        <Rich html={deck.title} className="!text-xl font-black text-slate-900 dark:text-white" />
                        <FolderPath kind="decks" itemId={deck.id} className="text-slate-400" />
                        {!isBlank(deck.description) && <Rich html={deck.description} className="!text-sm text-slate-500 dark:text-slate-400" />}
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wider" style={{ backgroundColor: color.soft, color: color.shade }}>{deck.category || 'No category'}</span>
                            {deck.tags.map(id => tags.find(t => t.id === id)).filter(Boolean).map(tag => (
                                <span key={tag!.id} className={`rounded-full px-2.5 py-1 text-[11px] font-bold text-white ${tag!.color}`}>{tag!.name}</span>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="space-y-4 rounded-3xl border-2 border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
                    <div className="grid grid-cols-3 gap-2">
                        {FILTERS.map(f => (
                            <button
                                key={f.value}
                                type="button"
                                aria-pressed={filter === f.value}
                                onClick={() => { setFilter(f.value); flashFx.tap(); }}
                                className={cn('rounded-2xl border-2 border-b-4 px-1 py-3 text-center', filter === f.value ? 'border-sky-400 bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300' : 'border-slate-200 text-slate-400 dark:border-slate-700')}
                            >
                                <span className="block text-2xl font-black">{poolFor(cards, f.value).length}</span>
                                <span className="block text-[10px] font-extrabold uppercase leading-tight tracking-wider">{f.label}</span>
                            </button>
                        ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Toggle on={shuffled} onClick={() => setShuffled(v => !v)}>🔀 Shuffle</Toggle>
                        <Toggle on={reverse} onClick={() => setReverse(v => !v)}>🔁 Reverse (back first)</Toggle>
                    </div>
                    {canResume && (
                        <DuoButton color="blue" onClick={() => onStart(resume!)} className="w-full !py-4">
                            <Play className="h-4 w-4 fill-current" /> Continue · {resume!.queue.length - resume!.done} left
                        </DuoButton>
                    )}
                    <DuoButton color="green" onClick={start} disabled={pool.length === 0} className="w-full !py-4">
                        <Play className="h-4 w-4 fill-current" /> {canResume ? 'Start over' : 'Play'} · {pool.length} card{pool.length === 1 ? '' : 's'}
                    </DuoButton>
                </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-400">Cards · {cards.length}</h3>
                <div className="flex flex-wrap gap-2">
                    <button type="button" className={quietButton} onClick={onImport}><FileUp className="h-4 w-4" /> Import</button>
                    <DuoButton color="blue" onClick={onAddCard}><Plus className="h-4 w-4" /> Add card</DuoButton>
                </div>
            </div>

            {cards.length === 0 ? (
                <p className="rounded-3xl border-2 border-dashed border-slate-200 p-10 text-center text-sm font-bold text-slate-400 dark:border-slate-800">
                    No cards yet. Add one, or use Import to bring in a CSV file or picture pairs.
                </p>
            ) : (
                <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-100 px-4 py-3 dark:bg-slate-800">
                    <label className="flex cursor-pointer items-center gap-3 text-sm font-extrabold text-slate-600 dark:text-slate-300">
                        <input
                            ref={selectAllBox}
                            type="checkbox"
                            checked={allTicked}
                            onChange={tickAll}
                            className="h-6 w-6 shrink-0 cursor-pointer rounded-md accent-sky-500"
                        />
                        {ticked.length === 0 ? `Select all ${cards.length} cards` : allTicked ? `All ${cards.length} selected` : `${ticked.length} of ${cards.length} selected`}
                    </label>
                    {ticked.length > 0 && (
                        <div className="flex gap-2">
                            <button type="button" className={quietButton} onClick={() => setSelected(new Set())}>Clear</button>
                            <DuoButton color="red" onClick={deleteTicked}><Trash2 className="h-4 w-4" /> Delete {ticked.length}</DuoButton>
                        </div>
                    )}
                </div>
                <ul className="space-y-2">
                    {cards.slice(0, shown).map(card => (
                        <li
                            key={card.id}
                            className={cn(
                                'flex items-start gap-3 rounded-2xl border-2 bg-white p-3 dark:bg-slate-900',
                                selected.has(card.id) ? 'border-sky-400 bg-sky-50 dark:border-sky-600 dark:bg-sky-900/20' : 'border-slate-200 dark:border-slate-700'
                            )}
                        >
                            <input
                                type="checkbox"
                                checked={selected.has(card.id)}
                                onChange={() => tick(card.id)}
                                aria-label="Select this card"
                                className="mt-1 h-6 w-6 shrink-0 cursor-pointer rounded-md accent-sky-500"
                            />
                            <div className="min-w-0 flex-1">
                            <button type="button" onClick={() => onEditCard(card)} className="flex w-full items-center gap-3 text-left text-slate-700 dark:text-slate-200">
                                <Side html={card.front} />
                                <span className="text-slate-300">→</span>
                                <Side html={card.back} />
                            </button>
                            <div className="mt-2 flex items-center justify-between gap-2">
                                {!isBlank(card.explanation ?? '') && <span title="Has an explanation" aria-label="Has an explanation" className="text-base">💡</span>}
                                <select
                                    aria-label="How well you know this card"
                                    value={card.status}
                                    onChange={e => useFlashcardStore.getState().setMark(card.id, e.target.value as CardMark)}
                                    className={cn('rounded-full border-0 px-3 py-1 text-[11px] font-black uppercase tracking-wider', MARK_STYLE[card.status])}
                                >
                                    <option value="new" disabled>Not studied</option>
                                    <option value="known">Known</option>
                                    <option value="partial">Partially known</option>
                                    <option value="unknown">Unknown</option>
                                </select>
                                <div className="flex gap-1">
                                    <button type="button" onClick={() => onEditCard(card)} aria-label="Edit card" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><Pencil className="h-4 w-4" /></button>
                                    <button
                                        type="button"
                                        onClick={() => { if (window.confirm('Delete this card?')) void useFlashcardStore.getState().removeCard(card.id); }}
                                        aria-label="Delete card"
                                        className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-slate-800"
                                    >
                                        <Trash2 className="h-4 w-4" />
                                    </button>
                                </div>
                            </div>
                            </div>
                        </li>
                    ))}
                </ul>
                </>
            )}
            {cards.length > shown && (
                <button type="button" className={cn(quietButton, 'w-full')} onClick={() => setShown(n => n + PAGE)}>Show more ({cards.length - shown})</button>
            )}
        </div>
    );
};
