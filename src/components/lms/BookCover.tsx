import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Course, Lesson } from '@/types/Lms';
import { useLmsReaderStore } from '@/store/lmsReaderStore';
import { stripHtml } from '@/utils/htmlUtils';
import { DUO, duoFor } from '@/utils/duoColors';
import { FolderPath } from '@/components/folders/FolderPath';
import { RIBBON_CLIP, SHELF_PLANK_CLASS } from './bookStyles';
import { Pencil, Trash2, Bookmark, BookOpen, Trophy, Pin, Sparkles } from 'lucide-react';

interface BookCoverProps {
    course: Course;
    lessons: Lesson[];
    /** In the Reading area: pinned by you, or the automatic pick. */
    reading?: 'pinned' | 'auto';
    onOpen: (course: Course) => void;
    onEdit: (course: Course) => void;
    onDelete: (course: Course) => void;
    onTogglePin: (course: Course, origin?: Element | null) => void;
}

export const BookCover: React.FC<BookCoverProps> = ({ course, lessons, reading, onOpen, onEdit, onDelete, onTogglePin }) => {
    const bookmarkId = course.bookmarkLessonId;
    const lastReadId = useLmsReaderStore(s => s.lastRead[course.id]);

    const ordered = useMemo(() => [...lessons].sort((a, b) => a.order - b.order), [lessons]);
    const total = ordered.length;
    const completed = ordered.filter(l => l.status === 'completed').length;
    const finished = total > 0 && completed === total;

    const bookmarkPage = bookmarkId ? ordered.findIndex(l => l.id === bookmarkId) + 1 : 0;
    const lastReadPage = lastReadId ? ordered.findIndex(l => l.id === lastReadId) + 1 : 0;
    // Never-opened books on this device: estimate from lesson progress (first unfinished page)
    const firstUnfinished = ordered.findIndex(l => l.status !== 'completed') + 1;
    const estimatedPage = completed === 0 ? 0 : firstUnfinished || total;
    // The bookmark wins over the page the book was last left on
    const currentPage = bookmarkPage || lastReadPage || estimatedPage;
    const progress = total > 0 ? Math.round((currentPage / total) * 100) : 0;

    const duo = duoFor(course.color);
    // Smaller on a phone, where the cover also has to fit the folder path
    const titleSize = course.title.length > 45 ? 'text-[11px] sm:text-[13px]' : course.title.length > 26 ? 'text-[12px] sm:text-[15px]' : 'text-[14px] sm:text-[17px]';
    const summary = course.description ? stripHtml(course.description) : '';
    const open = () => onOpen(course);

    return (
        <div className="relative px-3 sm:px-5 pt-7 pb-3">
            {/* Shelf board */}
            <div className={SHELF_PLANK_CLASS} />

            <div className="relative mx-auto w-full max-w-[190px]">
                <motion.div
                    role="button"
                    tabIndex={0}
                    aria-label={`Open the book ${course.title}`}
                    title={summary || course.title}
                    onClick={open}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            open();
                        }
                    }}
                    whileHover={{ rotateY: -12, y: -10 }}
                    whileFocus={{ rotateY: -12, y: -10 }}
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                    style={{ transformOrigin: 'left center', transformPerspective: 1000 }}
                    className="group relative aspect-[2/3] w-full cursor-pointer outline-none"
                >
                    {/* Page block peeking out on the right */}
                    <div className="absolute inset-y-[6px] left-4 -right-[8px] rounded-r-2xl border-2 border-[#E5E5E5] bg-white dark:border-slate-600 dark:bg-slate-200" />

                    {/* Cover */}
                    <div
                        className="absolute inset-0 overflow-hidden rounded-l-lg rounded-r-2xl border-b-[10px] group-focus-visible:ring-4 group-focus-visible:ring-[#1CB0F6]/60"
                        style={{ backgroundColor: duo.base, borderColor: duo.shade, color: duo.onBase }}
                    >
                        {/* Spine */}
                        <div
                            className="absolute inset-y-0 left-0 w-4"
                            style={{ backgroundColor: duo.shade, boxShadow: 'inset -2px 0 0 rgba(255,255,255,0.28)' }}
                        />
                        {/* Playful shapes */}
                        <div className="pointer-events-none absolute -right-9 -top-9 h-32 w-32 rounded-full bg-white/15" />
                        <div className="pointer-events-none absolute -bottom-12 left-2 h-28 w-28 rounded-full bg-black/10" />

                        <div className="relative flex h-full flex-col pl-7 pr-4 pt-4 pb-3">
                            {course.category && (
                                <span
                                    className="mx-auto max-w-full shrink-0 truncate rounded-full bg-black/15 px-2.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.18em]"
                                >
                                    {course.category}
                                </span>
                            )}

                            <div className="my-auto flex min-h-0 flex-col items-center gap-1.5 py-1 text-center sm:gap-3 sm:py-2">
                                <span
                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-2xl shadow-md sm:h-[68px] sm:w-[68px] sm:text-4xl"
                                    style={{ boxShadow: '0 4px 0 rgba(0,0,0,0.14)' }}
                                >
                                    {course.emoji || '📚'}
                                </span>
                                <h3
                                    className={`min-h-0 line-clamp-3 sm:line-clamp-4 [overflow-wrap:anywhere] font-black leading-tight ${titleSize}`}
                                    style={{ textShadow: duo.onBase === '#FFFFFF' ? '0 2px 0 rgba(0,0,0,0.15)' : 'none' }}
                                >
                                    {course.title}
                                </h3>
                            </div>

                            {/* Reading progress: page vs. total pages */}
                            <div className="shrink-0 space-y-1 sm:space-y-1.5">
                                <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider opacity-90">
                                    <span>
                                        {total === 0
                                            ? 'Empty book'
                                            : currentPage > 0
                                                ? `Page ${currentPage} of ${total}`
                                                : `${total} ${total === 1 ? 'lesson' : 'lessons'}`}
                                    </span>
                                    {total > 0 && <span>{completed} ✓</span>}
                                </div>
                                <div
                                    className="h-3.5 overflow-hidden rounded-full bg-black/20"
                                    role="progressbar"
                                    aria-label="Reading progress"
                                    aria-valuemin={0}
                                    aria-valuemax={total}
                                    aria-valuenow={currentPage}
                                >
                                    <div
                                        className="h-full rounded-full bg-white transition-[width] duration-700"
                                        style={{ width: `${progress}%`, minWidth: progress > 0 ? 10 : 0 }}
                                    />
                                </div>
                                <FolderPath kind="books" itemId={course.id} compact />
                            </div>
                        </div>
                    </div>

                    {/* Also on your desk, in the Reading area */}
                    {reading && (
                        <div
                            className={`absolute -top-3 left-7 flex items-center gap-1 rounded-full border-b-2 px-2 py-1 text-[9px] font-black uppercase tracking-wider shadow ${reading === 'auto' ? 'border-[#E5B400] bg-[#FFC800] text-[#6B4E00]' : 'border-[#1899D6] bg-[#1CB0F6] text-white'}`}
                            title={reading === 'auto' ? 'In your Reading area: picked automatically' : 'In your Reading area: pinned'}
                        >
                            {reading === 'auto' ? <Sparkles className="h-3 w-3" /> : <BookOpen className="h-3 w-3" />} Reading
                        </div>
                    )}

                    {/* All lessons done */}
                    {finished && (
                        <div
                            className="absolute -left-2.5 -top-3 flex h-9 w-9 items-center justify-center rounded-full border-b-4 text-white shadow"
                            style={{ backgroundColor: DUO.bee, borderColor: DUO.beeShade }}
                            title="Book complete!"
                        >
                            <Trophy className="h-4 w-4" />
                        </div>
                    )}

                    {/* Bookmark ribbon sticking out of the top */}
                    {bookmarkPage > 0 && (
                        <div
                            className="absolute -top-2.5 right-7 flex h-12 w-5 items-start justify-center bg-[#FF4B4B] pt-1.5 text-white shadow-md"
                            style={{ clipPath: RIBBON_CLIP }}
                            title={`Bookmarked at page ${bookmarkPage}`}
                        >
                            <Bookmark className="h-3 w-3 fill-current" />
                        </div>
                    )}

                    {/* Pin to the Reading area */}
                    <motion.button
                        whileTap={{ scale: 0.85, rotate: -14 }}
                        onClick={(e) => { e.stopPropagation(); onTogglePin(course, e.currentTarget); }}
                        className="absolute left-6 top-2 rounded-full border-b-2 border-slate-200 bg-white p-1.5 text-slate-500 opacity-0 transition-[opacity,color] hover:text-[#1CB0F6] group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                        title={course.pinned ? 'Unpin from Reading' : 'Pin to Reading'}
                        aria-label={course.pinned ? `Unpin ${course.title} from Reading` : `Pin ${course.title} to Reading`}
                    >
                        <Pin className={`h-3 w-3 ${course.pinned ? 'fill-current text-[#1CB0F6]' : ''}`} />
                    </motion.button>

                    {/* Edit / delete */}
                    <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                        <button
                            onClick={(e) => { e.stopPropagation(); onEdit(course); }}
                            className="rounded-full border-b-2 border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:text-[#1CB0F6]"
                            title="Edit course"
                            aria-label={`Edit ${course.title}`}
                        >
                            <Pencil className="h-3 w-3" />
                        </button>
                        <button
                            onClick={(e) => { e.stopPropagation(); onDelete(course); }}
                            className="rounded-full border-b-2 border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:text-[#FF4B4B]"
                            title="Delete course"
                            aria-label={`Delete ${course.title}`}
                        >
                            <Trash2 className="h-3 w-3" />
                        </button>
                    </div>
                </motion.div>
            </div>
        </div>
    );
};
