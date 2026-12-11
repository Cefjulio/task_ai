import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { useGarageStore } from '@/store/garageStore';
import type { Car, ServiceItem, ServiceTier } from '@/types/Garage';
import { CATEGORY } from './planTable';
import { Field, Sheet, btn, input } from './ui';

const toInterval = (text: string): number | null => {
    const n = Math.round(Number(text.replace(/[,\s]/g, '')));
    return Number.isFinite(n) && n > 0 ? n : null;
};

/** Add or change one item of a car's maintenance plan. */
export const ItemFormModal: React.FC<{ car: Car; item: ServiceItem | null; onClose: () => void }> = ({ car, item, onClose }) => {
    const updateCar = useGarageStore(s => s.updateCar);
    const [name, setName] = useState(item?.name ?? '');
    const [tier, setTier] = useState<ServiceTier>(item?.tier ?? 'minor');
    const [distance, setDistance] = useState(item?.everyDistance ? String(item.everyDistance) : '');
    const [months, setMonths] = useState(item?.everyMonths ? String(item.everyMonths) : '');
    const [steps, setSteps] = useState(item?.steps.join('\n') ?? '');
    const [parts, setParts] = useState(item?.parts ?? '');
    const [note, setNote] = useState(item?.note ?? '');
    const [severe, setSevere] = useState(item?.severeSensitive ?? false);
    const [error, setError] = useState('');

    const save = () => {
        if (!name.trim()) return setError('Give it a name.');
        const everyDistance = toInterval(distance);
        const everyMonths = toInterval(months);
        if (!everyDistance && !everyMonths) return setError('Set how often: a distance, a number of months, or both.');
        const next: ServiceItem = {
            id: item?.id ?? uuidv4(),
            name: name.trim(),
            tier,
            everyDistance,
            everyMonths,
            steps: steps.split('\n').map(s => s.trim()).filter(Boolean),
            parts: parts.trim(),
            note: note.trim() || undefined,
            severeSensitive: severe,
        };
        void updateCar(car.id, c => ({
            ...c,
            items: item ? c.items.map(i => (i.id === item.id ? next : i)) : [...c.items, next],
        }));
        onClose();
    };

    const remove = () => {
        if (!item || !window.confirm(`Remove “${item.name}” from this car’s plan? Past history entries are kept.`)) return;
        void updateCar(car.id, c => ({ ...c, items: c.items.filter(i => i.id !== item.id) }));
        onClose();
    };

    return (
        <Sheet
            title={item ? 'Edit plan item' : 'New plan item'}
            onClose={onClose}
            onSubmit={save}
            footer={
                <>
                    {item && (
                        <button type="button" onClick={remove} className={`${btn.danger} mr-auto`}>
                            <Trash2 className="h-4 w-4" /> Remove
                        </button>
                    )}
                    <button type="button" onClick={onClose} className={btn.plain}>Cancel</button>
                    <button type="submit" className={btn.primary}>Save</button>
                </>
            }
        >
            <Field label="Name">
                <input className={input} value={name} onChange={e => setName(e.target.value)} />
            </Field>
            <div className="grid grid-cols-3 gap-3">
                <Field label={`Every (${car.unit})`}>
                    <input className={input} inputMode="numeric" value={distance} onChange={e => setDistance(e.target.value)} />
                </Field>
                <Field label="Or months">
                    <input className={input} inputMode="numeric" value={months} onChange={e => setMonths(e.target.value)} />
                </Field>
                <Field label="Category">
                    <select className={input} value={tier} onChange={e => setTier(e.target.value as ServiceTier)}>
                        {Object.entries(CATEGORY).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                    </select>
                </Field>
            </div>
            <Field label="How-to notes (optional, one step per line)" hint="Only shown here, not in the table">
                <textarea className={`${input} min-h-32`} value={steps} onChange={e => setSteps(e.target.value)} />
            </Field>
            <Field label="Parts / fluids">
                <input className={input} value={parts} onChange={e => setParts(e.target.value)} />
            </Field>
            <Field label="Note">
                <input className={input} value={note} onChange={e => setNote(e.target.value)} />
            </Field>
            <label className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" checked={severe} onChange={e => setSevere(e.target.checked)} className="h-5 w-5 accent-[#58CC02]" />
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">Shorten for severe driving</span>
            </label>
            {error && <p role="alert" className="rounded-xl bg-[#FFDFE0] px-3 py-2 text-sm font-bold text-[#EA2B2B]">{error}</p>}
        </Sheet>
    );
};
