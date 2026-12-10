import React, { useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import toast from 'react-hot-toast';
import { useGarageStore } from '@/store/garageStore';
import type { Car, CarIssue, RecordType, ServiceRecord } from '@/types/Garage';
import { playPin } from '@/utils/soundEffects';
import { estimatedOdometer, latestReading, toDay, withRecord } from './garageLogic';
import { Field, Sheet, btn, input, num } from './ui';

export interface RecordDraft {
    record?: ServiceRecord; // editing an existing one
    itemIds?: string[]; // pre-ticked plan items
    type?: RecordType;
    issue?: CarIssue; // this entry fixes a problem
}

/** Log a service or repair. Ticked plan items restart their countdown from this date and odometer. */
export const RecordFormModal: React.FC<{ car: Car; draft: RecordDraft; onClose: () => void }> = ({ car, draft, onClose }) => {
    const updateCar = useGarageStore(s => s.updateCar);
    const { record, issue } = draft;
    const [type, setType] = useState<RecordType>(record?.type ?? draft.type ?? 'maintenance');
    const [title, setTitle] = useState(record?.title ?? issue?.title ?? '');
    const [date, setDate] = useState(record?.date ?? toDay());
    const [odometer, setOdometer] = useState(record?.odometer != null ? String(record.odometer) : '');
    const [itemIds, setItemIds] = useState<string[]>(record?.itemIds ?? draft.itemIds ?? []);
    const [cost, setCost] = useState(record?.cost != null ? String(record.cost) : '');
    const [shop, setShop] = useState(record?.shop ?? '');
    const [notes, setNotes] = useState(record?.notes ?? '');
    const [error, setError] = useState('');

    const estimate = estimatedOdometer(car);
    const names = car.items.filter(i => itemIds.includes(i.id)).map(i => i.name);

    const toggle = (id: string) => setItemIds(ids => (ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]));

    const save = () => {
        const finalTitle = title.trim() || names.join(', ');
        if (!finalTitle) return setError('Tick what was done, or write a short title.');
        if (!date) return setError('Pick the date it was done.');
        if (date > toDay()) return setError('That date is in the future.');
        const reading = odometer.trim() ? Number(odometer.replace(/[,\s]/g, '')) : null;
        if (reading != null && !(Number.isFinite(reading) && reading >= 0)) return setError('The odometer must be a number.');
        const price = cost.trim() ? Number(cost.replace(/[,\s$]/g, '')) : null;
        if (price != null && !(Number.isFinite(price) && price >= 0)) return setError('The cost must be a number.');

        // A reading that would make the odometer run backwards is usually a typo
        const latest = latestReading(car);
        if (reading != null && latest && date >= latest.date && reading < latest.value && !record) {
            if (!window.confirm(`That is lower than your last reading (${num(latest.value)} ${car.unit} on ${latest.date}). Save it anyway?`)) return;
        }

        const entry: ServiceRecord = {
            id: record?.id ?? uuidv4(),
            type,
            title: finalTitle,
            date,
            odometer: reading,
            itemIds,
            cost: price,
            shop: shop.trim(),
            notes: notes.trim(),
        };
        void updateCar(car.id, c => withRecord(c, entry, issue?.id));
        if (!record) {
            playPin();
            toast.success(itemIds.length ? `Logged. ${itemIds.length === 1 ? 'Countdown' : `${itemIds.length} countdowns`} restarted.` : 'Logged');
        }
        onClose();
    };

    return (
        <Sheet
            title={record ? 'Edit entry' : issue ? 'Log the repair' : 'Log work done'}
            onClose={onClose}
            onSubmit={save}
            footer={
                <>
                    <button type="button" onClick={onClose} className={btn.plain}>Cancel</button>
                    <button type="submit" className={btn.primary}>Save</button>
                </>
            }
        >
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Kind of work">
                {(['maintenance', 'repair'] as RecordType[]).map(t => (
                    <button key={t} type="button" role="radio" aria-checked={type === t} onClick={() => setType(t)} className={type === t ? btn.blue : btn.plain}>
                        {t}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
                <Field label="Date done">
                    <input type="date" className={input} value={date} max={toDay()} onChange={e => setDate(e.target.value)} />
                </Field>
                <Field label={`Odometer (${car.unit})`} hint={estimate != null ? `Now about ${num(estimate)}` : undefined}>
                    <input className={input} inputMode="numeric" value={odometer} onChange={e => setOdometer(e.target.value)} />
                </Field>
            </div>
            {!odometer.trim() && itemIds.length > 0 && (
                <p className="text-xs font-bold text-[#B86E00]">Without the odometer, only the time countdown can run.</p>
            )}

            <fieldset>
                <legend className="mb-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    Plan items done {itemIds.length > 0 && `(${itemIds.length})`}
                </legend>
                <div className="max-h-48 space-y-1 overflow-y-auto rounded-2xl border-2 border-[#E5E5E5] p-2 dark:border-slate-700">
                    {car.items.map(item => (
                        <label key={item.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">
                            <input type="checkbox" checked={itemIds.includes(item.id)} onChange={() => toggle(item.id)} className="h-5 w-5 shrink-0 accent-[#58CC02]" />
                            <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{item.name}</span>
                        </label>
                    ))}
                </div>
            </fieldset>

            <Field label="Title">
                <input className={input} value={title} onChange={e => setTitle(e.target.value)} placeholder={names.join(', ') || 'Replaced alternator'} />
            </Field>

            <div className="grid grid-cols-2 gap-3">
                <Field label="Total cost">
                    <input className={input} inputMode="decimal" value={cost} onChange={e => setCost(e.target.value)} />
                </Field>
                <Field label="Shop / who did it">
                    <input className={input} value={shop} onChange={e => setShop(e.target.value)} />
                </Field>
            </div>

            <Field label="Notes">
                <textarea className={`${input} min-h-20`} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Parts used, warranty, anything to remember" />
            </Field>

            {error && <p role="alert" className="rounded-xl bg-[#FFDFE0] px-3 py-2 text-sm font-bold text-[#EA2B2B]">{error}</p>}
        </Sheet>
    );
};
