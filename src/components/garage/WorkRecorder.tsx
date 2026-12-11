import React, { useState } from 'react';
import { Check, ChevronDown, Eye } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import toast from 'react-hot-toast';
import { useGarageStore } from '@/store/garageStore';
import type { Car, ServiceTier } from '@/types/Garage';
import { playPin } from '@/utils/soundEffects';
import { carPlan, estimatedOdometer, readEntry, toDay, withRecord, workTitle } from './garageLogic';
import { CATEGORY, doneWord, needsSchedule } from './planTable';
import { Field, STATUS_STYLE, btn, card, input, num } from './ui';

type Choice = 'done' | 'checked';

const pick = 'inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-b-4 px-3 py-1.5 text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-2';
const off = 'border-[#E5E5E5] bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900';

/** The one place to record work: choose items from the category dropdowns, then save the visit. */
export const WorkRecorder: React.FC<{ car: Car }> = ({ car }) => {
    const updateCar = useGarageStore(s => s.updateCar);
    const [open, setOpen] = useState<ServiceTier | null>(null);
    const [choices, setChoices] = useState<Record<string, Choice>>({});
    const [date, setDate] = useState(toDay());
    const [odometer, setOdometer] = useState('');
    const [more, setMore] = useState(false);
    const [cost, setCost] = useState('');
    const [shop, setShop] = useState('');
    const [notes, setNotes] = useState('');
    const [error, setError] = useState('');

    const plan = carPlan(car);
    const tiers = (Object.keys(CATEGORY) as ServiceTier[]).filter(tier => car.items.some(i => i.tier === tier));
    const chosen = car.items.filter(i => choices[i.id]);
    const estimate = estimatedOdometer(car);

    const choose = (id: string, choice: Choice) => {
        setError('');
        setChoices(current => {
            const next = { ...current };
            if (next[id] === choice) delete next[id];
            else next[id] = choice;
            return next;
        });
    };

    const clear = () => {
        setChoices({});
        setOpen(null);
        setDate(toDay());
        setOdometer('');
        setMore(false);
        setCost('');
        setShop('');
        setNotes('');
        setError('');
    };

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        if (!chosen.length) return;
        const entry = readEntry(car, date, odometer, cost);
        if (typeof entry === 'string') return setError(entry);
        const { lowerThan } = entry;
        if (lowerThan && !window.confirm(`That is lower than your last reading (${num(lowerThan.value)} ${car.unit} on ${lowerThan.date}). Save it anyway?`)) return;

        const itemIds = chosen.map(i => i.id);
        const checkedItemIds = itemIds.filter(id => choices[id] === 'checked');
        void updateCar(car.id, c =>
            withRecord(c, {
                id: uuidv4(),
                type: 'maintenance',
                title: workTitle(c.items, itemIds, checkedItemIds),
                date,
                odometer: entry.reading,
                itemIds,
                checkedItemIds,
                cost: entry.price,
                shop: shop.trim(),
                notes: notes.trim(),
            })
        );
        playPin();
        toast.success(`Saved. ${itemIds.length === 1 ? 'Countdown' : `${itemIds.length} countdowns`} restarted.`);
        clear();
    };

    return (
        <form onSubmit={save} className={`${card} space-y-3 p-4`} aria-label="Record what you did">
            <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">Record what you did</h3>
                <p className="text-xs font-bold text-slate-400">Open a category and choose what you changed or checked.</p>
            </div>

            <div className="flex flex-wrap gap-2">
                {tiers.map(tier => {
                    const count = chosen.filter(i => i.tier === tier).length;
                    return (
                        <button
                            key={tier}
                            type="button"
                            aria-expanded={open === tier}
                            onClick={() => setOpen(open === tier ? null : tier)}
                            className={`${pick} py-2 ${open === tier ? 'border-[#1899D6] bg-[#DDF4FF] text-[#1479A8] dark:bg-sky-950 dark:text-sky-200' : 'border-[#E5E5E5] bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'}`}
                        >
                            {CATEGORY[tier]}
                            {count > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#58CC02] px-1 text-[11px] text-white">{count}</span>}
                            <ChevronDown className={`h-4 w-4 transition-transform ${open === tier ? 'rotate-180' : ''}`} />
                        </button>
                    );
                })}
            </div>

            {open && (
                <ul className="divide-y divide-slate-100 rounded-2xl border-2 border-[#E5E5E5] px-3 dark:divide-slate-800 dark:border-slate-700">
                    {plan.filter(due => due.item.tier === open).sort((a, b) => car.items.indexOf(a.item) - car.items.indexOf(b.item)).map(({ item, status }) => (
                        <li key={item.id} className="py-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="flex min-w-48 flex-1 items-center gap-2 text-sm font-extrabold text-slate-800 dark:text-slate-100">
                                    {item.name}
                                    {(status === 'overdue' || status === 'soon') && (
                                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: STATUS_STYLE[status].base }} title={STATUS_STYLE[status].label} />
                                    )}
                                </span>
                                <button
                                    type="button"
                                    aria-pressed={choices[item.id] === 'done'}
                                    aria-label={`${item.name}: ${doneWord(item.name)}`}
                                    onClick={() => choose(item.id, 'done')}
                                    className={`${pick} ${choices[item.id] === 'done' ? 'border-[#58A700] bg-[#58CC02] text-white' : off}`}
                                >
                                    <Check className="h-4 w-4" /> {doneWord(item.name)}
                                </button>
                                <button
                                    type="button"
                                    aria-pressed={choices[item.id] === 'checked'}
                                    aria-label={`${item.name}: Checked OK`}
                                    onClick={() => choose(item.id, 'checked')}
                                    className={`${pick} ${choices[item.id] === 'checked' ? 'border-[#1899D6] bg-[#1CB0F6] text-white' : off}`}
                                >
                                    <Eye className="h-4 w-4" /> Checked OK
                                </button>
                            </div>
                            {choices[item.id] === 'checked' && needsSchedule(item.name) && (
                                <p role="note" className="mt-2 rounded-xl bg-[#FFE9C7] px-3 py-2 text-xs font-bold text-[#8A5300] dark:bg-orange-950 dark:text-orange-200">
                                    This one wears in ways you can’t reliably see. It is normally replaced on schedule.
                                </p>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {chosen.length > 0 && (
                <div className="space-y-3 border-t-2 border-[#E5E5E5] pt-3 dark:border-slate-700">
                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400">{workTitle(car.items, chosen.map(i => i.id), chosen.filter(i => choices[i.id] === 'checked').map(i => i.id))}</p>
                    <div className="grid grid-cols-2 gap-3">
                        <Field label="Date">
                            <input type="date" className={input} value={date} max={toDay()} onChange={e => setDate(e.target.value)} />
                        </Field>
                        <Field label={`Odometer (${car.unit})`} hint={estimate != null ? `Now about ${num(estimate)}` : undefined}>
                            <input className={input} inputMode="numeric" value={odometer} onChange={e => setOdometer(e.target.value)} />
                        </Field>
                    </div>
                    {!odometer.trim() && <p className="text-xs font-bold text-[#B86E00]">Without the odometer, only the time countdown can run.</p>}

                    <button type="button" onClick={() => setMore(!more)} aria-expanded={more} className="text-xs font-extrabold text-[#1899D6] underline underline-offset-4">
                        {more ? 'Hide' : 'Add'} cost, shop and notes
                    </button>
                    {more && (
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Total cost">
                                <input className={input} inputMode="decimal" value={cost} onChange={e => setCost(e.target.value)} />
                            </Field>
                            <Field label="Shop / who did it">
                                <input className={input} value={shop} onChange={e => setShop(e.target.value)} />
                            </Field>
                            <Field label="Notes" className="col-span-2">
                                <textarea className={`${input} min-h-20`} value={notes} onChange={e => setNotes(e.target.value)} />
                            </Field>
                        </div>
                    )}

                    {error && <p role="alert" className="rounded-xl bg-[#FFDFE0] px-3 py-2 text-sm font-bold text-[#EA2B2B]">{error}</p>}

                    <div className="flex flex-wrap gap-2">
                        <button type="submit" className={btn.primary}>
                            Save {chosen.length} item{chosen.length === 1 ? '' : 's'}
                        </button>
                        <button type="button" onClick={clear} className={btn.plain}>Cancel</button>
                    </div>
                </div>
            )}
        </form>
    );
};
