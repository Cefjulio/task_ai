import React, { useMemo, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useFlashcardStore } from '@/store/flashcardStore';
import type { Flashcard } from '@/types/Flashcard';
import { CardFormModal } from './CardFormModal';
import { CardSummary, LikenessBadge } from './CardSummary';
import { findPairs } from './duplicates';
import { FlashModal, quietButton } from './ui';

const PAGE = 20;
const tool = 'rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800';

/** Every pair of look-alike cards across your decks, to tidy up. */
export const DuplicatesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const cards = useFlashcardStore(s => s.cards);
    const kept = useFlashcardStore(s => s.keptPairs);
    const [editing, setEditing] = useState<string | null>(null);
    const [shown, setShown] = useState(PAGE);
    const pairs = useMemo(() => findPairs(cards, kept), [cards, kept]);
    const edited = cards.find(c => c.id === editing);

    const row = (card: Flashcard) => (
        <CardSummary card={card}>
            <div className="flex shrink-0 flex-col">
                <button type="button" onClick={() => setEditing(card.id)} aria-label="Edit card" className={tool}><Pencil className="h-4 w-4" /></button>
                <button
                    type="button"
                    onClick={() => { if (window.confirm('Delete this card? This can’t be undone.')) void useFlashcardStore.getState().removeCard(card.id); }}
                    aria-label="Delete card"
                    className={`${tool} hover:text-rose-500`}
                >
                    <Trash2 className="h-4 w-4" />
                </button>
            </div>
        </CardSummary>
    );

    return (
        <FlashModal title="Duplicates" onClose={onClose} footer={<button type="button" className={quietButton} onClick={onClose}>Done</button>}>
            {pairs.length === 0 ? (
                <p className="py-10 text-center text-sm font-bold text-slate-400">No duplicates found. 🎉</p>
            ) : (
                <>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        {pairs.length} pair{pairs.length === 1 ? '' : 's'} to check. Delete or edit one of the two, or tap <b>Keep both</b> and the pair won’t be listed again.
                    </p>
                    <ul className="space-y-3">
                        {pairs.slice(0, shown).map(pair => (
                            <li key={pair.key} className="space-y-1.5 rounded-2xl bg-slate-100 p-2 dark:bg-slate-800">
                                <div className="flex items-center justify-between gap-2 px-1">
                                    <LikenessBadge likeness={pair.likeness} />
                                    <button type="button" onClick={() => useFlashcardStore.getState().keepBoth(pair.key)} className="text-[11px] font-black uppercase tracking-wider text-sky-600 dark:text-sky-300">
                                        Keep both
                                    </button>
                                </div>
                                {row(pair.first)}
                                {row(pair.second)}
                            </li>
                        ))}
                    </ul>
                    {pairs.length > shown && <button type="button" className={`${quietButton} w-full`} onClick={() => setShown(n => n + PAGE)}>Show more ({pairs.length - shown})</button>}
                </>
            )}
            {edited && <CardFormModal deckId={edited.deckId} card={edited} onClose={() => setEditing(null)} />}
        </FlashModal>
    );
};
