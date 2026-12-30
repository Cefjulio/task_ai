import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';
import { Lightbulb } from 'lucide-react';
import { useFlashcardStore } from '@/store/flashcardStore';
import type { Flashcard } from '@/types/Flashcard';
import { unglueSpaces } from '@/utils/htmlUtils';
import { CardSummary, LikenessBadge } from './CardSummary';
import { indexCards, pairKey } from './duplicates';
import { RichEditor } from './RichEditor';
import { uploadEmbedded } from './images';
import { DuoButton, FlashModal, fieldLabel, isBlank, quietButton } from './ui';

export const newCard = (deckId: string, front: string, back: string, order: number, explanation?: string): Flashcard => ({
    id: uuidv4(),
    deckId,
    front,
    back,
    ...(explanation && !isBlank(explanation) ? { explanation } : {}),
    status: 'new',
    level: 0,
    due: null,
    lastReviewed: null,
    order,
    createdAt: new Date().toISOString(),
});

export const CardFormModal: React.FC<{ deckId: string; card: Flashcard | null; onClose: () => void }> = ({ deckId, card, onClose }) => {
    const saveCards = useFlashcardStore(s => s.saveCards);
    const [front, setFront] = useState(card?.front ?? '');
    const [back, setBack] = useState(card?.back ?? '');
    const [explanation, setExplanation] = useState(card?.explanation ?? '');
    const [explaining, setExplaining] = useState(!isBlank(card?.explanation ?? '')); // the optional field is tucked away until wanted
    const [round, setRound] = useState(0); // gives fresh editors after "add another"
    const [saving, setSaving] = useState(false);

    // Cards of yours that look like the one being written, checked once you pause
    const cards = useFlashcardStore(s => s.cards);
    const kept = useFlashcardStore(s => s.keptPairs);
    const index = useMemo(() => indexCards(cards), [cards]);
    const [typed, setTyped] = useState({ front, back });
    useEffect(() => {
        const timer = window.setTimeout(() => setTyped({ front, back }), 400);
        return () => window.clearTimeout(timer);
    }, [front, back]);
    const alike = useMemo(
        () => (isBlank(typed.front) ? [] : index.matches(typed, card?.id).filter(m => !card || !kept.includes(pairKey(card.id, m.card.id)))),
        [index, typed, card, kept],
    );
    const [openedId, setOpenedId] = useState<string | null>(null);
    const opened = cards.find(c => c.id === openedId);

    const changed = card
        ? front !== card.front || back !== card.back || explanation !== (card.explanation ?? '')
        : !isBlank(front) || !isBlank(back) || !isBlank(explanation);
    const close = () => { if (!changed || window.confirm('Discard your changes to this card?')) onClose(); };

    const save = async (another: boolean) => {
        if (isBlank(front) || isBlank(back)) {
            toast.error('Both sides need some text or a picture');
            return;
        }
        setSaving(true);
        try {
            const sides = { front: unglueSpaces(await uploadEmbedded(front)), back: unglueSpaces(await uploadEmbedded(back)) };
            const why = isBlank(explanation) ? undefined : unglueSpaces(await uploadEmbedded(explanation));
            const order = useFlashcardStore.getState().cards.filter(c => c.deckId === deckId).reduce((max, c) => Math.max(max, c.order + 1), 0);
            if (card) {
                const { explanation: _old, ...rest } = card;
                void saveCards([{ ...rest, ...sides, ...(why ? { explanation: why } : {}) }]);
            } else {
                void saveCards([newCard(deckId, sides.front, sides.back, order, why)]);
            }
        } catch (e: any) {
            toast.error(`Couldn’t save the card: ${e.message}`);
            setSaving(false);
            return;
        }
        setSaving(false);
        if (!another) {
            onClose();
            return;
        }
        toast.success('Card added', { duration: 1200 });
        setFront('');
        setBack('');
        setExplanation('');
        setExplaining(false);
        setRound(r => r + 1);
    };

    return (
        <FlashModal
            wide
            title={card ? 'Edit card' : 'New card'}
            onClose={close}
            footer={
                <>
                    <button type="button" className={quietButton} onClick={close}>{card ? 'Cancel' : 'Done'}</button>
                    {!card && <DuoButton color="blue" onClick={() => void save(true)} disabled={saving} className="!px-3">Save + next</DuoButton>}
                    <DuoButton color="green" onClick={() => void save(false)} disabled={saving} className="!px-3">Save card</DuoButton>
                </>
            }
        >
            <div key={`front-${round}`}>
                <span className={fieldLabel}>Front (question)</span>
                <RichEditor value={front} onChange={setFront} placeholder="Text, emojis, pictures…" />
            </div>
            {alike.length > 0 && (
                <div role="status" className="space-y-1.5 rounded-2xl border-2 border-amber-300 bg-amber-50 p-2 dark:border-amber-700 dark:bg-amber-900/20">
                    <p className="px-1 text-xs font-extrabold text-amber-800 dark:text-amber-200">
                        You may already have this card{alike.length > 3 ? ` (${alike.length} like it)` : ''}. You can still save yours.
                    </p>
                    {alike.slice(0, 3).map(match => (
                        <CardSummary key={match.card.id} card={match.card}>
                            <div className="flex shrink-0 flex-col items-end gap-1.5">
                                <LikenessBadge likeness={match.likeness} />
                                <button type="button" onClick={() => setOpenedId(match.card.id)} className="text-[11px] font-black uppercase tracking-wider text-sky-600 dark:text-sky-300">Open it</button>
                            </div>
                        </CardSummary>
                    ))}
                </div>
            )}
            <div key={`back-${round}`}>
                <span className={fieldLabel}>Back (answer)</span>
                <RichEditor value={back} onChange={setBack} placeholder="Text, emojis, pictures…" />
            </div>
            {explaining ? (
                <div key={`why-${round}`}>
                    <span className={fieldLabel}>Explanation (optional)</span>
                    <p className="mb-2 text-xs text-slate-400">Opens from a 💡 button on the back of the card, after you see the answer.</p>
                    <RichEditor value={explanation} onChange={setExplanation} placeholder="Why is this the answer? Text, emojis, pictures…" />
                </div>
            ) : (
                <button type="button" className={quietButton} onClick={() => setExplaining(true)}>
                    <Lightbulb className="h-4 w-4" /> Add an explanation (optional)
                </button>
            )}
            {opened && <CardFormModal deckId={opened.deckId} card={opened} onClose={() => setOpenedId(null)} />}
        </FlashModal>
    );
};
