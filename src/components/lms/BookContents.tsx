import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCheck, RotateCcw } from 'lucide-react';
import { Course, Lesson, LessonStatus } from '@/types/Lms';
import { QuillContent } from '@/components/ui/QuillContent';
import { cn } from '@/components/ui/Button';
import { DUO, DuoColor } from '@/utils/duoColors';
import { PAPER_CLASS } from './bookStyles';
import { UnitCard } from './UnitCard';
import { groupIntoUnits } from './units';
import { PageActions } from './pageActions';

interface BookContentsProps {
    course: Course;
    lessons: Lesson[]; // already in page order
    activeId: string | null;
    bookmarkId?: string;
    duo: DuoColor;
    onSelect: (lessonId: string) => void;
    onToggleComplete: (lesson: Lesson) => void;
    onSetAllStatus: (status: LessonStatus) => void;
    className?: string;
    actions: PageActions;
}

/** The left-hand page while reading: every unit stacked vertically, tap a lesson to turn to it. */
export const BookContents: React.FC<BookContentsProps> = ({
    course, lessons, activeId, bookmarkId, duo, onSelect, onToggleComplete, onSetAllStatus, className, actions,
}) => {
    const [menuId, setMenuId] = useState<string | null>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const units = useMemo(() => groupIntoUnits(lessons), [lessons]);
    const completedCount = lessons.filter(l => l.status === 'completed').length;
    const allDone = lessons.length > 0 && completedCount === lessons.length;
    const sectionLabel = course.category || 'Section';

    // Keep the current lesson's row in view without scrolling the whole window
    useEffect(() => {
        const list = listRef.current;
        const active = list?.querySelector<HTMLElement>('[data-active="true"]');
        if (!list || !active) return;
        const top = active.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
        if (top < list.scrollTop || top + active.offsetHeight > list.scrollTop + list.clientHeight) {
            list.scrollTop = top - list.clientHeight / 2 + active.offsetHeight / 2;
        }
    }, [activeId]);

    return (
        <div className={cn('relative flex h-full flex-col overflow-hidden rounded-2xl', PAPER_CLASS, className)}>
            <div className="shrink-0 border-b-2 border-dashed border-[#E5E5E5] px-5 pb-4 pt-5 dark:border-slate-700">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.25em]" style={{ color: duo.shade }}>
                    Contents
                </p>
                <h3 className="mt-1 text-xl font-black leading-snug text-[#4B4B4B] dark:text-white">
                    <span className="mr-2">{course.emoji || '📚'}</span>
                    {course.title}
                </h3>
                {course.description && (
                    <QuillContent
                        html={course.description}
                        className="!p-0 mt-2 line-clamp-2 text-xs text-slate-500 dark:text-slate-400 [&_p]:m-0"
                    />
                )}

                {lessons.length > 0 && (
                    <div className="mt-3 flex items-center justify-between gap-3">
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                            {completedCount} of {lessons.length} done
                        </span>
                        <button
                            onClick={() => onSetAllStatus(allDone ? 'not_started' : 'completed')}
                            className={cn(
                                'flex items-center gap-1.5 rounded-xl border-2 border-b-4 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider transition-all active:translate-y-0.5 active:border-b-2',
                                allDone
                                    ? 'border-[#E5E5E5] bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                    : 'text-white'
                            )}
                            style={allDone ? undefined : { backgroundColor: DUO.feather, borderColor: DUO.featherShade }}
                        >
                            {allDone ? <RotateCcw className="h-3.5 w-3.5" /> : <CheckCheck className="h-3.5 w-3.5" />}
                            {allDone ? 'Mark all not done' : 'Mark all done'}
                        </button>
                    </div>
                )}
            </div>

            {lessons.length === 0 ? (
                <p className="m-auto px-8 text-center text-sm font-bold text-slate-400">
                    No pages yet — add the first one to start this book.
                </p>
            ) : (
                <div ref={listRef} className="custom-scrollbar relative flex-1 space-y-5 overflow-y-auto px-4 py-4">
                    {units.map(unit => (
                        <UnitCard
                            key={unit.number}
                            unit={unit}
                            sectionLabel={sectionLabel}
                            duo={duo}
                            activeId={activeId}
                            bookmarkId={bookmarkId}
                            onOpen={onSelect}
                            onToggleComplete={onToggleComplete}
                            actions={actions}
                            menuId={menuId}
                            onMenu={setMenuId}
                            total={lessons.length}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};
