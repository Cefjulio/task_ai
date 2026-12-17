import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';
import { useFlashcardStore } from '@/store/flashcardStore';
import type { Flashcard } from '@/types/Flashcard';
import { unglueSpaces } from '@/utils/htmlUtils';
import { RichEditor } from './RichEditor';
import { uploadEmbedded } from './images';
import { DuoButton, FlashModal, fieldLabel, isBlank, quietButton } from './ui';

export const newCard = (deckId: string, front: string, back: string, order: number): Flashcard => ({
    id: uuidv4(),
    deckId,
    front,
    back,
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
    const [round, setRound] = useState(0); // gives fresh editors after "add another"
    const [saving, setSaving] = useState(false);

    const changed = card ? front !== card.front || back !== card.back : !isBlank(front) || !isBlank(back);
    const close = () => { if (!changed || window.confirm('Discard your changes to this card?')) onClose(); };

    const save = async (another: boolean) => {
        if (isBlank(front) || isBlank(back)) {
            toast.error('Both sides need some text or a picture');
            return;
        }
        setSaving(true);
        try {
            const sides = { front: unglueSpaces(await uploadEmbedded(front)), back: unglueSpaces(await uploadEmbedded(back)) };
            const order = useFlashcardStore.getState().cards.filter(c => c.deckId === deckId).reduce((max, c) => Math.max(max, c.order + 1), 0);
            void saveCards([card ? { ...card, ...sides } : newCard(deckId, sides.front, sides.back, order)]);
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
            <div key={`back-${round}`}>
                <span className={fieldLabel}>Back (answer)</span>
                <RichEditor value={back} onChange={setBack} placeholder="Text, emojis, pictures…" />
            </div>
        </FlashModal>
    );
};
