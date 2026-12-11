import React from 'react';
import { Pencil, Trash2, Wrench } from 'lucide-react';
import { useGarageStore } from '@/store/garageStore';
import type { Car, ServiceRecord } from '@/types/Garage';
import { totalSpent, withoutRecord } from './garageLogic';
import { Chip, btn, card, money, num, prettyDate } from './ui';

export const HistoryTab: React.FC<{ car: Car; onLog: () => void; onEdit: (record: ServiceRecord) => void }> = ({ car, onLog, onEdit }) => {
    const updateCar = useGarageStore(s => s.updateCar);
    const records = [...car.records].sort((a, b) => b.date.localeCompare(a.date) || (b.odometer ?? 0) - (a.odometer ?? 0));
    const year = new Date().getFullYear();

    const remove = (record: ServiceRecord) => {
        if (!window.confirm(`Delete “${record.title}” from ${prettyDate(record.date)}? Its countdowns go back to the entry before it.`)) return;
        void updateCar(car.id, c => withoutRecord(c, record.id));
    };

    return (
        <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
                {[
                    [`Spent in ${year}`, money(totalSpent(car.records, year))],
                    ['Spent in total', money(totalSpent(car.records))],
                    ['Entries', String(car.records.length)],
                ].map(([label, value]) => (
                    <div key={label} className={`${card} p-3 text-center`}>
                        <p className="text-lg font-black text-slate-900 dark:text-white">{value}</p>
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">{label}</p>
                    </div>
                ))}
            </div>

            <button type="button" onClick={onLog} className={btn.blue}>
                <Wrench className="h-4 w-4" /> Add repair or other work
            </button>

            {records.length === 0 && (
                <p className={`${card} p-6 text-center text-sm font-bold text-slate-400`}>
                    Nothing logged yet. Add past services too; they start the countdowns.
                </p>
            )}

            <ul className="space-y-3">
                {records.map(r => (
                    <li key={r.id} className={`${card} p-4`}>
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="break-words text-sm font-extrabold text-slate-900 dark:text-white">{r.title}</p>
                                <p className="mt-1 text-xs font-bold text-slate-400">
                                    {[prettyDate(r.date), r.odometer != null && `${num(r.odometer)} ${car.unit}`, r.cost != null && `cost ${money(r.cost)}`, r.shop]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </p>
                                {r.notes && <p className="mt-2 whitespace-pre-wrap break-words text-sm font-medium text-slate-600 dark:text-slate-300">{r.notes}</p>}
                            </div>
                            <Chip className={r.type === 'repair' ? 'bg-[#F3E3FF] text-[#7B3FB0] dark:bg-purple-950 dark:text-purple-200' : 'bg-[#DDF4FF] text-[#1479A8] dark:bg-sky-950 dark:text-sky-200'}>
                                {r.type}
                            </Chip>
                        </div>
                        <div className="mt-2 flex justify-end gap-1">
                            <button type="button" onClick={() => onEdit(r)} aria-label={`Edit ${r.title}`} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                                <Pencil className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => remove(r)} aria-label={`Delete ${r.title}`} className="rounded-xl p-2 text-slate-400 hover:bg-red-50 hover:text-[#EA2B2B] dark:hover:bg-red-950">
                                <Trash2 className="h-4 w-4" />
                            </button>
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
};
