import React, { useMemo, useState } from 'react';
import { BookOpen, Bookmark, CheckCheck, Play, Plus, RotateCcw, Trophy } from 'lucide-react';
import { Course, Lesson, LessonStatus } from '@/types/Lms';
import { cn } from '@/components/ui/Button';
import { DUO, DuoColor } from '@/utils/duoColors';
import { PAPER_CLASS } from './bookStyles';
import { UnitCard } from './UnitCard';
import { groupIntoUnits } from './units';
import { PageActions } from './pageActions';

interface BookMapProps {
    course: Course;
    lessons: Lesson[]; // already in page order
    duo: DuoColor;
    bookmarkId?: string;
    /** Where Continue goes: the bookmark, else where the book was left, else the first unfinished lesson. */
    continueId: string | null;
    continueFromBookmark: boolean;
    onOpen: (lessonId: string) => void;
    onToggleComplete: (lesson: Lesson) => void;
    onSetAllStatus: (status: LessonStatus) => void;
    onAddLesson: () => void;
    actions: PageActions;
}

/** What you see when you open a book: every unit at a glance, a green ✓ / pink ✗ per lesson. */
export const BookMap: React.FC<BookMapProps> = ({
    course, lessons, duo, bookmarkId, continueId, continueFromBookmark, onOpen, onToggleComplete, onSetAllStatus, onAddLesson, actions,
}) => {
    const [menuId, setMenuId] = useState<string | null>(null);
    const units = useMemo(() => groupIntoUnits(lessons), [lessons]);
    const completedCount = lessons.filter(l => l.status === 'completed').length;
    const finished = lessons.length > 0 && completedCount === lessons.length;
    const continuePage = continueId ? lessons.findIndex(l => l.id === continueId) + 1 : 0;
    const sectionLabel = course.category || 'Section';

    if (lessons.length === 0) {
        return (
            <div className={cn('flex flex-col items-center justify-center gap-4 rounded-2xl p-10 text-center', PAPER_CLASS)}>
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#F7F7F7] text-4xl dark:bg-slate-800">📖</div>
                <div>
                    <h3 className="text-xl font-black text-[#4B4B4B] dark:text-white">This book is empty</h3>
                    <p className="mt-1 max-w-xs text-sm font-bold text-slate-400">
                        Every page you add shows up here in units of five, with a ✓ or ✗ to track it.
                    </p>
                </div>
                <button
                    onClick={onAddLesson}
                    className="flex items-center gap-2 rounded-2xl border-b-4 px-6 py-3 text-sm font-extrabold uppercase tracking-wider text-white transition-all active:translate-y-0.5 active:border-b-2"
                    style={{ backgroundColor: DUO.feather, borderColor: DUO.featherShade }}
                >
                    <Plus className="h-4 w-4" />
                    Add the first page
                </button>
            </div>
        );
    }

    return (
        <div className={cn('rounded-2xl p-4 sm:p-6', PAPER_CLASS)}>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                {finished ? (
                    <div
                        className="flex items-center gap-2 rounded-2xl border-b-4 px-5 py-3 text-sm font-extrabold uppercase tracking-wider"
                        style={{ backgroundColor: DUO.bee, borderColor: DUO.beeShade, color: '#6B4E00' }}
                    >
                        <Trophy className="h-5 w-5" />
                        Book complete!
                    </div>
                ) : (
                    <button
                        onClick={() => continueId && onOpen(continueId)}
                        disabled={!continueId}
                        className="flex items-center gap-2 rounded-2xl border-b-4 px-6 py-3 text-sm font-extrabold uppercase tracking-wider text-white shadow-sm transition-all active:translate-y-0.5 active:border-b-2 disabled:opacity-50"
                        style={{ backgroundColor: DUO.feather, borderColor: DUO.featherShade }}
                    >
                        {continueFromBookmark ? <Bookmark className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
                        Continue · Lesson {continuePage}
                    </button>
                )}

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => onSetAllStatus(finished ? 'not_started' : 'completed')}
                        className="flex items-center gap-1.5 rounded-xl border-2 border-b-4 border-[#E5E5E5] bg-white px-3 py-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 transition-all hover:bg-slate-50 active:translate-y-0.5 active:border-b-2 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                        {finished ? <RotateCcw className="h-3.5 w-3.5" /> : <CheckCheck className="h-3.5 w-3.5" />}
                        {finished ? 'Mark all not done' : 'Mark all done'}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-x-8 gap-y-7 lg:grid-cols-2">
                {units.map(unit => (
                    <UnitCard
                        key={unit.number}
                        unit={unit}
                        sectionLabel={sectionLabel}
                        duo={duo}
                        continueId={finished ? null : continueId}
                        bookmarkId={bookmarkId}
                        onOpen={onOpen}
                        onToggleComplete={onToggleComplete}
                        actions={actions}
                        menuId={menuId}
                        onMenu={setMenuId}
                        total={lessons.length}
                    />
                ))}
            </div>

            <p className="mt-6 flex items-center justify-center gap-2 text-xs font-bold text-slate-400">
                <BookOpen className="h-3.5 w-3.5" />
                Tap a page to read it · ⋮ to edit, move or delete · tap the box to mark it done
            </p>
        </div>
    );
};
