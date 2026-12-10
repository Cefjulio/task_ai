import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, Pencil, Plus, Wrench } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { useGarageStore } from '@/store/garageStore';
import type { Car, ServiceItem } from '@/types/Garage';
import { carPlan, toDay, type ItemDue } from './garageLogic';
import { defaultPlan } from './maintenanceTemplates';
import { Chip, STATUS_STYLE, TIERS, btn, card, dueText, num, prettyDate } from './ui';

const intervalText = (due: ItemDue, unit: string) =>
    [due.everyDistance && `${num(due.everyDistance)} ${unit}`, due.everyMonths && `${due.everyMonths} month${due.everyMonths === 1 ? '' : 's'}`]
        .filter(Boolean)
        .join(' or ');

const PlanRow: React.FC<{
    car: Car;
    due: ItemDue;
    open: boolean;
    onToggle: () => void;
    onDone: () => void;
    onEdit: () => void;
}> = ({ car, due, open, onToggle, onDone, onEdit }) => {
    const [ticked, setTicked] = useState<number[]>([]);
    const style = STATUS_STYLE[due.status];
    const { item, last } = due;

    return (
        <li className={`${card} overflow-hidden`}>
            <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 p-4 text-left">
                <span className="h-10 w-2 shrink-0 rounded-full" style={{ background: style.base }} />
                <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900 dark:text-white">{item.name}</span>
                        <Chip className={style.chip}>{style.label}</Chip>
                    </span>
                    <span className="mt-1 block text-xs font-bold text-slate-500 dark:text-slate-400">
                        {dueText(due, car.unit, toDay())}
                        {due.status !== 'unknown' && due.status !== 'overdue' && due.dueDate && ` · around ${prettyDate(due.dueDate)}`}
                    </span>
                    {due.status !== 'unknown' && (
                        <span className="mt-2 block h-2 overflow-hidden rounded-full bg-[#E5E5E5] dark:bg-slate-700">
                            <span className="block h-full rounded-full" style={{ width: `${Math.min(100, Math.max(4, due.progress * 100))}%`, background: style.base }} />
                        </span>
                    )}
                </span>
                <ChevronDown className={`h-5 w-5 shrink-0 text-slate-300 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="space-y-3 border-t-2 border-[#E5E5E5] p-4 dark:border-slate-700">
                    <p className="text-xs font-bold text-slate-400">
                        {TIERS[item.tier]} · every {intervalText(due, car.unit)}
                        {car.severe && item.severeSensitive && ' (shortened for severe driving)'}
                    </p>
                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        {last
                            ? `Last done ${prettyDate(last.date)}${last.odometer != null ? ` at ${num(last.odometer)} ${car.unit}` : ''}`
                            : 'Never logged. A best guess of the date is fine; if you don’t know, treat it as due.'}
                        {due.dueOdometer != null && ` · next at ${num(due.dueOdometer)} ${car.unit}`}
                    </p>

                    {item.steps.length > 0 && (
                        <ul className="space-y-1">
                            {item.steps.map((step, i) => (
                                <li key={i}>
                                    <label className="flex cursor-pointer items-start gap-3 rounded-xl px-1 py-1">
                                        <input
                                            type="checkbox"
                                            checked={ticked.includes(i)}
                                            onChange={() => setTicked(t => (t.includes(i) ? t.filter(x => x !== i) : [...t, i]))}
                                            className="mt-0.5 h-5 w-5 shrink-0 accent-[#58CC02]"
                                        />
                                        <span className={`text-sm font-bold ${ticked.includes(i) ? 'text-slate-300 line-through dark:text-slate-600' : 'text-slate-700 dark:text-slate-200'}`}>
                                            {step}
                                        </span>
                                    </label>
                                </li>
                            ))}
                        </ul>
                    )}
                    {item.parts && <p className="text-sm font-bold text-slate-600 dark:text-slate-300"><span className="text-slate-400">Parts: </span>{item.parts}</p>}
                    {item.note && <p className="rounded-xl bg-[#DDF4FF] px-3 py-2 text-xs font-bold text-[#1479A8] dark:bg-sky-950 dark:text-sky-200">{item.note}</p>}

                    <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => { setTicked([]); onDone(); }} className={btn.primary}>
                            <CheckCircle2 className="h-4 w-4" /> Mark done
                        </button>
                        <button type="button" onClick={onEdit} className={btn.plain}>
                            <Pencil className="h-4 w-4" /> Edit
                        </button>
                    </div>
                </div>
            )}
        </li>
    );
};

export const PlanTab: React.FC<{
    car: Car;
    openItemId: string | null;
    setOpenItemId: (id: string | null) => void;
    onLog: (itemIds: string[]) => void;
    onEditItem: (item: ServiceItem | null) => void;
}> = ({ car, openItemId, setOpenItemId, onLog, onEditItem }) => {
    const updateCar = useGarageStore(s => s.updateCar);
    const plan = carPlan(car);
    const have = new Set(car.items.map(i => i.name));
    const missing = defaultPlan(car, uuidv4).filter(i => !have.has(i.name));

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => onLog([])} className={btn.blue}>
                    <Wrench className="h-4 w-4" /> Log work done
                </button>
                <button type="button" onClick={() => onEditItem(null)} className={btn.plain}>
                    <Plus className="h-4 w-4" /> Add item
                </button>
            </div>

            <p className="text-xs font-bold text-slate-400">
                These are common starting intervals. Check your owner’s manual and edit any item that differs.
            </p>

            <ul className="space-y-3">
                {plan.map(due => (
                    <PlanRow
                        key={due.item.id}
                        car={car}
                        due={due}
                        open={openItemId === due.item.id}
                        onToggle={() => setOpenItemId(openItemId === due.item.id ? null : due.item.id)}
                        onDone={() => onLog([due.item.id])}
                        onEdit={() => onEditItem(due.item)}
                    />
                ))}
            </ul>

            {missing.length > 0 && (
                <button
                    type="button"
                    onClick={() => void updateCar(car.id, c => ({ ...c, items: [...c.items, ...missing] }))}
                    className="text-xs font-extrabold text-[#1899D6] underline underline-offset-4"
                >
                    Add {missing.length} suggested item{missing.length === 1 ? '' : 's'} not in this plan: {missing.map(i => i.name).join(', ')}
                </button>
            )}
        </div>
    );
};
