import React, { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { BookOpen, BookOpenCheck, Pin, PinOff, Play, Sparkles, Trophy } from 'lucide-react';
import { Course, Lesson } from '@/types/Lms';
import { useLmsReaderStore } from '@/store/lmsReaderStore';
import { useLmsStore } from '@/store/lmsStore';
import { stripHtml } from '@/utils/htmlUtils';
import { DUO, duoFor } from '@/utils/duoColors';
import { rotateFx } from '@/utils/readingFx';
import { cn } from '@/components/ui/Button';
import { ReadingSet, relativeDays, shortTitle } from './readingQueue';
import { useReadingPin } from './useReadingPin';
import { FolderPath } from '@/components/folders/FolderPath';

interface ReadingAreaProps {
    reading: ReadingSet;
    lessons: Lesson[];
    /** Open a book; with a lesson id it opens straight on that page. */
    onOpen: (course: Course, lessonId: string | null) => void;
}

// Survives the area unmounting while a book is open, so coming back can tell the automatic pick was rotated.
let rememberedAutoId: string | null | undefined;

type CardKind = 'pinned' | 'auto';

const ReadingCard: React.FC<{
    course: Course;
    kind: CardKind;
    lessons: Lesson[];
    onOpen: ReadingAreaProps['onOpen'];
    onTogglePin: (course: Course, origin?: Element | null) => void;
}> = ({ course, kind, lessons, onOpen, onTogglePin }) => {
    const lastReadId = useLmsReaderStore(s => s.lastRead[course.id]);
    const duo = duoFor(course.color);
    const isAuto = kind === 'auto';

    const ordered = useMemo(() => [...lessons].sort((a, b) => a.order - b.order), [lessons]);
    const total = ordered.length;
    const completed = ordered.filter(l => l.status === 'completed').length;
    const finished = total > 0 && completed === total;

    // Where Continue leads: the bookmark → where it was left → the first unfinished page
    const resumeIndex = useMemo(() => {
        const at = (id?: string | null) => (id ? ordered.findIndex(l => l.id === id) : -1);
        const bookmark = at(course.bookmarkLessonId);
        if (bookmark >= 0) return bookmark;
        const last = at(lastReadId);
        if (last >= 0) return last;
        const open = ordered.findIndex(l => l.status !== 'completed');
        return open >= 0 ? open : 0;
    }, [ordered, course.bookmarkLessonId, lastReadId]);

    const resumeLesson = total > 0 ? ordered[resumeIndex] : null;
    const started = completed > 0 || !!course.bookmarkLessonId || !!lastReadId;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    const lastRead = relativeDays(course.lastReadAt);
    const summary = course.description ? stripHtml(course.description) : '';

    const ctaLabel = finished
        ? 'Open book'
        : !resumeLesson
            ? 'Open book'
            : started
                ? `Continue · Page ${resumeIndex + 1}`
                : 'Start reading';

    return (
        <motion.article
            layout
            data-reading-card={course.id}
            data-kind={kind}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94, y: -8 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className={cn(
                'relative flex min-w-0 flex-col gap-3 rounded-2xl border-2 border-b-4 bg-white p-4 dark:bg-slate-900',
                isAuto
                    ? 'border-dashed border-[#FFC800] bg-[#FFFBEA] dark:border-[#E5B400]/70 dark:bg-slate-900'
                    : 'border-[#E5E5E5] dark:border-slate-700'
            )}
        >
            <div className="flex gap-3">
                {/* Mini book cover */}
                <div className="relative h-[92px] w-[64px] shrink-0">
                    <div
                        className="absolute inset-0 overflow-hidden rounded-l-md rounded-r-xl border-b-[6px]"
                        style={{ backgroundColor: duo.base, borderColor: duo.shade, color: duo.onBase }}
                    >
                        <div className="absolute inset-y-0 left-0 w-2" style={{ backgroundColor: duo.shade }} />
                        <div className="pointer-events-none absolute -right-4 -top-4 h-12 w-12 rounded-full bg-white/15" />
                        <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-[40%] -translate-y-[55%] items-center justify-center rounded-full bg-white text-xl shadow-sm">
                            {course.emoji || '📚'}
                        </span>
                    </div>
                    {finished && (
                        <span
                            className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border-b-2 text-white"
                            style={{ backgroundColor: DUO.bee, borderColor: DUO.beeShade }}
                            title="Book complete!"
                        >
                            <Trophy className="h-3 w-3" />
                        </span>
                    )}
                </div>

                <div className="min-w-0 flex-1">
                    <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                        style={
                            isAuto
                                ? { backgroundColor: DUO.beeSoft, color: '#B38600' }
                                : { backgroundColor: '#DDF4FF', color: DUO.macawShade }
                        }
                    >
                        {isAuto ? <Sparkles className="h-3 w-3" /> : <Pin className="h-3 w-3 fill-current" />}
                        {isAuto ? 'Automatic pin' : 'Pinned'}
                    </span>
                    <h3
                        className="mt-1 line-clamp-2 text-[15px] font-black leading-snug text-[#4B4B4B] [overflow-wrap:anywhere] dark:text-slate-100"
                        title={summary || course.title}
                    >
                        {course.title}
                    </h3>
                    {course.category && (
                        <p className="mt-0.5 truncate text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                            {course.category}
                        </p>
                    )}
                    <FolderPath kind="books" itemId={course.id} className="mt-1 text-slate-400" />
                </div>
            </div>

            {/* Progress */}
            <div>
                <div className="mb-1 flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    <span>{total === 0 ? 'Empty book' : `${completed} of ${total} done`}</span>
                    <span>{total > 0 ? `${percent}%` : ''}</span>
                </div>
                <div
                    className="h-3 overflow-hidden rounded-full bg-[#E5E5E5] dark:bg-slate-700"
                    role="progressbar"
                    aria-label={`${course.title} progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                >
                    <div
                        className="h-full rounded-full transition-[width] duration-700"
                        style={{ width: `${percent}%`, minWidth: percent > 0 ? 10 : 0, backgroundColor: duo.base }}
                    />
                </div>
                <p className="mt-1.5 text-[11px] font-bold text-slate-400">
                    {lastRead ? `Last read ${lastRead}` : 'Not read yet'}
                    {isAuto && !lastRead && ' · longest unread'}
                </p>
            </div>

            {isAuto && (
                <p className="rounded-xl bg-[#FFF4C2]/70 px-3 py-2 text-[11px] font-bold leading-snug text-[#8A6A00] dark:bg-amber-400/10 dark:text-amber-200/80">
                    Picked for you — it's the book you've gone longest without reading. Read a page and it goes back to the
                    shelf so the next one steps in. Pin it to keep it here.
                </p>
            )}
            {finished && !isAuto && (
                <p className="rounded-xl bg-[#D7FFB8]/60 px-3 py-2 text-[11px] font-bold leading-snug text-[#3F7F00] dark:bg-emerald-400/10 dark:text-emerald-200/80">
                    You finished this one 🎉 Unpin it to make room for the next book.
                </p>
            )}

            <div className="mt-auto flex items-center gap-2">
                <button
                    onClick={() => onOpen(course, resumeLesson?.id ?? null)}
                    className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl border-b-4 px-3 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white transition-all active:translate-y-0.5 active:border-b-2"
                    style={{ backgroundColor: DUO.feather, borderColor: DUO.featherShade }}
                >
                    {finished || !resumeLesson ? <BookOpen className="h-4 w-4 shrink-0" /> : <Play className="h-4 w-4 shrink-0 fill-current" />}
                    <span className="truncate">{ctaLabel}</span>
                </button>

                <motion.button
                    whileTap={{ scale: 0.88, rotate: -14 }}
                    onClick={(e) => onTogglePin(course, e.currentTarget)}
                    aria-pressed={kind === 'pinned'}
                    aria-label={kind === 'pinned' ? `Unpin ${course.title}` : `Pin ${course.title} so it stays in Reading`}
                    title={kind === 'pinned' ? 'Unpin — send back to the shelf' : 'Pin it — keep it in Reading until you unpin it'}
                    className={cn(
                        'flex shrink-0 items-center gap-1.5 rounded-2xl border-2 border-b-4 px-3 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-colors',
                        kind === 'pinned'
                            ? 'border-[#1899D6] bg-[#1CB0F6] text-white hover:bg-[#1899D6]'
                            : 'border-[#E5E5E5] bg-white text-[#1899D6] hover:bg-[#DDF4FF] dark:border-slate-600 dark:bg-slate-800'
                    )}
                >
                    {kind === 'pinned' ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                    <span className="hidden sm:inline">{kind === 'pinned' ? 'Unpin' : 'Pin it'}</span>
                </motion.button>
            </div>
        </motion.article>
    );
};

/** The "Reading" area: every pinned book, plus one automatic pick that rotates as you read. */
export const ReadingArea: React.FC<ReadingAreaProps> = ({ reading, lessons, onOpen }) => {
    const togglePin = useReadingPin();
    const { pinned, auto, upNext } = reading;
    const count = pinned.length + (auto ? 1 : 0);

    // The automatic pick changed because the previous one was read → say so and sparkle on the newcomer
    const allCourses = useLmsStore(s => s.courses);
    useEffect(() => {
        const previous = rememberedAutoId;
        const current = auto?.id ?? null;
        rememberedAutoId = current;
        if (!previous || previous === current) return;

        // Only when the old pick went back to the shelf — not when you pinned or deleted it
        const old = allCourses.find(c => c.id === previous);
        if (!old || old.pinned) return;

        // Not cancelled on cleanup: the toast is global, and React's dev-mode double effect would otherwise eat it
        window.setTimeout(() => {
            const card = current ? document.querySelector(`[data-reading-card="${current}"]`) : null;
            rotateFx(card);
            toast(
                auto ? `Nice reading! “${shortTitle(auto.title)}” is up next` : 'Nice reading! That book is back on the shelf',
                { icon: '✨' }
            );
        }, 450);
    }, [auto?.id]); // eslint-disable-line react-hooks/exhaustive-deps

    const lessonsFor = (id: string) => lessons.filter(l => l.courseId === id);

    return (
        <section
            aria-label="Reading"
            className="rounded-3xl border-2 border-b-4 border-[#E5E5E5] bg-white p-4 dark:border-slate-700 dark:bg-slate-900 sm:p-5"
        >
            <header className="mb-4 flex flex-wrap items-center gap-3">
                <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-b-4 text-white"
                    style={{ backgroundColor: DUO.macaw, borderColor: DUO.macawShade }}
                >
                    <BookOpenCheck className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="text-lg font-black leading-tight text-[#4B4B4B] dark:text-slate-100">Reading</h2>
                    <p className="text-xs font-bold text-slate-400">
                        {count === 0
                            ? 'Pin the books you’re reading right now'
                            : `${count} ${count === 1 ? 'book' : 'books'} on your desk${pinned.length ? ` · ${pinned.length} pinned` : ''}`}
                    </p>
                </div>
                {upNext && (
                    <span
                        className="hidden max-w-[16rem] items-center gap-1.5 truncate rounded-full bg-[#F7F7F7] px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:bg-slate-800 sm:flex"
                        title={`Next automatic pick: ${upNext.title}`}
                    >
                        <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#FFC800]" />
                        <span className="truncate">Up next: {upNext.title}</span>
                    </span>
                )}
            </header>

            {count === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[#E5E5E5] px-4 py-8 text-center dark:border-slate-700">
                    <span className="text-3xl">📌</span>
                    <p className="text-sm font-black text-[#4B4B4B] dark:text-slate-200">Nothing on your desk yet</p>
                    <p className="max-w-sm text-xs font-bold text-slate-400">
                        Hover a book on the shelf below and tap its pin to keep it here. Books you haven’t read in a while
                        will also show up on their own.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    <AnimatePresence mode="popLayout">
                        {pinned.map(course => (
                            <ReadingCard
                                key={course.id}
                                course={course}
                                kind="pinned"
                                lessons={lessonsFor(course.id)}
                                onOpen={onOpen}
                                onTogglePin={togglePin}
                            />
                        ))}
                        {auto && (
                            <ReadingCard
                                key={auto.id}
                                course={auto}
                                kind="auto"
                                lessons={lessonsFor(auto.id)}
                                onOpen={onOpen}
                                onTogglePin={togglePin}
                            />
                        )}
                    </AnimatePresence>
                </div>
            )}
        </section>
    );
};
