import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useGarageStore } from '@/store/garageStore';
import type { Car, CarSpecs } from '@/types/Garage';
import { Field, btn, card, input, num, prettyDate } from './ui';

const FIELDS: [keyof CarSpecs, string, string][] = [
    ['oilType', 'Engine oil', '0W-20 full synthetic'],
    ['oilCapacity', 'Oil capacity', '4.4 qt'],
    ['oilFilter', 'Oil filter part #', ''],
    ['coolant', 'Coolant type', ''],
    ['transmissionFluid', 'Transmission fluid', ''],
    ['tireSize', 'Tire size', '205/55 R16'],
    ['tirePressureFront', 'Front pressure', '32 psi'],
    ['tirePressureRear', 'Rear pressure', '32 psi'],
    ['battery', 'Battery size', 'Group 35'],
    ['wipers', 'Wiper sizes', '26" / 16"'],
];

/** The numbers you need at the parts store, plus the odometer log. */
export const SpecsTab: React.FC<{ car: Car }> = ({ car }) => {
    const updateCar = useGarageStore(s => s.updateCar);
    const [specs, setSpecs] = useState<CarSpecs>(car.specs);
    const changed = JSON.stringify(specs) !== JSON.stringify(car.specs);

    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        if (await updateCar(car.id, c => ({ ...c, specs }))) toast.success('Specs saved');
    };

    const removeReading = (date: string) => {
        void updateCar(car.id, c => ({ ...c, readings: c.readings.filter(r => r.date !== date) }));
    };

    return (
        <div className="space-y-3">
            <form onSubmit={save} className={`${card} space-y-3 p-4`}>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {FIELDS.map(([key, label, example]) => (
                        <Field key={key} label={label}>
                            <input className={input} value={specs[key]} placeholder={example} onChange={e => setSpecs(s => ({ ...s, [key]: e.target.value }))} />
                        </Field>
                    ))}
                </div>
                <Field label="Notes">
                    <textarea className={`${input} min-h-20`} value={specs.notes} onChange={e => setSpecs(s => ({ ...s, notes: e.target.value }))} placeholder="Wheel nut torque, radio code, preferred shop…" />
                </Field>
                <button type="submit" disabled={!changed} className={btn.primary}>Save specs</button>
            </form>

            {(car.plate || car.vin) && (
                <p className={`${card} p-4 text-sm font-bold text-slate-600 dark:text-slate-300`}>
                    {[car.plate && `Plate ${car.plate}`, car.vin && `VIN ${car.vin}`].filter(Boolean).join(' · ')}
                </p>
            )}

            <div className={`${card} p-4`}>
                <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Odometer readings</h3>
                <ul className="space-y-1">
                    {[...car.readings].reverse().map(r => (
                        <li key={r.date} className="flex items-center justify-between gap-3 text-sm font-bold text-slate-600 dark:text-slate-300">
                            <span>{prettyDate(r.date)}</span>
                            <span className="ml-auto">{num(r.value)} {car.unit}</span>
                            <button type="button" onClick={() => removeReading(r.date)} aria-label={`Delete reading of ${prettyDate(r.date)}`} className="rounded-lg p-1.5 text-slate-300 hover:text-[#EA2B2B]">
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </li>
                    ))}
                </ul>
                {car.readings.length === 0 && <p className="text-sm font-bold text-slate-400">None yet.</p>}
            </div>
        </div>
    );
};
