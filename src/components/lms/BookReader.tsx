import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, animate, motion, PanInfo, useMotionValue, useMotionValueEvent } from 'framer-motion';
import toast from 'react-hot-toast';
import { Course, Lesson, LessonStatus } from '@/types/Lms';
import { useLmsStore } from '@/store/lmsStore';
import { useLmsReaderStore } from '@/store/lmsReaderStore';
import { useSettingsStore } from '@/store/settingsStore';
import { cn } from '@/components/ui/Button';
import { DuoColor, duoFor } from '@/utils/duoColors';
import { celebrate } from '@/utils/celebrate';
import { stripHtml } from '@/utils/htmlUtils';
import { playLevelUp, playPageTurn, resumeAudio, triggerConfetti } from '@/utils/soundEffects';
import { BookPage } from './BookPage';
import { useReadingPin } from './useReadingPin';
import { BookContents } from './BookContents';
import { BookMap } from './BookMap';
import { LessonFormModal } from './LessonFormModal';
import { PAGE_HEIGHT_CLASS } from './bookStyles';
import { FolderPath } from '@/components/folders/FolderPath';
import {
    ArrowLeft, ChevronLeft, ChevronRight, Pencil, Trash2, Plus, LayoutGrid,
    Bookmark, BookmarkCheck, Volume2, VolumeX, Sparkles, Pin, PinOff,
} from 'lucide-react';

interface BookReaderProps {
    course: Course;
    lessons: Lesson[];
    onBack: () => void;
    onEditCourse: (course: Course) => void;
    onDeleteCourse: (course: Course) => void;
    focusLessonId?: string | null;
}

type View = 'map' | 'page';

interface Turn {
    fromId: string;
    toId: string;
    dir: 1 | -1; // 1 = forward (current page lifts away), -1 = back (previous page falls on top)
}

const TURN_MS = 750;
const TURN_EASE: [number, number, number, number] = [0.45, 0.05, 0.25, 1];
const FLIP_ANGLE = -100; // a little past edge-on so the page fully disappears into the spine
const INTRO_FLIP_MS = 1100;

/** Shadow that sweeps across a page while another one lifts over it (or lands on it). */
const Shade: React.FC<{ gradient: string; from: number; to: number }> = ({ gradient, from, to }) => (
    <motion.div
        className="pointer-events-none absolute inset-0 z-30 rounded-2xl"
        style={{ background: gradient }}
        initial={{ opacity: from }}
        animate={{ opacity: to }}
        transition={{ duration: TURN_MS / 1000, ease: TURN_EASE }}
    />
);

/** The front cover, as it appears on the shelf — used for the opening animation. */
const CoverArt: React.FC<{ course: Course; duo: DuoColor }> = ({ course, duo }) => (
    <div
        className="absolute inset-0 overflow-hidden rounded-2xl border-b-[10px]"
        style={{ backgroundColor: duo.base, borderColor: duo.shade, color: duo.onBase }}
    >
        <div className="absolute inset-y-0 left-0 w-6" style={{ backgroundColor: duo.shade, boxShadow: 'inset -2px 0 0 rgba(255,255,255,0.28)' }} />
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/15" />
        <div className="pointer-events-none absolute -bottom-20 left-8 h-48 w-48 rounded-full bg-black/10" />
        <div className="relative flex h-full flex-col items-center justify-center gap-5 px-10 text-center">
            {course.category && (
                <span className="rounded-full bg-black/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.2em]">{course.category}</span>
            )}
            <span className="flex h-24 w-24 items-center justify-center rounded-full bg-white text-6xl" style={{ boxShadow: '0 5px 0 rgba(0,0,0,0.14)' }}>
                {course.emoji || '📚'}
            </span>
            <h2 className="line-clamp-4 text-3xl font-black leading-tight">{course.title}</h2>
        </div>
    </div>
);

/** Inside of the cover: a soft dotted endpaper in the book's colour. */
const EndPaper: React.FC<{ duo: DuoColor }> = ({ duo }) => (
    <div
        className="absolute inset-0 rounded-2xl"
        style={{
            backgroundColor: duo.soft,
            backgroundImage: `radial-gradient(circle, ${duo.base}55 2px, transparent 2px)`,
            backgroundSize: '22px 22px',
        }}
    />
);

/**
 * The cover swinging open around the spine, then fading away.
 * The two faces are swapped by angle (rather than via backface-visibility, which some browsers
 * get wrong for nested transforms): the front shows until edge-on, the endpaper after that.
 */
const CoverLeaf: React.FC<{ course: Course; duo: DuoColor; onSkip: () => void }> = ({ course, duo, onSkip }) => {
    const angle = useMotionValue(0);
    const [pastSpine, setPastSpine] = useState(false);

    useMotionValueEvent(angle, 'change', (value) => setPastSpine(value < -90));

    useEffect(() => {
        const controls = animate(angle, -180, {
            duration: INTRO_FLIP_MS / 1000,
            delay: 0.15,
            ease: [0.5, 0, 0.2, 1],
        });
        return () => controls.stop();
    }, [angle]);

    return (
        <motion.div
            className="absolute inset-0 z-40 cursor-pointer"
            style={{ rotateY: angle, transformOrigin: 'left center', transformPerspective: 2200 }}
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.3, delay: 0.15 + INTRO_FLIP_MS / 1000 }}
            onClick={onSkip}
            aria-hidden
        >
            <div className={cn('absolute inset-0', pastSpine && 'invisible')}>
                <CoverArt course={course} duo={duo} />
            </div>
            {/* Mirrored once more so it reads correctly after the leaf has turned over */}
            <div className={cn('absolute inset-0', !pastSpine && 'invisible')} style={{ transform: 'scaleX(-1)' }}>
                <EndPaper duo={duo} />
            </div>
        </motion.div>
    );
};

interface ProgressProps {
    label: React.ReactNode;
    right: string;
    current: number;
    total: number;
    /** 0–1 fill. */
    ratio: number;
    bookmarkRatio?: number | null;
    ariaLabel: string;
    /** Click the bar to jump (0–1 across its width). */
    onSeek?: (ratio: number) => void;
}

/** Chunky progress bar for the top of the book: "Page 3 of 20" or "5 of 20 done", with a flag at the bookmark. */
const BookProgress: React.FC<ProgressProps> = ({ label, right, current, total, ratio, bookmarkRatio, ariaLabel, onSeek }) => (
    <div>
        <div className="mb-1 flex items-end justify-between gap-3 text-[11px] font-extrabold uppercase tracking-widest">
            <span aria-live="polite">{label}</span>
            <span className="opacity-80">{right}</span>
        </div>
        <div
            className={cn('relative py-2', onSeek && total > 0 && 'cursor-pointer')}
            onClick={(e) => {
                if (!onSeek || total === 0) return;
                const rect = e.currentTarget.getBoundingClientRect();
                onSeek((e.clientX - rect.left) / rect.width);
            }}
            title={onSeek && total > 0 ? 'Click to jump to a page' : undefined}
        >
            <div
                className="relative h-4 rounded-full bg-black/20"
                role="progressbar"
                aria-label={ariaLabel}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={current}
            >
                <div
                    className="absolute inset-y-0 left-0 rounded-full bg-white transition-[width] duration-700"
                    style={{ width: `${Math.max(0, Math.min(1, ratio)) * 100}%`, minWidth: ratio > 0 ? 16 : 0 }}
                >
                    <span className="absolute left-2 right-2 top-[3px] h-[3px] rounded-full bg-black/10" />
                </div>
                {bookmarkRatio != null && total > 0 && (
                    <Bookmark
                        className="absolute -top-3 h-4 w-4 -translate-x-1/2 fill-[#FF4B4B] text-[#EA2B2B] drop-shadow"
                        style={{ left: `${bookmarkRatio * 100}%` }}
                        aria-label="Bookmark"
                    />
                )}
            </div>
        </div>
    </div>
);

export const BookReader: React.FC<BookReaderProps> = ({
    course, lessons, onBack, onEditCourse, onDeleteCourse, focusLessonId,
}) => {
    const { deleteLesson, reorderLesson, setLessonStatus, setAllLessonsStatus, setBookmark } = useLmsStore();
    const { soundEnabled, toggleSound } = useSettingsStore();
    const togglePin = useReadingPin();
    const bookmarkId = course.bookmarkLessonId ?? undefined;
    const lastReadId = useLmsReaderStore(s => s.lastRead[course.id]);
    const setLastRead = useLmsReaderStore(s => s.setLastRead);
    const pageEffects = useLmsReaderStore(s => s.pageEffects);
    const togglePageEffects = useLmsReaderStore(s => s.togglePageEffects);

    // Deliberately a reader setting rather than the OS "reduce motion" flag: the turning pages are the
    // point of this view, and the rest of the app doesn't follow that flag either.
    const reduceMotion = !pageEffects;
    const duo = duoFor(course.color);

    const sorted = useMemo(() => [...lessons].sort((a, b) => a.order - b.order), [lessons]);
    const total = sorted.length;
    const completed = sorted.filter(l => l.status === 'completed').length;

    // Where to open on a page: a lesson asked for explicitly → the bookmark → where it was left → page 1
    const resolveStart = (): string | null => {
        const exists = (id?: string | null) => !!id && sorted.some(l => l.id === id);
        if (exists(focusLessonId)) return focusLessonId as string;
        if (exists(bookmarkId)) return bookmarkId as string;
        if (exists(lastReadId)) return lastReadId;
        return sorted[0]?.id ?? null;
    };

    const [activeId, setActiveId] = useState<string | null>(resolveStart);
    // A book opens on its map — unless something asked for one particular lesson
    const [view, setView] = useState<View>(() => (focusLessonId ? 'page' : 'map'));
    const [turn, setTurn] = useState<Turn | null>(null);
    const [intro, setIntro] = useState(() => !reduceMotion);
    const [isLessonModalOpen, setLessonModalOpen] = useState(false);
    const [lessonToEdit, setLessonToEdit] = useState<Lesson | null>(null);

    const rootRef = useRef<HTMLDivElement>(null);
    const turnRef = useRef<Turn | null>(null);
    const turnTimer = useRef<number | undefined>(undefined);
    const lastIndexRef = useRef(0);
    const addingRef = useRef<{ existing: Set<string> } | null>(null);
    const [insertAfterId, setInsertAfterId] = useState<string | null>(null);

    const foundIndex = activeId ? sorted.findIndex(l => l.id === activeId) : -1;
    const index = total === 0 ? -1 : foundIndex >= 0 ? foundIndex : Math.min(lastIndexRef.current, total - 1);
    const activeLesson = index >= 0 ? sorted[index] : null;
    const bookmarkIndex = bookmarkId ? sorted.findIndex(l => l.id === bookmarkId) : -1;
    const lessonById = useMemo(() => new Map(sorted.map(l => [l.id, l])), [sorted]);

    // Where "Continue" leads from the map: the bookmark, else where it was left, else the first unfinished lesson
    const continueFromBookmark = bookmarkIndex >= 0;
    const continueId = useMemo(() => {
        const has = (id?: string | null) => !!id && lessonById.has(id);
        if (has(bookmarkId)) return bookmarkId as string;
        if (has(lastReadId)) return lastReadId;
        return (sorted.find(l => l.status !== 'completed') ?? sorted[0])?.id ?? null;
    }, [bookmarkId, lastReadId, lessonById, sorted]);

    // Keep following the same lesson if the list changes underneath us (reorder, delete, late data load)
    useEffect(() => {
        if (foundIndex >= 0) {
            lastIndexRef.current = foundIndex;
        } else if (total > 0) {
            setActiveId(sorted[Math.min(lastIndexRef.current, total - 1)].id);
        }
    }, [foundIndex, total, sorted]);

    // A page needs a lesson: if the last one was deleted, fall back to the (empty) map
    useEffect(() => {
        if (total === 0 && view === 'page') setView('map');
    }, [total, view]);

    // Remember where the book was left open — only once you're actually reading a page
    useEffect(() => {
        if (view === 'page' && activeLesson) setLastRead(course.id, activeLesson.id);
    }, [view, activeLesson?.id, course.id, setLastRead]);

    // Cover-opening intro: clear the cover away once it has swung open
    useEffect(() => {
        if (!intro) return undefined;
        const clear = window.setTimeout(() => setIntro(false), INTRO_FLIP_MS + 600);
        return () => window.clearTimeout(clear);
    }, [intro]);

    useEffect(() => () => window.clearTimeout(turnTimer.current), []);

    // The shelf may have been scrolled — bring the freshly opened book into view
    useEffect(() => {
        rootRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // After adding a page from the book, turn to it (wherever it was inserted)
    useEffect(() => {
        const adding = addingRef.current;
        const added = adding && sorted.find(l => !adding.existing.has(l.id));
        if (added) {
            addingRef.current = null;
            if (view === 'page') turnTo(added.id);
        }
    }, [total]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (!isLessonModalOpen) addingRef.current = null;
    }, [isLessonModalOpen]);

    // ── Navigation: map ⇄ page, and turning pages ──────────────────────────────
    const openPage = (lessonId: string) => {
        if (!lessonById.has(lessonId)) return;
        if (soundEnabled) {
            resumeAudio();
            playPageTurn();
        }
        setActiveId(lessonId);
        setView('page');
    };

    const goMap = () => setView('map');

    const finishTurn = () => {
        window.clearTimeout(turnTimer.current);
        const current = turnRef.current;
        if (!current) return;
        turnRef.current = null;
        setActiveId(current.toId);
        setTurn(null);
    };

    const turnTo = (toId: string) => {
        if (turnRef.current || !activeLesson || toId === activeLesson.id) return;
        const toIndex = sorted.findIndex(l => l.id === toId);
        if (toIndex < 0) return;

        if (soundEnabled) {
            resumeAudio();
            playPageTurn();
        }
        if (reduceMotion) {
            setActiveId(toId);
            return;
        }

        const next: Turn = { fromId: activeLesson.id, toId, dir: toIndex > index ? 1 : -1 };
        turnRef.current = next;
        setTurn(next);
        // Safety net: never leave the book stuck mid-turn if the animation callback is missed
        window.clearTimeout(turnTimer.current);
        turnTimer.current = window.setTimeout(finishTurn, TURN_MS + 200);
    };

    const goNext = () => {
        if (index >= 0 && index < total - 1) turnTo(sorted[index + 1].id);
    };
    const goPrev = () => {
        if (index > 0) turnTo(sorted[index - 1].id);
    };

    // ── Lesson actions ──────────────────────────────────────────────────────────
    const toggleBookmark = (lesson: Lesson) => {
        if (bookmarkId === lesson.id) {
            setBookmark(course.id, null);
            toast('Bookmark removed', { icon: '🔖' });
        } else {
            setBookmark(course.id, lesson.id);
            toast.success(`Bookmarked page ${sorted.findIndex(l => l.id === lesson.id) + 1}`);
        }
    };

    const celebrateFinish = () => {
        triggerConfetti();
        if (soundEnabled) {
            resumeAudio();
            playLevelUp();
        }
        toast.success('You finished the book! 🎉');
    };

    /** Returns true when this change finished the whole book. */
    const changeStatus = (lesson: Lesson, status: LessonStatus): boolean => {
        const finishesBook =
            status === 'completed' &&
            lesson.status !== 'completed' &&
            sorted.every(l => l.id === lesson.id || l.status === 'completed');

        setLessonStatus(lesson.id, status);
        if (finishesBook) celebrateFinish();
        // Finishing any other lesson still gets the little burst + streak, shared with the task lists
        else if (status === 'completed' && lesson.status !== 'completed') celebrate('task');
        return finishesBook;
    };

    /** The ✓ / ✗ box: complete ↔ not done. */
    const toggleComplete = (lesson: Lesson) =>
        changeStatus(lesson, lesson.status === 'completed' ? 'not_started' : 'completed');

    /** "Mark all": the whole book at once (asks first — it touches every lesson). */
    const setAllStatus = (status: LessonStatus) => {
        if (total === 0) return;
        const message = status === 'completed'
            ? `Mark all ${total} lessons as done?`
            : `Mark all ${total} lessons as not done? This resets your progress in this book.`;
        if (!window.confirm(message)) return;

        const finishesBook = status === 'completed' && completed < total;
        setAllLessonsStatus(course.id, status);
        if (finishesBook) celebrateFinish();
        else toast.success(status === 'completed' ? 'All lessons marked done' : 'All lessons marked not done');
    };

    const completeAndTurn = (lesson: Lesson) => {
        const finishedBook = changeStatus(lesson, 'completed');
        if (!finishedBook) goNext();
    };

    const startAdding = (afterId: string | null) => {
        addingRef.current = { existing: new Set(sorted.map(l => l.id)) };
        setInsertAfterId(afterId);
        setLessonToEdit(null);
        setLessonModalOpen(true);
    };
    const handleAddLesson = () => startAdding(null);

    const handleEditLesson = (lesson: Lesson) => {
        setLessonToEdit(lesson);
        setLessonModalOpen(true);
    };

    const handleDeleteLesson = (lesson: Lesson) => {
        const plainTitle = stripHtml(lesson.title) || 'this page';
        if (!window.confirm(`Delete "${plainTitle}"? This cannot be undone.`)) return;

        // Only move the reader if the page being read is the one going away
        if (lesson.id === activeLesson?.id) {
            const at = sorted.findIndex(l => l.id === lesson.id);
            const neighbour = sorted[at + 1] ?? sorted[at - 1];
            setActiveId(neighbour?.id ?? null);
        }
        deleteLesson(lesson.id); // also clears the bookmark if it was on this page
    };

    /** Create / edit / move / delete, offered on every page row. */
    const pageActions = {
        edit: handleEditLesson,
        addBelow: (lesson: Lesson) => startAdding(lesson.id),
        move: (lesson: Lesson, direction: 'up' | 'down') => reorderLesson(lesson.id, direction),
        remove: handleDeleteLesson,
    };

    // ── Input: keyboard + swipe ─────────────────────────────────────────────────
    const keysRef = useRef({ goNext, goPrev, toggle: () => {}, goMap: () => {}, reading: false, blocked: false });
    keysRef.current = {
        goNext,
        goPrev,
        toggle: () => activeLesson && toggleBookmark(activeLesson),
        goMap,
        reading: view === 'page',
        blocked: isLessonModalOpen,
    };

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            const keys = keysRef.current;
            if (keys.blocked || !keys.reading || e.metaKey || e.ctrlKey || e.altKey) return;

            const target = e.target as HTMLElement | null;
            if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) return;

            if (e.key === 'ArrowRight') keys.goNext();
            else if (e.key === 'ArrowLeft') keys.goPrev();
            else if (e.key === 'Escape' || e.key.toLowerCase() === 'm') keys.goMap();
            else if (e.key.toLowerCase() === 'b') keys.toggle();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const handlePanEnd = (event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
        // Mouse drags are for selecting text — only fingers and pens turn pages
        if ((event as PointerEvent).pointerType === 'mouse') return;
        const { x, y } = info.offset;
        if (Math.abs(x) < 70 || Math.abs(x) < Math.abs(y) * 1.5) return;
        if (x < 0) goNext();
        else goPrev();
    };

    // ── Rendering ───────────────────────────────────────────────────────────────
    const renderPage = (lesson: Lesson) => (
        <BookPage
            lesson={lesson}
            page={sorted.findIndex(l => l.id === lesson.id) + 1}
            total={total}
            duo={duo}
            isBookmarked={bookmarkId === lesson.id}
            onToggleBookmark={() => toggleBookmark(lesson)}
            onSetStatus={(status) => changeStatus(lesson, status)}
            onCompleteAndNext={() => completeAndTurn(lesson)}
            onTurnNext={goNext}
            onEdit={() => handleEditLesson(lesson)}
            onDelete={() => handleDeleteLesson(lesson)}
            onMove={(direction) => reorderLesson(lesson.id, direction)}
        />
    );

    const renderStage = () => {
        if (!activeLesson) return null;

        const fromLesson = turn ? lessonById.get(turn.fromId) : undefined;
        const toLesson = turn ? lessonById.get(turn.toId) : undefined;

        if (turn && fromLesson && toLesson) {
            const underlay = turn.dir === 1 ? toLesson : fromLesson;
            const leaf = turn.dir === 1 ? fromLesson : toLesson;
            return (
                <>
                    {/* The page being uncovered (or about to be covered) */}
                    <div className="absolute inset-0">
                        {renderPage(underlay)}
                        <Shade
                            gradient="linear-gradient(90deg, rgba(0,0,0,0.30), rgba(0,0,0,0))"
                            from={turn.dir === 1 ? 1 : 0}
                            to={turn.dir === 1 ? 0 : 1}
                        />
                    </div>
                    {/* The page that's turning */}
                    <motion.div
                        key={`${turn.fromId}->${turn.toId}`}
                        className="absolute inset-0 z-20"
                        style={{ transformOrigin: 'left center', transformPerspective: 2200, backfaceVisibility: 'hidden' }}
                        initial={{ rotateY: turn.dir === 1 ? 0 : FLIP_ANGLE }}
                        animate={{ rotateY: turn.dir === 1 ? FLIP_ANGLE : 0 }}
                        transition={{ duration: TURN_MS / 1000, ease: TURN_EASE }}
                        onAnimationComplete={finishTurn}
                    >
                        {renderPage(leaf)}
                        <Shade
                            gradient="linear-gradient(90deg, rgba(0,0,0,0.03), rgba(0,0,0,0.38))"
                            from={turn.dir === 1 ? 0 : 1}
                            to={turn.dir === 1 ? 1 : 0}
                        />
                    </motion.div>
                </>
            );
        }

        return <div className="absolute inset-0" key={activeLesson.id}>{renderPage(activeLesson)}</div>;
    };

    const atFirst = index <= 0;
    const atLast = index < 0 || index >= total - 1;
    const bookmarkElsewhere = bookmarkIndex >= 0 && bookmarkIndex !== index;
    const activeIsBookmarked = !!activeLesson && bookmarkId === activeLesson.id;

    const frameInk = { color: duo.onBase };
    const navButton =
        'flex items-center gap-1.5 rounded-2xl border-2 border-b-4 border-[#E5E5E5] bg-white px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-all hover:bg-slate-50 active:translate-y-0.5 active:border-b-2 disabled:pointer-events-none disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:hover:bg-slate-700';
    const pillButton =
        'flex items-center gap-1.5 rounded-xl bg-black/15 px-3 py-2 text-[11px] font-extrabold uppercase tracking-wider transition-colors hover:bg-black/25';
    const headerButton =
        'rounded-xl p-2 text-slate-400 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800';

    return (
        <div ref={rootRef} className="scroll-mt-24 space-y-4">
            <div className="flex items-center justify-between gap-3">
                <button
                    onClick={onBack}
                    className="flex items-center gap-2 text-sm font-bold text-slate-500 transition-colors hover:text-slate-800 dark:hover:text-slate-200"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to shelf
                </button>
                <div className="flex items-center gap-1">
                    <button
                        onClick={(e) => togglePin(course, e.currentTarget)}
                        className={cn(headerButton, course.pinned && '!text-[#1CB0F6]')}
                        title={course.pinned ? 'Pinned to Reading — click to unpin' : 'Pin to Reading'}
                        aria-label={course.pinned ? 'Unpin from Reading' : 'Pin to Reading'}
                        aria-pressed={!!course.pinned}
                    >
                        {course.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
                    </button>
                    <button
                        onClick={togglePageEffects}
                        className={headerButton}
                        title={pageEffects ? 'Page effects on — click to turn off' : 'Page effects off — click to turn on'}
                        aria-label={pageEffects ? 'Turn off page effects' : 'Turn on page effects'}
                        aria-pressed={pageEffects}
                    >
                        <Sparkles className={cn('h-4 w-4', pageEffects && 'text-[#FFC800]')} />
                    </button>
                    <button
                        onClick={toggleSound}
                        className={headerButton}
                        title={soundEnabled ? 'Mute page-turn sounds' : 'Unmute page-turn sounds'}
                        aria-label={soundEnabled ? 'Mute sounds' : 'Unmute sounds'}
                    >
                        {soundEnabled ? <Volume2 className="h-4 w-4 text-[#58CC02]" /> : <VolumeX className="h-4 w-4" />}
                    </button>
                    <button onClick={() => onEditCourse(course)} className={cn(headerButton, 'hover:!text-[#1CB0F6]')} title="Edit course" aria-label="Edit course">
                        <Pencil className="h-4 w-4" />
                    </button>
                    <button onClick={() => onDeleteCourse(course)} className={cn(headerButton, 'hover:!text-[#FF4B4B]')} title="Delete course" aria-label="Delete course">
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>
            </div>

            {/* The book: flat colour with a chunky bottom edge */}
            <div
                className="relative overflow-hidden rounded-[32px] p-3 sm:p-5"
                style={{ backgroundColor: duo.base, borderBottom: `10px solid ${duo.shade}`, ...frameInk }}
            >
                <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-white/10" />
                <div className="pointer-events-none absolute -bottom-28 -left-16 h-64 w-64 rounded-full bg-black/5" />

                <div className="relative">
                    <div className="mb-3 flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                            <span
                                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-2xl"
                                style={{ boxShadow: '0 4px 0 rgba(0,0,0,0.14)' }}
                            >
                                {course.emoji || '📚'}
                            </span>
                            <div className="min-w-0">
                                <h2 className="truncate text-xl font-black leading-tight">{course.title}</h2>
                                {course.category && (
                                    <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] opacity-70">{course.category}</p>
                                )}
                                {/* Stays in view on every page of the book */}
                                <FolderPath kind="books" itemId={course.id} className="mt-0.5" />
                            </div>
                        </div>
                        <button onClick={handleAddLesson} className={cn(pillButton, 'shrink-0')}>
                            <Plus className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Add page</span>
                        </button>
                    </div>

                    {view === 'page' ? (
                        <BookProgress
                            label={total > 0 ? <>Page <span className="text-lg tracking-normal">{index + 1}</span> of {total}</> : 'No lessons yet'}
                            right={`${completed} done · ${total > 0 ? Math.round((completed / total) * 100) : 0}%`}
                            current={index + 1}
                            total={total}
                            ratio={total > 0 ? (index + 1) / total : 0}
                            bookmarkRatio={bookmarkIndex >= 0 && total > 0 ? (bookmarkIndex + 1) / total : null}
                            ariaLabel="Page progress"
                            onSeek={(ratio) => {
                                if (total > 0) turnTo(sorted[Math.min(total - 1, Math.max(0, Math.floor(ratio * total)))].id);
                            }}
                        />
                    ) : (
                        <BookProgress
                            label={total > 0 ? <><span className="text-lg tracking-normal">{completed}</span> of {total} lessons done</> : 'No lessons yet'}
                            right={`${total > 0 ? Math.round((completed / total) * 100) : 0}%`}
                            current={completed}
                            total={total}
                            ratio={total > 0 ? completed / total : 0}
                            bookmarkRatio={bookmarkIndex >= 0 && total > 0 ? (bookmarkIndex + 1) / total : null}
                            ariaLabel="Lessons completed"
                        />
                    )}

                    <div className="relative mt-2">
                        <AnimatePresence mode="wait" initial={false}>
                            {view === 'map' ? (
                                <motion.div
                                    key="map"
                                    initial={{ opacity: 0, y: 14 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    transition={{ duration: 0.22 }}
                                    style={{ color: 'initial' }}
                                >
                                    <BookMap
                                        course={course}
                                        lessons={sorted}
                                        duo={duo}
                                        bookmarkId={bookmarkId}
                                        continueId={continueId}
                                        continueFromBookmark={continueFromBookmark}
                                        onOpen={openPage}
                                        onToggleComplete={toggleComplete}
                                        onSetAllStatus={setAllStatus}
                                        onAddLesson={handleAddLesson}
                                        actions={pageActions}
                                    />
                                </motion.div>
                            ) : (
                                <motion.div
                                    key="page"
                                    initial={{ opacity: 0, y: 14 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -10 }}
                                    transition={{ duration: 0.22 }}
                                >
                                    {/* The open book: the contents on the left (wide screens), the current page on the right */}
                                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                                        <div className={cn('relative hidden lg:block', PAGE_HEIGHT_CLASS)} style={{ color: 'initial' }}>
                                            <BookContents
                                                course={course}
                                                lessons={sorted}
                                                activeId={activeLesson?.id ?? null}
                                                bookmarkId={bookmarkId}
                                                duo={duo}
                                                onSelect={(id) => turnTo(id)}
                                                onToggleComplete={toggleComplete}
                                                onSetAllStatus={setAllStatus}
                                                actions={pageActions}
                                            />
                                        </div>

                                        <div className={cn('relative', PAGE_HEIGHT_CLASS)} style={{ color: 'initial' }}>
                                            <motion.div
                                                className={cn('absolute inset-0', turn && 'pointer-events-none')}
                                                style={{ touchAction: 'pan-y' }}
                                                onPanEnd={handlePanEnd}
                                            >
                                                {renderStage()}
                                            </motion.div>
                                        </div>
                                    </div>

                                    {/* Page controls */}
                                    <div className="mt-5 flex items-center justify-between gap-2">
                                        <button onClick={goPrev} disabled={atFirst || !!turn} className={navButton} style={{ color: duo.shade }} aria-label="Previous page">
                                            <ChevronLeft className="h-4 w-4" />
                                            <span className="hidden sm:inline">Previous</span>
                                        </button>

                                        <div className="flex flex-wrap items-center justify-center gap-2">
                                            <button onClick={goMap} className={pillButton} title="Back to the course map (M or Esc)">
                                                <LayoutGrid className="h-3.5 w-3.5" />
                                                Map
                                            </button>
                                            {activeLesson && (
                                                <button
                                                    onClick={() => toggleBookmark(activeLesson)}
                                                    className={cn(pillButton, activeIsBookmarked && '!bg-[#FF4B4B] !text-white hover:!bg-[#EA2B2B]')}
                                                    aria-pressed={activeIsBookmarked}
                                                    title="Shortcut: B"
                                                >
                                                    {activeIsBookmarked ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                                                    {activeIsBookmarked ? 'Bookmarked' : 'Bookmark'}
                                                </button>
                                            )}
                                            {bookmarkElsewhere && (
                                                <button onClick={() => turnTo(sorted[bookmarkIndex].id)} className={pillButton}>
                                                    <Bookmark className="h-3.5 w-3.5 fill-[#FF4B4B] text-[#FF4B4B]" />
                                                    Go to page {bookmarkIndex + 1}
                                                </button>
                                            )}
                                        </div>

                                        <button onClick={goNext} disabled={atLast || !!turn} className={navButton} style={{ color: duo.shade }} aria-label="Next page">
                                            <span className="hidden sm:inline">Next</span>
                                            <ChevronRight className="h-4 w-4" />
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {intro && <CoverLeaf course={course} duo={duo} onSkip={() => setIntro(false)} />}
                    </div>
                </div>
            </div>

            <AnimatePresence>
                {isLessonModalOpen && (
                    <LessonFormModal
                        isOpen={isLessonModalOpen}
                        onClose={() => setLessonModalOpen(false)}
                        courseId={course.id}
                        lessonToEdit={lessonToEdit}
                        insertAfterId={insertAfterId}
                    />
                )}
            </AnimatePresence>
        </div>
    );
};
