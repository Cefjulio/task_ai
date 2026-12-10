import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { ServiceTier } from '@/types/Garage';
import { addMonths, daysBetween, type DueStatus, type ItemDue } from './garageLogic';

/** Small shared pieces for the Garage screens. */

export const card = 'rounded-3xl border-2 border-b-4 border-[#E5E5E5] bg-white dark:border-slate-700 dark:bg-slate-900';

export const input =
    'w-full min-w-0 rounded-2xl border-2 border-[#E5E5E5] bg-white px-3 py-2.5 text-base font-bold text-slate-900 placeholder:text-slate-300 focus:border-[#1CB0F6] focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-600';

const chunky = 'inline-flex items-center justify-center gap-1.5 rounded-2xl border-b-4 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-all active:translate-y-0.5 active:border-b-2 disabled:pointer-events-none disabled:opacity-50';

export const btn = {
    primary: `${chunky} border-[#58A700] bg-[#58CC02] text-white`,
    blue: `${chunky} border-[#1899D6] bg-[#1CB0F6] text-white`,
    plain: `${chunky} border-2 border-b-4 border-[#E5E5E5] bg-white text-[#777777] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300`,
    danger: `${chunky} border-2 border-b-4 border-[#FFDFE0] bg-white text-[#EA2B2B] dark:border-red-900/60 dark:bg-slate-800`,
};

export const STATUS_STYLE: Record<DueStatus, { label: string; base: string; chip: string }> = {
    overdue: { label: 'Overdue', base: '#FF4B4B', chip: 'bg-[#FFDFE0] text-[#EA2B2B] dark:bg-red-950 dark:text-red-300' },
    soon: { label: 'Due soon', base: '#FF9600', chip: 'bg-[#FFE9C7] text-[#B86E00] dark:bg-orange-950 dark:text-orange-300' },
    unknown: { label: 'Not logged', base: '#AFAFAF', chip: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400' },
    ok: { label: 'Good', base: '#58CC02', chip: 'bg-[#D7FFB8] text-[#3F7A00] dark:bg-green-950 dark:text-green-300' },
};

export const TIERS: Record<ServiceTier, string> = {
    check: 'Quick check',
    minor: 'Minor',
    intermediate: 'Intermediate',
    major: 'Major',
    long: 'Long-life',
};

export const Chip: React.FC<{ className?: string; children: React.ReactNode }> = ({ className = '', children }) => (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide ${className}`}>
        {children}
    </span>
);

export const Field: React.FC<{ label: string; hint?: string; className?: string; children: React.ReactNode }> = ({ label, hint, className = '', children }) => (
    <label className={`block min-w-0 ${className}`}>
        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-slate-400">{label}</span>
        {children}
        {hint && <span className="mt-1 block text-xs font-bold text-slate-400">{hint}</span>}
    </label>
);

export const Sheet: React.FC<{ title: string; onClose: () => void; onSubmit: () => void; footer: React.ReactNode; children: React.ReactNode }> = ({
    title, onClose, onSubmit, footer, children,
}) => {
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = overflow;
        };
    }, [onClose]);

    // Portal: the dashboard's animated wrapper would otherwise trap a fixed overlay
    return createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-sm sm:items-center sm:p-4">
            <form
                role="dialog"
                aria-modal="true"
                aria-label={title}
                onSubmit={e => { e.preventDefault(); onSubmit(); }}
                className="flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-3xl bg-white shadow-2xl dark:bg-slate-900 sm:rounded-3xl"
            >
                <header className="flex items-center justify-between gap-3 border-b-2 border-[#E5E5E5] px-5 py-4 dark:border-slate-800">
                    <h2 className="text-lg font-black text-slate-900 dark:text-white">{title}</h2>
                    <button type="button" onClick={onClose} aria-label="Close" className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                        <X className="h-5 w-5" />
                    </button>
                </header>
                <div className="space-y-4 overflow-y-auto px-5 py-4">{children}</div>
                <footer className="flex flex-wrap items-center justify-end gap-2 border-t-2 border-[#E5E5E5] px-5 py-4 dark:border-slate-800">{footer}</footer>
            </form>
        </div>,
        document.body
    );
};

// ── Wording ───────────────────────────────────────────────────────────────────

export const num = (n: number) => Math.round(n).toLocaleString('en-US');
export const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export const prettyDate = (day: string) => {
    const [y, m, d] = day.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const span = (days: number) => {
    if (days < 45) return `${days} day${days === 1 ? '' : 's'}`;
    if (days < 730) return `${Math.round(days / 30.4)} months`;
    return `${Math.round(days / 365)} years`;
};

/** "In 1,200 mi or 3 months" / "Overdue by 400 mi" */
export const dueText = (due: ItemDue, unit: string, today: string): string => {
    if (due.status === 'unknown') return 'Log when it was last done to start the countdown';
    const timeLeft = due.everyMonths && due.last ? daysFrom(today, due.last.date, due.everyMonths) : null;
    const left = due.distanceLeft;
    if (due.status === 'overdue') {
        const parts: string[] = [];
        if (left != null && left <= 0) parts.push(`${num(-left)} ${unit}`);
        if (timeLeft != null && timeLeft <= 0) parts.push(span(-timeLeft));
        return parts.length && parts[0] !== `0 ${unit}` ? `Overdue by ${parts.join(' and ')}` : 'Due now';
    }
    const parts: string[] = [];
    if (left != null) parts.push(`${num(left)} ${unit}`);
    if (timeLeft != null) parts.push(span(timeLeft));
    return `Due in ${parts.join(' or ')}`;
};

const daysFrom = (today: string, lastDate: string, months: number) => daysBetween(today, addMonths(lastDate, months));
