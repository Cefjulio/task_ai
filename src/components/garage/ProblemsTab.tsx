import React, { useState } from 'react';
import { Plus, Trash2, Wrench } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { useGarageStore } from '@/store/garageStore';
import type { Car, CarIssue } from '@/types/Garage';
import { toDay } from './garageLogic';
import { btn, card, input, prettyDate } from './ui';

/** Things that are wrong or odd and not fixed yet: noises, leaks, warning lights. */
export const ProblemsTab: React.FC<{ car: Car; onFix: (issue: CarIssue) => void }> = ({ car, onFix }) => {
    const updateCar = useGarageStore(s => s.updateCar);
    const [title, setTitle] = useState('');
    const [notes, setNotes] = useState('');

    const open = car.issues.filter(i => !i.fixedOn);
    const fixed = car.issues.filter(i => i.fixedOn).sort((a, b) => (b.fixedOn as string).localeCompare(a.fixedOn as string));

    const add = (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim()) return;
        const issue: CarIssue = { id: uuidv4(), title: title.trim(), notes: notes.trim(), noticedOn: toDay(), fixedOn: null, recordId: null };
        void updateCar(car.id, c => ({ ...c, issues: [issue, ...c.issues] }));
        setTitle('');
        setNotes('');
    };

    const remove = (issue: CarIssue) => {
        if (!window.confirm(`Delete the problem “${issue.title}”?`)) return;
        void updateCar(car.id, c => ({ ...c, issues: c.issues.filter(i => i.id !== issue.id) }));
    };

    const row = (issue: CarIssue) => (
        <li key={issue.id} className={`${card} flex items-start justify-between gap-3 p-4`}>
            <div className="min-w-0">
                <p className={`break-words text-sm font-extrabold ${issue.fixedOn ? 'text-slate-400 line-through' : 'text-slate-900 dark:text-white'}`}>{issue.title}</p>
                <p className="mt-1 text-xs font-bold text-slate-400">
                    Noticed {prettyDate(issue.noticedOn)}
                    {issue.fixedOn && ` · fixed ${prettyDate(issue.fixedOn)}`}
                </p>
                {issue.notes && <p className="mt-1 break-words text-sm font-medium text-slate-600 dark:text-slate-300">{issue.notes}</p>}
                {!issue.fixedOn && (
                    <button type="button" onClick={() => onFix(issue)} className={`${btn.primary} mt-3`}>
                        <Wrench className="h-4 w-4" /> Log the repair
                    </button>
                )}
            </div>
            <button type="button" onClick={() => remove(issue)} aria-label={`Delete ${issue.title}`} className="shrink-0 rounded-xl p-2 text-slate-400 hover:bg-red-50 hover:text-[#EA2B2B] dark:hover:bg-red-950">
                <Trash2 className="h-4 w-4" />
            </button>
        </li>
    );

    return (
        <div className="space-y-3">
            <form onSubmit={add} className={`${card} space-y-2 p-4`}>
                <input className={input} value={title} onChange={e => setTitle(e.target.value)} placeholder="What’s wrong? e.g. Squeak when braking" aria-label="Problem" />
                <input className={input} value={notes} onChange={e => setNotes(e.target.value)} placeholder="When does it happen? (optional)" aria-label="Details" />
                <button type="submit" disabled={!title.trim()} className={btn.blue}>
                    <Plus className="h-4 w-4" /> Add problem
                </button>
            </form>
            {open.length === 0 && <p className="text-center text-sm font-bold text-slate-400">No open problems.</p>}
            <ul className="space-y-3">{open.map(row)}</ul>
            {fixed.length > 0 && (
                <>
                    <h3 className="pt-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Fixed</h3>
                    <ul className="space-y-3">{fixed.map(row)}</ul>
                </>
            )}
        </div>
    );
};
