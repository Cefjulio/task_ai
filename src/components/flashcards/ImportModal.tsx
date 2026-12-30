import React, { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';
import { Download, FileUp, Images, X } from 'lucide-react';
import { cn } from '@/components/ui/Button';
import { useFlashcardStore } from '@/store/flashcardStore';
import type { Deck, Flashcard } from '@/types/Flashcard';
import { DUO_COLORS } from '@/utils/duoColors';
import { CSV_TEMPLATE, type CsvCard, csvToCards, decodeCsv, parseCsv, sideHtml } from './csv';
import { newCard } from './CardFormModal';
import { checkImport } from './duplicates';
import { uploadImage } from './images';
import { type PicturePair, pairPictures } from './pairs';
import { DuoButton, FlashModal, fieldLabel, plainText, quietButton, textField } from './ui';

const NEW_DECK = '';
const UPLOADS_AT_ONCE = 4;

type Mode = 'csv' | 'pictures';
/** What to do with rows that repeat a card you have. */
type Repeats = 'skip' | 'update' | 'add';

const REPEAT_CHOICES: { value: Repeats; label: string }[] = [
    { value: 'skip', label: 'Skip them' },
    { value: 'update', label: 'Update mine' },
    { value: 'add', label: 'Add anyway' },
];

const csvSides = (c: CsvCard) => ({
    front: sideHtml(c.front, c.frontImage),
    back: sideHtml(c.back, c.backImage),
    explanation: c.explanation || c.explanationImage ? sideHtml(c.explanation, c.explanationImage) : undefined,
});

const downloadTemplate = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF' + CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' }));
    link.download = 'flashcards-template.csv';
    link.click();
    URL.revokeObjectURL(link.href);
};

/** Runs the jobs a few at a time and reports how many are finished. */
async function inBatches<T, R>(items: T[], work: (item: T) => Promise<R>, onProgress: (done: number) => void): Promise<PromiseSettledResult<R>[]> {
    const results: PromiseSettledResult<R>[] = new Array(items.length);
    let next = 0;
    let done = 0;
    const worker = async () => {
        while (next < items.length) {
            const i = next++;
            try {
                results[i] = { status: 'fulfilled', value: await work(items[i]) };
            } catch (reason) {
                results[i] = { status: 'rejected', reason };
            }
            onProgress(++done);
        }
    };
    await Promise.all(Array.from({ length: Math.min(UPLOADS_AT_ONCE, items.length) }, worker));
    return results;
}

const Thumb: React.FC<{ file: File; label: string }> = ({ file, label }) => {
    const [url, setUrl] = useState('');
    useEffect(() => {
        const made = URL.createObjectURL(file);
        setUrl(made);
        return () => URL.revokeObjectURL(made);
    }, [file]);
    return url ? <img src={url} alt={label} title={file.name} className="h-14 w-full rounded-lg bg-white object-contain dark:bg-slate-900" /> : <span className="block h-14" />;
};

export const ImportModal: React.FC<{ deckId: string | null; onClose: () => void; onImported: (deckId: string) => void }> = ({ deckId, onClose, onImported }) => {
    const decks = useFlashcardStore(s => s.decks);
    const [mode, setMode] = useState<Mode>('csv');
    const [target, setTarget] = useState(deckId ?? NEW_DECK);
    const [name, setName] = useState('');
    const [fileName, setFileName] = useState('');
    const [parsed, setParsed] = useState<{ cards: CsvCard[]; skipped: number } | null>(null);
    const [pictures, setPictures] = useState<File[]>([]);
    const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
    const [busy, setBusy] = useState(false);
    const fileInput = useRef<HTMLInputElement>(null);
    const pictureInput = useRef<HTMLInputElement>(null);

    const { pairs, problems } = pairPictures(pictures);

    // Which rows of the file repeat (or look like) a card you already have
    const cards = useFlashcardStore(s => s.cards);
    const [repeats, setRepeats] = useState<Repeats>('skip');
    const [dropAlike, setDropAlike] = useState(false);
    const rows = useMemo(() => (parsed?.cards ?? []).map(csvSides), [parsed]);
    const checked = useMemo(() => checkImport<Flashcard>(rows, cards, target), [rows, cards, target]);
    const same = checked.filter(c => c.likeness === 'same');
    const alike = checked.filter(c => c.likeness === 'similar');
    const toUpdate = repeats === 'update' ? same.filter(c => c.existing).length : 0;
    const wanted = (i: number) => {
        const { likeness } = checked[i];
        if (likeness === 'same') return repeats === 'add';
        return !(likeness === 'similar' && dropAlike);
    };
    const toAdd = mode === 'csv' ? rows.filter((_, i) => wanted(i)).length : pairs.length;
    const count = toAdd + (mode === 'csv' ? toUpdate : 0);
    const cardsWord = (n: number) => `${n} card${n === 1 ? '' : 's'}`;
    const action = !toUpdate ? `Import ${count ? cardsWord(count) : 'cards'}` : toAdd ? `Add ${toAdd} · update ${toUpdate}` : `Update ${cardsWord(toUpdate)}`;

    /** Your cards with the file's wording, keeping how well you know them. */
    const updated = (): Flashcard[] =>
        checked.flatMap(({ likeness, existing }, i) => {
            if (likeness !== 'same' || !existing) return [];
            const { front, back, explanation } = rows[i];
            return [{ ...existing, front, back, ...(explanation ? { explanation } : {}) }];
        });

    const read = async (file: File | undefined) => {
        if (!file) return;
        const result = csvToCards(parseCsv(decodeCsv(await file.arrayBuffer())));
        setParsed(result);
        setFileName(file.name);
        setName(n => n || file.name.replace(/\.[^.]+$/, ''));
    };

    // Chosen in several rounds? Keep them all, but never the same file twice
    const addPictures = (list: FileList | null) => {
        const chosen = [...(list ?? [])].filter(f => f.type.startsWith('image/'));
        if (!chosen.length) return;
        setPictures(current => {
            const seen = new Set(current.map(f => `${f.name}|${f.size}`));
            return [...current, ...chosen.filter(f => !seen.has(`${f.name}|${f.size}`))];
        });
    };

    /** Uploads every pair; a pair is only used when both of its pictures arrived. */
    const uploadPairs = async (): Promise<{ front: string; back: string }[]> => {
        const files = pairs.flatMap(p => [p.front, p.back]);
        setProgress({ done: 0, total: files.length });
        const results = await inBatches(files, uploadImage, done => setProgress({ done, total: files.length }));
        const ready: { front: string; back: string }[] = [];
        let lost = 0;
        pairs.forEach((_: PicturePair<File>, i) => {
            const a = results[i * 2];
            const b = results[i * 2 + 1];
            if (a.status === 'fulfilled' && b.status === 'fulfilled') ready.push({ front: a.value, back: b.value });
            else lost += 1;
        });
        setProgress(null);
        if (lost) toast.error(`${lost} pair${lost === 1 ? '' : 's'} could not be uploaded and ${lost === 1 ? 'was' : 'were'} left out.`);
        return ready;
    };

    const run = async () => {
        if (!count) return;
        if (toAdd && !target && !name.trim()) {
            toast.error('Name the new deck first');
            return;
        }
        const store = useFlashcardStore.getState();
        setBusy(true);
        try {
            // Pictures first, so a failed upload never leaves an empty deck behind
            const sides = mode === 'csv'
                ? rows.filter((_, i) => wanted(i))
                : (await uploadPairs()).map(p => ({ front: sideHtml('', p.front), back: sideHtml('', p.back), explanation: undefined as string | undefined }));
            const changes = mode === 'csv' && repeats === 'update' ? updated() : [];
            if (changes.length && !(await useFlashcardStore.getState().saveCards(changes))) return;
            if (!sides.length) {
                if (changes.length) {
                    toast.success(`${cardsWord(changes.length)} updated 🎉`);
                    onImported(changes[0].deckId);
                }
                return;
            }

            let id = target;
            if (!id) {
                const deck: Deck = {
                    id: uuidv4(),
                    title: sideHtml(name.trim(), ''),
                    description: '',
                    category: '',
                    tags: [],
                    coverUrl: '',
                    emoji: mode === 'pictures' ? '🖼️' : '🃏',
                    color: DUO_COLORS[store.decks.length % DUO_COLORS.length].name,
                    createdAt: new Date().toISOString(),
                    lastPlayedAt: null,
                };
                // The deck has to exist in the database before its cards can point to it
                if (!(await store.saveDeck(deck))) return;
                id = deck.id;
            }
            const start = useFlashcardStore.getState().cards.filter(c => c.deckId === id).reduce((max, c) => Math.max(max, c.order + 1), 0);
            const added = sides.map((s, i) => newCard(id, s.front, s.back, start + i, s.explanation));
            if (!(await useFlashcardStore.getState().saveCards(added))) return;
            toast.success(`${cardsWord(added.length)} added${changes.length ? `, ${changes.length} updated` : ''} 🎉`);
            onImported(id);
        } finally {
            setBusy(false);
        }
    };

    /** A few of the rows in question, each beside your card. */
    const sample = (likeness: 'same' | 'similar') => (
        <ul className="max-h-32 space-y-1 overflow-y-auto text-[11px] text-slate-600 dark:text-slate-300">
            {checked.flatMap((c, i) => (c.likeness === likeness ? [{ row: parsed!.cards[i], mine: c.existing, i }] : [])).slice(0, 20).map(({ row, mine, i }) => (
                <li key={i} className="[overflow-wrap:anywhere]">
                    <b>{row.front || '🖼'}</b>
                    <span className="text-slate-400"> · {mine ? `you have “${plainText(mine.front).slice(0, 60)}” in ${plainText(decks.find(d => d.id === mine.deckId)?.title ?? '')}` : 'also earlier in this file'}</span>
                </li>
            ))}
        </ul>
    );

    const tab = (value: Mode, label: string, icon: React.ReactNode) => (
        <button
            type="button"
            role="tab"
            aria-selected={mode === value}
            disabled={busy}
            onClick={() => setMode(value)}
            className={cn('flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold', mode === value ? 'bg-white text-sky-600 shadow dark:bg-slate-700 dark:text-sky-300' : 'text-slate-400')}
        >
            {icon}{label}
        </button>
    );

    return (
        <FlashModal
            title="Import cards"
            onClose={onClose}
            footer={
                <>
                    <button type="button" className={quietButton} onClick={onClose} disabled={busy}>Cancel</button>
                    <DuoButton color="green" onClick={() => void run()} disabled={busy || !count}>
                        {progress ? `Uploading ${progress.done} of ${progress.total}…` : busy ? 'Importing…' : action}
                    </DuoButton>
                </>
            }
        >
            <div role="tablist" className="flex gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
                {tab('csv', 'CSV file', <FileUp className="h-4 w-4" />)}
                {tab('pictures', 'Picture pairs', <Images className="h-4 w-4" />)}
            </div>

            {mode === 'csv' ? (
                <>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        One card per row, with the columns <b>front</b> and <b>back</b>. Optional columns: <b>front_image</b>, <b>back_image</b> and <b>explanation_image</b> (web links to pictures), and <b>explanation</b> (opens from a 💡 button after the answer).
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
                                        <span className="truncate">{c.backImage && '🖼 '}{c.back}{(c.explanation || c.explanationImage) && ' 💡'}</span>
                                    </li>
                                ))}
                            </ul>
                            {parsed.cards.length > 5 && <p className="text-xs text-slate-400">…and {parsed.cards.length - 5} more</p>}

                            {same.length > 0 && (
                                <div className="space-y-2 rounded-2xl border-2 border-amber-300 bg-amber-50 p-3 dark:border-amber-700 dark:bg-amber-900/20">
                                    <p className="text-xs font-extrabold text-amber-800 dark:text-amber-200">
                                        {cardsWord(same.length)} {same.length === 1 ? 'repeats one' : 'repeat ones'} you already have (or an earlier row)
                                    </p>
                                    {sample('same')}
                                    <div role="radiogroup" aria-label="What to do with repeated cards" className="grid grid-cols-3 gap-1">
                                        {REPEAT_CHOICES.map(choice => (
                                            <button
                                                key={choice.value}
                                                type="button"
                                                role="radio"
                                                aria-checked={repeats === choice.value}
                                                disabled={busy}
                                                onClick={() => setRepeats(choice.value)}
                                                className={cn('rounded-xl border-2 px-1 py-2 text-[11px] font-extrabold', repeats === choice.value ? 'border-sky-400 bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300' : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-800')}
                                            >
                                                {choice.label}
                                            </button>
                                        ))}
                                    </div>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {repeats === 'skip' && 'Your cards stay as they are.'}
                                        {repeats === 'update' && 'Your cards take the wording from the file and keep their Known / Unknown marks. They stay in the deck they are in.'}
                                        {repeats === 'add' && 'You will have these twice.'}
                                    </p>
                                </div>
                            )}
                            {alike.length > 0 && (
                                <div className="space-y-2 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800">
                                    <p className="text-xs font-extrabold text-slate-600 dark:text-slate-300">{cardsWord(alike.length)} {alike.length === 1 ? 'looks' : 'look'} like ones you have</p>
                                    {sample('similar')}
                                    <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                                        <input type="checkbox" checked={dropAlike} disabled={busy} onChange={e => setDropAlike(e.target.checked)} className="h-5 w-5 accent-sky-500" />
                                        Leave these out too
                                    </label>
                                </div>
                            )}
                        </div>
                    )}
                </>
            ) : (
                <>
                    <div className="space-y-3 rounded-2xl bg-sky-50 p-3 text-xs text-slate-600 dark:bg-sky-900/20 dark:text-slate-300">
                        <div>
                            <p className="font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-300">How to name them</p>
                            <p className="mt-1">
                                Each card needs two pictures with the same name, ending in <b>_A</b> for the front and <b>_B</b> for the back, before the file type:
                            </p>
                            <p className="mt-1 font-mono text-[11px] font-bold [overflow-wrap:anywhere]">
                                pair1_A.png + pair1_B.png<br />pair2_A.png + pair2_B.png<br />pair3_A.png + pair3_B.png
                            </p>
                            <p className="mt-1 text-slate-500 dark:text-slate-400">Capitals don’t matter, and PNG, JPG and WebP all work. Cards follow the numbers: 1, 2, 3… 10.</p>
                        </div>
                        <div>
                            <p className="font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-300">Best size</p>
                            <p className="mt-1">
                                <b>1000 × 1000 pixels</b> (square) fits every screen. <b>1200 × 900</b> (landscape) also works well. Bigger pictures are shrunk to 1000 pixels on the longest side.
                            </p>
                            <p className="mt-1 text-slate-500 dark:text-slate-400">Give both pictures of a pair the same shape, keep the subject in the middle, and avoid tiny writing: in the memory game the pictures are shown small.</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <DuoButton color="blue" onClick={() => pictureInput.current?.click()} disabled={busy}><Images className="h-4 w-4" /> {pictures.length ? 'Add more pictures' : 'Choose pictures'}</DuoButton>
                        {pictures.length > 0 && !busy && <button type="button" className={quietButton} onClick={() => setPictures([])}><X className="h-4 w-4" /> Clear</button>}
                        <input ref={pictureInput} type="file" accept="image/*" multiple className="hidden" onChange={e => { addPictures(e.target.files); e.target.value = ''; }} />
                    </div>

                    {pictures.length > 0 && (
                        <div className="space-y-2">
                            <p className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
                                {pictures.length} picture{pictures.length === 1 ? '' : 's'}: {pairs.length} card{pairs.length === 1 ? '' : 's'} found
                                {problems.length > 0 && <span className="text-amber-600"> · {problems.length} left out</span>}
                            </p>
                            <ul className="space-y-1">
                                {pairs.slice(0, 4).map(pair => (
                                    <li key={pair.name} className="rounded-xl bg-slate-50 p-2 dark:bg-slate-800">
                                        <div className="grid grid-cols-2 gap-2">
                                            <Thumb file={pair.front} label={`${pair.name}, front`} />
                                            <Thumb file={pair.back} label={`${pair.name}, back`} />
                                        </div>
                                        <p className="mt-1 truncate text-center text-[11px] font-bold text-slate-400">{pair.name}</p>
                                    </li>
                                ))}
                            </ul>
                            {pairs.length > 4 && <p className="text-xs text-slate-400">…and {pairs.length - 4} more</p>}
                            {problems.length > 0 && (
                                <ul className="max-h-28 space-y-0.5 overflow-y-auto rounded-xl bg-amber-50 p-2 text-[11px] font-bold text-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
                                    {problems.map(p => <li key={p} className="[overflow-wrap:anywhere]">{p}</li>)}
                                </ul>
                            )}
                        </div>
                    )}
                </>
            )}

            <div>
                <label className={fieldLabel} htmlFor="import-deck">Add them to</label>
                <select id="import-deck" className={textField} value={target} disabled={busy} onChange={e => setTarget(e.target.value)}>
                    <option value={NEW_DECK}>➕ A new deck</option>
                    {decks.map(d => <option key={d.id} value={d.id}>{plainText(d.title)}</option>)}
                </select>
                {!target && <input className={`${textField} mt-2`} value={name} disabled={busy} onChange={e => setName(e.target.value)} placeholder="Name of the new deck" aria-label="Name of the new deck" />}
            </div>
        </FlashModal>
    );
};
