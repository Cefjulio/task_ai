import React, { useState } from 'react';
import { Lesson, LessonStatus } from '@/types/Lms';
import { QuillContent } from '@/components/ui/QuillContent';
import { cn } from '@/components/ui/Button';
import { shadeHex } from '@/utils/colorUtils';
import { DUO, DuoColor } from '@/utils/duoColors';
import { MaterialChip } from './MaterialChip';
import { PAPER_CLASS, RIBBON_CLIP, STATUS_META, STATUS_ORDER } from './bookStyles';
import { ExternalLink, Eye, EyeOff, Pencil, Trash2, ChevronsLeft, ChevronsRight, ArrowRight, CheckCheck, Bookmark } from 'lucide-react';

interface BookPageProps {
    lesson: Lesson;
    page: number;
    total: number;
    duo: DuoColor;
    isBookmarked: boolean;
    onToggleBookmark: () => void;
    onSetStatus: (status: LessonStatus) => void;
    onCompleteAndNext: () => void;
    onTurnNext: () => void;
    onEdit: () => void;
    onDelete: () => void;
    onMove: (direction: 'up' | 'down') => void;
}

const toolButton =
    'p-2 rounded-xl text-slate-400 transition-colors disabled:opacity-25 disabled:hover:bg-transparent disabled:hover:text-slate-400';

const chunkyButton =
    'flex items-center gap-1.5 rounded-2xl border-b-4 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition-all active:translate-y-0.5 active:border-b-2';

/** One lesson, laid out as a flat white card in the Duolingo style. */
export const BookPage: React.FC<BookPageProps> = ({
    lesson, page, total, duo, isBookmarked,
    onToggleBookmark, onSetStatus, onCompleteAndNext, onTurnNext, onEdit, onDelete, onMove,
}) => {
    const [showEmbed, setShowEmbed] = useState(false);
    const meta = STATUS_META[lesson.status];
    const isFirst = page === 1;
    const isLast = page === total;
    const hasNotes = lesson.content.replace(/<[^>]*>/g, '').trim().length > 0;

    // "Complete & turn" uses the book's colour, but never a green: green is reserved for "already completed"
    const pending = duo.name === 'green' ? { base: DUO.macaw, shade: DUO.macawShade } : { base: duo.base, shade: duo.shade };
    const pendingText = duo.name === 'yellow' ? duo.onBase : '#FFFFFF';

    return (
        <div className={cn('relative flex h-full flex-col overflow-hidden rounded-2xl', PAPER_CLASS)}>
            {/* Hanging ribbon */}
            <button
                onClick={onToggleBookmark}
                className={cn(
                    'absolute right-6 top-0 z-20 flex h-14 w-6 items-start justify-center pt-2 shadow-md transition-all',
                    isBookmarked
                        ? 'bg-[#FF4B4B] text-white hover:h-16'
                        : '-translate-y-6 bg-slate-300 text-slate-500 opacity-0 hover:translate-y-0 hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100 dark:bg-slate-700 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-60'
                )}
                style={{ clipPath: RIBBON_CLIP }}
                title={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
                aria-label={isBookmarked ? 'Remove bookmark from this page' : 'Bookmark this page'}
                aria-pressed={isBookmarked}
            >
                <Bookmark className={cn('h-3.5 w-3.5', isBookmarked && 'fill-current')} />
            </button>

            <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto px-6 pb-4 pt-6 sm:px-9">
                <div className="flex items-center gap-3 pr-10">
                    <span
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-b-4 text-lg font-black"
                        style={{ backgroundColor: duo.base, borderColor: duo.shade, color: duo.onBase }}
                        aria-label={`Lesson ${page}`}
                    >
                        {page}
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-extrabold uppercase tracking-[0.22em]" style={{ color: duo.shade }}>
                            Lesson {page} <span className="text-slate-300">/ {total}</span>
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                            <span
                                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                                style={{ backgroundColor: meta.soft, color: meta.ink }}
                            >
                                <meta.Icon className="h-3 w-3" strokeWidth={4} />
                                {meta.label}
                            </span>
                            <MaterialChip type={lesson.materialType} />
                        </div>
                    </div>
                    <button
                        onClick={onEdit}
                        aria-label="Edit page"
                        title="Edit page"
                        className="flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-b-4 border-[#E5E5E5] bg-white px-3 py-2 text-[11px] font-extrabold uppercase tracking-wider text-[#1899D6] transition-all hover:bg-[#DDF4FF] active:translate-y-0.5 active:border-b-2 dark:border-slate-600 dark:bg-slate-800"
                    >
                        <Pencil className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Edit page</span>
                    </button>
                </div>

                <QuillContent
                    html={lesson.title}
                    className="!p-0 !text-2xl !font-black !leading-snug !text-[#4B4B4B] dark:!text-white sm:!text-3xl [&_p]:m-0 [&_*]:!font-black [&_*]:![font-size:inherit]"
                />

                <div className="border-t-2 border-dashed border-[#E5E5E5] dark:border-slate-700" aria-hidden />

                {hasNotes ? (
                    <QuillContent
                        html={lesson.content}
                        className="!p-0 !text-[15px] !font-semibold !leading-relaxed !text-slate-600 dark:!text-slate-300"
                    />
                ) : (
                    <p className="text-sm font-bold text-slate-400">
                        Nothing on this page yet — tap “Edit page” to write or paste its content.
                    </p>
                )}

                {lesson.resourceUrl && (
                    <div className="space-y-3 rounded-2xl border-2 border-[#E5E5E5] bg-[#F7F7F7] p-4 dark:border-slate-700 dark:bg-slate-800/40">
                        <div className="flex flex-wrap items-center gap-2">
                            <a
                                href={lesson.resourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={cn(chunkyButton, 'text-white')}
                                style={{ backgroundColor: DUO.macaw, borderColor: DUO.macawShade }}
                            >
                                <ExternalLink className="h-3.5 w-3.5" />
                                Open in Notebook LM
                            </a>
                            <button
                                onClick={() => setShowEmbed(v => !v)}
                                className={cn(chunkyButton, 'border-2 border-b-4 border-[#E5E5E5] bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800')}
                            >
                                {showEmbed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                {showEmbed ? 'Hide preview' : 'Try inline preview'}
                            </button>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                            NotebookLM often blocks embedding, so the button above is the reliable way in — the inline preview is a bonus that may show blank.
                        </p>
                        {showEmbed && (
                            <iframe
                                src={lesson.resourceUrl}
                                className="h-72 w-full rounded-xl border-2 border-[#E5E5E5] bg-white dark:border-slate-700"
                                title={`Resource for lesson ${page}`}
                            />
                        )}
                    </div>
                )}

                <div>
                    <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">Progress</p>
                    <div className="flex gap-2">
                        {STATUS_ORDER.map(status => {
                            const option = STATUS_META[status];
                            const selected = lesson.status === status;
                            return (
                                <button
                                    key={status}
                                    onClick={() => onSetStatus(status)}
                                    aria-pressed={selected}
                                    className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border-2 border-b-4 py-2.5 text-[11px] font-extrabold uppercase tracking-wider transition-all active:translate-y-0.5 active:border-b-2"
                                    style={selected
                                        ? { backgroundColor: option.color, borderColor: option.shade, color: option.onColor }
                                        : { backgroundColor: 'transparent', borderColor: DUO.swan, color: option.ink }}
                                >
                                    <option.Icon className="h-3.5 w-3.5" strokeWidth={4} />
                                    <span className="hidden sm:inline">{option.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Page footer: tools · printed page number · primary action */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-t-2 border-[#E5E5E5] px-3 py-2.5 dark:border-slate-700 sm:px-5">
                <div className="flex items-center">
                    <button
                        onClick={() => onMove('up')}
                        disabled={isFirst}
                        className={cn(toolButton, 'hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800')}
                        title="Move this page earlier"
                        aria-label="Move this page earlier"
                    >
                        <ChevronsLeft className="h-4 w-4" />
                    </button>
                    <button
                        onClick={() => onMove('down')}
                        disabled={isLast}
                        className={cn(toolButton, 'hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800')}
                        title="Move this page later"
                        aria-label="Move this page later"
                    >
                        <ChevronsRight className="h-4 w-4" />
                    </button>
                    <button
                        onClick={onEdit}
                        className={cn(toolButton, 'hover:bg-primary/10 hover:text-primary')}
                        title="Edit lesson"
                        aria-label="Edit lesson"
                    >
                        <Pencil className="h-4 w-4" />
                    </button>
                    <button
                        onClick={onDelete}
                        className={cn(toolButton, 'hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20')}
                        title="Delete lesson"
                        aria-label="Delete lesson"
                    >
                        <Trash2 className="h-4 w-4" />
                    </button>
                </div>

                <span className="hidden text-sm font-black text-slate-300 sm:block" aria-hidden>{page}</span>

                {lesson.status !== 'completed' ? (
                    <button
                        onClick={onCompleteAndNext}
                        className={chunkyButton}
                        style={{ backgroundColor: pending.base, borderColor: pending.shade, color: pendingText }}
                    >
                        <CheckCheck className="h-4 w-4" />
                        {isLast ? 'Mark complete' : 'Complete & turn'}
                    </button>
                ) : !isLast ? (
                    // Green = this page is already done; the book's colour = still to complete
                    <button
                        onClick={onTurnNext}
                        className={cn(chunkyButton, 'text-white')}
                        style={{ backgroundColor: DUO.feather, borderColor: DUO.featherShade }}
                    >
                        Turn the page
                        <ArrowRight className="h-4 w-4" />
                    </button>
                ) : (
                    <span className="px-3 text-sm font-black" style={{ color: shadeHex(DUO.feather, -10) }}>The End 🎉</span>
                )}
            </div>
        </div>
    );
};
