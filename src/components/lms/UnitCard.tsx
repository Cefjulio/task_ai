import React from 'react';
import { Bookmark, Play } from 'lucide-react';
import { Lesson } from '@/types/Lms';
import { stripHtml } from '@/utils/htmlUtils';
import { DuoColor, DUO } from '@/utils/duoColors';
import { cn } from '@/components/ui/Button';
import { STATUS_META } from './bookStyles';
import { Unit } from './units';

interface UnitCardProps {
    unit: Unit;
    /** Vertical tab text — the book's section (its category). */
    sectionLabel: string;
    duo: DuoColor;
    /** Lesson currently open on the page (highlighted). */
    activeId?: string | null;
    /** Where "Continue" would take you (marked with a ▶). */
    continueId?: string | null;
    bookmarkId?: string;
    onOpen: (lessonId: string) => void;
    onToggleComplete: (lesson: Lesson) => void;
}

/**
 * One unit as a vertical block: a section tab down the left, the lessons stacked in rows,
 * and a green ✓ / pink ✗ box on the right of each row.
 */
export const UnitCard: React.FC<UnitCardProps> = ({
    unit, sectionLabel, duo, activeId, continueId, bookmarkId, onOpen, onToggleComplete,
}) => {
    const done = unit.lessons.filter(l => l.status === 'completed').length;
    const lastPage = unit.firstPage + unit.lessons.length - 1;
    const complete = done === unit.lessons.length;
    const tabText = Array.from(sectionLabel.toUpperCase()).slice(0, 14).join('');

    return (
        <section aria-label={`Unit ${unit.number}`}>
            <header className="mb-2 flex items-center justify-between gap-3 px-1">
                <h4 className="min-w-0 truncate text-base font-black text-[#4B4B4B] dark:text-slate-100">
                    Unit {unit.number}
                    <span className="ml-2 text-xs font-bold text-slate-400">
                        {unit.lessons.length > 1 ? `Lessons ${unit.firstPage}–${lastPage}` : `Lesson ${unit.firstPage}`}
                    </span>
                </h4>
                <span
                    className="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-black"
                    style={complete ? { backgroundColor: DUO.feather, color: '#fff' } : { backgroundColor: duo.soft, color: duo.shade }}
                >
                    {done}/{unit.lessons.length}
                </span>
            </header>

            <div className="flex overflow-hidden rounded-2xl border-2 border-b-4 border-[#E5E5E5] bg-white dark:border-slate-700 dark:bg-slate-900">
                {/* Vertical section tab */}
                <div
                    className="flex w-9 shrink-0 items-center justify-center border-r-2 border-[#E5E5E5] py-2 dark:border-slate-700"
                    style={{ backgroundColor: `${duo.base}26` }}
                    aria-hidden
                >
                    <span
                        className="text-[11px] font-black"
                        style={{ writingMode: 'vertical-rl', textOrientation: 'upright', letterSpacing: '0.18em', color: duo.shade }}
                    >
                        {tabText}
                    </span>
                </div>

                <ul className="min-w-0 flex-1 divide-y-2 divide-[#E5E5E5] dark:divide-slate-700">
                    {unit.lessons.map((lesson, i) => {
                        const page = unit.firstPage + i;
                        const meta = STATUS_META[lesson.status];
                        const isActive = lesson.id === activeId;
                        const isContinue = lesson.id === continueId;
                        const isDone = lesson.status === 'completed';
                        const title = stripHtml(lesson.title) || 'Untitled lesson';

                        return (
                            <li
                                key={lesson.id}
                                data-active={isActive}
                                className={cn('flex items-stretch', isActive && 'bg-[#F7F7F7] dark:bg-slate-800/60')}
                                style={isActive ? { boxShadow: `inset 4px 0 0 ${duo.base}` } : undefined}
                            >
                                <button
                                    onClick={() => onOpen(lesson.id)}
                                    aria-current={isActive ? 'page' : undefined}
                                    className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                                >
                                    <span className="w-5 shrink-0 text-right text-xs font-black tabular-nums text-slate-300 dark:text-slate-600">
                                        {page}
                                    </span>
                                    <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                                        <span
                                            className={cn(
                                                'line-clamp-2 text-sm font-bold leading-snug [overflow-wrap:anywhere]',
                                                isDone ? 'text-slate-400 dark:text-slate-500' : 'text-[#4B4B4B] dark:text-slate-100'
                                            )}
                                        >
                                            {title}
                                        </span>
                                        {isContinue && (
                                            <span
                                                className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
                                                style={{ backgroundColor: DUO.feather }}
                                            >
                                                <Play className="h-2.5 w-2.5 fill-current" /> Continue
                                            </span>
                                        )}
                                    </span>
                                    {lesson.id === bookmarkId && (
                                        <Bookmark className="h-4 w-4 shrink-0 fill-[#FF4B4B] text-[#FF4B4B]" aria-label="Bookmarked" />
                                    )}
                                </button>

                                {/* ✓ / ✗ box: tap to flip between done and not done */}
                                <button
                                    onClick={() => onToggleComplete(lesson)}
                                    aria-pressed={isDone}
                                    aria-label={isDone ? `Mark lesson ${page} not done` : `Mark lesson ${page} done`}
                                    title={isDone ? 'Done — click to undo' : `${meta.label} — click to mark done`}
                                    className="flex w-12 shrink-0 items-center justify-center border-l-2 border-[#E5E5E5] transition-[filter] hover:brightness-95 active:brightness-90 dark:border-slate-700 dark:aria-[pressed=false]:!bg-white/10"
                                    style={{ backgroundColor: isDone ? meta.color : meta.soft, color: isDone ? meta.onColor : meta.ink }}
                                >
                                    <meta.Icon className="h-5 w-5" strokeWidth={4} />
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </div>
        </section>
    );
};
