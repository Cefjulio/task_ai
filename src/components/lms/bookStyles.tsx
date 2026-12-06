import { LucideIcon, Check, Clock, X } from 'lucide-react';
import { LessonStatus } from '@/types/Lms';
import { DUO } from '@/utils/duoColors';

export const STATUS_META: Record<
    LessonStatus,
    { label: string; color: string; /** darker edge for 3D buttons */ shade: string; /** pale background tint */ soft: string; /** readable text colour on `soft` */ ink: string; /** readable text colour on `color` */ onColor: string; Icon: LucideIcon }
> = {
    not_started: { label: 'Not Started', color: DUO.cardinal, shade: DUO.cardinalShade, soft: DUO.cardinalSoft, ink: '#EA2B2B', onColor: '#FFFFFF', Icon: X },
    in_progress: { label: 'In Progress', color: DUO.bee, shade: DUO.beeShade, soft: DUO.beeSoft, ink: '#B38600', onColor: '#6B4E00', Icon: Clock },
    completed: { label: 'Completed', color: DUO.feather, shade: DUO.featherShade, soft: DUO.featherSoft, ink: '#58A700', onColor: '#FFFFFF', Icon: Check },
};

export const STATUS_ORDER: LessonStatus[] = ['not_started', 'in_progress', 'completed'];

/** Flat white card with the chunky Duolingo bottom edge — used for the contents, map and lesson pages. */
export const PAPER_CLASS =
    'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-100 border-2 border-b-4 border-[#E5E5E5] dark:border-slate-700';

/** Both halves of the open book share one height so the spread lines up. */
export const PAGE_HEIGHT_CLASS = 'h-[min(72vh,680px)] min-h-[460px]';

/** Hanging ribbon bookmark shape. */
export const RIBBON_CLIP = 'polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)';

/** The board a row of books stands on. */
export const SHELF_PLANK_CLASS =
    'pointer-events-none absolute inset-x-0 bottom-0 h-3 rounded-full border-b-4 border-[#CECECE] bg-[#E5E5E5] dark:border-slate-600 dark:bg-slate-700';
