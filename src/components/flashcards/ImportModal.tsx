import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';
import { Download, FileUp } from 'lucide-react';
import { useFlashcardStore } from '@/store/flashcardStore';
import type { Deck } from '@/types/Flashcard';
import { DUO_COLORS } from '@/utils/duoColors';
import { CSV_TEMPLATE, type CsvCard, csvToCards, decodeCsv, parseCsv, sideHtml } from './csv';
import { newCard } from './CardFormModal';
import { DuoButton, FlashModal, fieldLabel, quietButton, textField } from './ui';

const NEW_DECK = '';

const downloadTemplate = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF' + CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' }));
    link.download = 'flashcards-template.csv';
    link.click();
    URL.revokeObjectURL(link.href);
};

export const ImportModal: React.FC<{ deckId: string | null; onClose: () => void; onImported: (deckId: string) => void }> = ({ deckId, onClose, onImported }) => {
    const decks = useFlashcardStore(s => s.decks);
    const [target, setTarget] = useState(deckId ?? NEW_DECK);
    const [name, setName] = useState('');
    const [fileName, setFileName] = useState('');
    const [parsed, setParsed] = useState<{ cards: CsvCard[]; skipped: number } | null>(null);
    const [busy, setBusy] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);

    const read = async (file: File | undefined) => {
        if (!file) return;
        const result = csvToCards(parseCsv(decodeCsv(await file.arrayBuffer())));
        setParsed(result);
        setFileName(file.name);
        setName(n => n || file.name.replace(/\.[^.]+$/, ''));
    };

    const run = async () => {
        if (!parsed?.cards.length) return;
        const store = useFlashcardStore.getState();
        let id = target;
        setBusy(true);
        if (!id) {
            if (!name.trim()) {
                toast.error('Name the new deck first');
                setBusy(false);
                return;
            }
            const deck: Deck = {
                id: uuidv4(),
                title: sideHtml(name.trim(), ''),
                description: '',
                category: '',
                tags: [],
                coverUrl: '',
                emoji: '🃏',
                color: DUO_COLORS[store.decks.length % DUO_COLORS.length].name,
                createdAt: new Date().toISOString(),
                lastPlayedAt: null,
            };
            // The deck has to exist in the database before its cards can point to it
            if (!(await store.saveDeck(deck))) { setBusy(false); return; }
            id = deck.id;
        }
        const start = useFlashcardStore.getState().cards.filter(c => c.deckId === id).reduce((max, c) => Math.max(max, c.order + 1), 0);
        const cards = parsed.cards.map((c, i) => newCard(id, sideHtml(c.front, c.frontImage), sideHtml(c.back, c.backImage), start + i));
        const saved = await useFlashcardStore.getState().saveCards(cards);
        setBusy(false);
        if (!saved) return;
        toast.success(`${cards.length} card${cards.length === 1 ? '' : 's'} added 🎉`);
        onImported(id);
    };

    return (
        <FlashModal
            title="Import from CSV"
            onClose={onClose}
            footer={
                <>
                    <button type="button" className={quietButton} onClick={onClose}>Cancel</button>
                    <DuoButton color="green" onClick={() => void run()} disabled={busy || !parsed?.cards.length}>
                        {busy ? 'Importing…' : `Import ${parsed?.cards.length ?? ''} cards`}
                    </DuoButton>
                </>
            }
        >
            <p className="text-sm text-slate-500 dark:text-slate-400">
                One card per row, with the columns <b>front</b>, <b>back</b> and optionally <b>front_image</b> and <b>back_image</b> (web links to pictures).
            </p>
            <div className="flex flex-wrap gap-2">
                <button type="button" className={quietButton} onClick={downloadTemplate}><Download className="h-4 w-4" /> Template</button>
                <DuoButton color="blue" onClick={() => fileInput.current?.click()}><FileUp className="h-4 w-4" /> Choose file</DuoButton>
                <input ref={fileInput} type="file" accept=".csv,.tsv,.txt,text/csv" className="hidden" onChange={e => { void read(e.target.files?.[0]); e.target.value = ''; }} />
            </div>

            {parsed && (
                <div className="space-y-2">
                    <p className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
                        {fileName}: {parsed.cards.length} card{parsed.cards.length === 1 ? '' : 's'} found
                        {parsed.skipped > 0 && <span className="text-amber-600"> · {parsed.skipped} row{parsed.skipped === 1 ? '' : 's'} skipped (a side was empty)</span>}
                    </p>
                    <ul className="space-y-1">
                        {parsed.cards.slice(0, 5).map((c, i) => (
                            <li key={i} className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                <span className="truncate">{c.frontImage && '🖼 '}{c.front}</span>
                                <span className="truncate">{c.backImage && '🖼 '}{c.back}</span>
                            </li>
                        ))}
                    </ul>
                    {parsed.cards.length > 5 && <p className="text-xs text-slate-400">…and {parsed.cards.length - 5} more</p>}
                </div>
            )}

            <div>
                <label className={fieldLabel} htmlFor="import-deck">Add them to</label>
                <select id="import-deck" className={textField} value={target} onChange={e => setTarget(e.target.value)}>
                    <option value={NEW_DECK}>➕ A new deck</option>
                    {decks.map(d => <option key={d.id} value={d.id}>{new DOMParser().parseFromString(d.title, 'text/html').body.textContent}</option>)}
                </select>
                {!target && <input className={`${textField} mt-2`} value={name} onChange={e => setName(e.target.value)} placeholder="Name of the new deck" aria-label="Name of the new deck" />}
            </div>
        </FlashModal>
    );
};
