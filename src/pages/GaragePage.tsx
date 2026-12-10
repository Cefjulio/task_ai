import React, { useState } from 'react';
import { AlertTriangle, Car as CarIcon, Gauge, Plus, Wrench } from 'lucide-react';
import { useGarageStore } from '@/store/garageStore';
import type { Car } from '@/types/Garage';
import { carHealth, carName, carPlan, estimatedOdometer, odometerIsStale, toDay, type ItemDue } from '@/components/garage/garageLogic';
import { CarDetail } from '@/components/garage/CarDetail';
import { CarFormModal } from '@/components/garage/CarFormModal';
import { Chip, STATUS_STYLE, btn, card, dueText, num } from '@/components/garage/ui';

type Selection = { carId: string; itemId: string | null; section: 'plan' | 'problems' };

const CarCard: React.FC<{ car: Car; onOpen: () => void }> = ({ car, onOpen }) => {
    const health = carHealth(car);
    const next = carPlan(car).find(d => d.status !== 'unknown');
    const odometer = estimatedOdometer(car);

    return (
        <button type="button" onClick={onOpen} className={`${card} overflow-hidden text-left transition-transform hover:-translate-y-0.5`}>
            <span className="flex items-center gap-3 p-4 text-white" style={{ background: car.color }}>
                <CarIcon className="h-8 w-8 shrink-0" />
                <span className="min-w-0">
                    <span className="block truncate text-lg font-black">{carName(car)}</span>
                    <span className="block truncate text-xs font-bold opacity-90">
                        {[
                            car.nickname ? [car.year, car.make, car.model].filter(Boolean).join(' ') : car.engine,
                            odometer != null && `${num(odometer)} ${car.unit}`,
                        ].filter(Boolean).join(' · ')}
                    </span>
                </span>
            </span>
            <span className="block space-y-2 p-4">
                <span className="flex flex-wrap gap-2">
                    {health.overdue > 0 && <Chip className={STATUS_STYLE.overdue.chip}>{health.overdue} overdue</Chip>}
                    {health.soon > 0 && <Chip className={STATUS_STYLE.soon.chip}>{health.soon} due soon</Chip>}
                    {health.openIssues > 0 && <Chip className="bg-[#F3E3FF] text-[#7B3FB0] dark:bg-purple-950 dark:text-purple-200">{health.openIssues} problem{health.openIssues === 1 ? '' : 's'}</Chip>}
                    {health.unknown > 0 && <Chip className={STATUS_STYLE.unknown.chip}>{health.unknown} not logged</Chip>}
                    {health.overdue + health.soon + health.unknown + health.openIssues === 0 && <Chip className={STATUS_STYLE.ok.chip}>All good</Chip>}
                </span>
                <span className="block text-xs font-bold text-slate-500 dark:text-slate-400">
                    {next ? `Next: ${next.item.name} · ${dueText(next, car.unit, toDay())}` : 'Open it and log your last services to start the countdowns.'}
                </span>
            </span>
        </button>
    );
};

export const GaragePage: React.FC = () => {
    const { cars, status, load } = useGarageStore();
    const [selected, setSelected] = useState<Selection | null>(null);
    const [adding, setAdding] = useState(false);

    if (status === 'loading') return <p className="py-10 text-center text-sm font-bold text-slate-400">Opening the garage…</p>;

    if (status === 'needs-setup') {
        return (
            <div className={`${card} mx-auto max-w-lg space-y-3 p-6 text-center`}>
                <Wrench className="mx-auto h-10 w-10 text-[#FF9600]" />
                <h2 className="text-lg font-black text-slate-900 dark:text-white">One step left</h2>
                <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                    Run <code>supabase_login_and_garage.sql</code> in the Supabase SQL editor, then press the button.
                </p>
                <button type="button" onClick={() => void load()} className={btn.blue}>Check again</button>
            </div>
        );
    }

    if (status === 'error') {
        return (
            <div className={`${card} mx-auto max-w-lg space-y-3 p-6 text-center`}>
                <p className="text-sm font-bold text-slate-500 dark:text-slate-400">Couldn’t load your cars. Check your connection.</p>
                <button type="button" onClick={() => void load()} className={btn.blue}>Try again</button>
            </div>
        );
    }

    const car = selected && cars.find(c => c.id === selected.carId);
    if (selected && car) {
        return <CarDetail key={car.id} car={car} initialItemId={selected.itemId} initialSection={selected.section} onBack={() => setSelected(null)} />;
    }

    const today = toDay();
    const alerts: { car: Car; due: ItemDue }[] = cars
        .flatMap(c => carPlan(c, today).filter(d => d.status === 'overdue' || d.status === 'soon').map(due => ({ car: c, due })))
        .sort((a, b) => (a.due.status === b.due.status ? b.due.progress - a.due.progress : a.due.status === 'overdue' ? -1 : 1));
    const problems = cars.flatMap(c => c.issues.filter(i => !i.fixedOn).map(issue => ({ car: c, issue })));
    const stale = cars.filter(c => odometerIsStale(c, today));

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-black text-slate-900 dark:text-white">Garage</h2>
                    <p className="text-sm font-bold text-slate-400">Maintenance, repairs and what’s due next</p>
                </div>
                <button type="button" onClick={() => setAdding(true)} className={btn.primary}>
                    <Plus className="h-4 w-4" /> Add car
                </button>
            </div>

            {(alerts.length > 0 || problems.length > 0 || stale.length > 0) && (
                <section className={`${card} p-4`}>
                    <h3 className="mb-2 flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        <AlertTriangle className="h-4 w-4 text-[#FF9600]" /> Needs attention
                    </h3>
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                        {alerts.map(({ car: c, due }) => (
                            <li key={`${c.id}-${due.item.id}`}>
                                <button type="button" onClick={() => setSelected({ carId: c.id, itemId: due.item.id, section: 'plan' })} className="flex w-full items-center gap-3 py-2.5 text-left">
                                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: STATUS_STYLE[due.status].base }} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-sm font-extrabold text-slate-800 dark:text-slate-100">{due.item.name}</span>
                                        <span className="block text-xs font-bold text-slate-400">{carName(c)} · {dueText(due, c.unit, today)}</span>
                                    </span>
                                </button>
                            </li>
                        ))}
                        {problems.map(({ car: c, issue }) => (
                            <li key={issue.id}>
                                <button type="button" onClick={() => setSelected({ carId: c.id, itemId: null, section: 'problems' })} className="flex w-full items-center gap-3 py-2.5 text-left">
                                    <span className="h-3 w-3 shrink-0 rounded-full bg-[#CE82FF]" />
                                    <span className="min-w-0 flex-1">
                                        <span className="block break-words text-sm font-extrabold text-slate-800 dark:text-slate-100">{issue.title}</span>
                                        <span className="block text-xs font-bold text-slate-400">{carName(c)} · open problem</span>
                                    </span>
                                </button>
                            </li>
                        ))}
                        {stale.map(c => (
                            <li key={`odo-${c.id}`}>
                                <button type="button" onClick={() => setSelected({ carId: c.id, itemId: null, section: 'plan' })} className="flex w-full items-center gap-3 py-2.5 text-left">
                                    <Gauge className="h-4 w-4 shrink-0 text-[#1CB0F6]" />
                                    <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100">Update the odometer of {carName(c)}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {cars.length === 0 ? (
                <div className={`${card} p-10 text-center`}>
                    <CarIcon className="mx-auto mb-3 h-12 w-12 text-slate-300" />
                    <p className="text-sm font-bold text-slate-400">No cars yet. Add one and you’ll get a maintenance plan to adjust.</p>
                </div>
            ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {cars.map(c => <CarCard key={c.id} car={c} onOpen={() => setSelected({ carId: c.id, itemId: null, section: 'plan' })} />)}
                </div>
            )}

            {adding && (
                <CarFormModal car={null} onClose={() => setAdding(false)} onSaved={id => setSelected({ carId: id, itemId: null, section: 'plan' })} />
            )}
        </div>
    );
};
