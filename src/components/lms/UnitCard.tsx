import React from 'react';
import { ArrowDown, ArrowUp, Bookmark, MoreVertical, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { Lesson } from '@/types/Lms';
import { stripHtml } from '@/utils/htmlUtils';
import { DuoColor, DUO } from '@/utils/duoColors';
import { cn } from '@/components/ui/Button';
import { STATUS_META } from './bookStyles';
import { Unit } from './units';
import { PageActions } from './pageActions';
import { MaterialChip } from './MaterialChip';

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
    actions: PageActions;
    /** The row whose action strip is open (held by the parent so it survives moving across units). */
    menuId: string | null;
    onMenu: (lessonId: string | null) => void;
    /** Number of pages in the whole book (to know which one is last). */
    total: number;
}

const actionButton =
    'flex items-center gap-1 rounded-xl border-2 border-b-4 px-2.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider transition-all active:translate-y-0.5 active:border-b-2 disabled:opacity-40';
const plainAction =
    'border-[#E5E5E5] bg-white text-slate-500 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300';

/**
 * One unit as a vertical block: a section tab down the left, the lessons stacked in rows,
 * and a green ✓ / pink ✗ box on the right of each row.
 */
export const UnitCard: React.FC<UnitCardProps> = ({
    unit, sectionLabel, duo, activeId, continueId, bookmarkId, onOpen, onToggleComplete,
    actions, menuId, onMenu, total,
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
                        const title = stripHtml(lesson.title) || 'Untitled page';
                        const menuOpen = menuId === lesson.id;

                        return (
                            <li
                                key={lesson.id}
                                data-active={isActive}
                                className={cn(isActive && 'bg-[#F7F7F7] dark:bg-slate-800/60')}
                                style={isActive ? { boxShadow: `inset 4px 0 0 ${duo.base}` } : undefined}
                            >
                              <div className="flex items-stretch">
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
                                        {(lesson.materialType || isContinue) && (
                                            <span className="flex flex-wrap items-center gap-1">
                                                <MaterialChip type={lesson.materialType} />
                                                {isContinue && (
                                                    <span
                                                        className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white"
                                                        style={{ backgroundColor: DUO.feather }}
                                                    >
                                                        <Play className="h-2.5 w-2.5 fill-current" /> Continue
                                                    </span>
                                                )}
                                            </span>
                                        )}
                                    </span>
                                    {lesson.id === bookmarkId && (
                                        <Bookmark className="h-4 w-4 shrink-0 fill-[#FF4B4B] text-[#FF4B4B]" aria-label="Bookmarked" />
                                    )}
                                </button>

                                <button
                                    onClick={() => onMenu(menuOpen ? null : lesson.id)}
                                    aria-expanded={menuOpen}
                                    aria-label={`Edit options for page ${page}`}
                                    title="Edit, add, move or delete this page"
                                    className={cn(
                                        'flex w-8 shrink-0 items-center justify-center text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#1899D6] dark:hover:bg-slate-800',
                                        menuOpen && 'bg-[#DDF4FF] text-[#1899D6] dark:bg-slate-800'
                                    )}
                                >
                                    <MoreVertical className="h-4 w-4" />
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
                              </div>

                              {menuOpen && (
                                  <div
                                      role="group"
                                      aria-label={`Actions for page ${page}`}
                                      className="flex flex-wrap gap-1.5 border-t-2 border-dashed border-[#E5E5E5] bg-[#F7F7F7] p-2 dark:border-slate-700 dark:bg-slate-800/50"
                                  >
                                      <button
                                          onClick={() => { onMenu(null); actions.edit(lesson); }}
                                          className={cn(actionButton, 'border-[#1899D6] bg-[#1CB0F6] text-white')}
                                      >
                                          <Pencil className="h-3.5 w-3.5" /> Edit
                                      </button>
                                      <button
                                          onClick={() => { onMenu(null); actions.addBelow(lesson); }}
                                          className={cn(actionButton, plainAction)}
                                          title="Add a new page right after this one"
                                      >
                                          <Plus className="h-3.5 w-3.5" /> Add below
                                      </button>
                                      <button
                                          onClick={() => actions.move(lesson, 'up')}
                                          disabled={page === 1}
                                          className={cn(actionButton, plainAction)}
                                          aria-label={`Move page ${page} up`}
                                          title="Move up"
                                      >
                                          <ArrowUp className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                          onClick={() => actions.move(lesson, 'down')}
                                          disabled={page === total}
                                          className={cn(actionButton, plainAction)}
                                          aria-label={`Move page ${page} down`}
                                          title="Move down"
                                      >
                                          <ArrowDown className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                          onClick={() => { onMenu(null); actions.remove(lesson); }}
                                          className={cn(actionButton, plainAction, 'ml-auto !text-[#EA2B2B]')}
                                      >
                                          <Trash2 className="h-3.5 w-3.5" /> Delete
                                      </button>
                                  </div>
                              )}
                            </li>
                        );
                    })}
                </ul>
            </div>
        </section>
    );
};
