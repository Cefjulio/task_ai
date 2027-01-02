import React from 'react';
import { cn } from '@/components/ui/Button';
import type { Deck } from '@/types/Flashcard';
import { FolderPath } from '@/components/folders/FolderPath';
import type { DeckStats } from './flashcardLogic';
import { Rich, colorOf } from './ui';

/** Known / Partial / Unknown / not-yet-seen counts. */
export const StatChips: React.FC<{ stats: DeckStats; className?: string }> = ({ stats, className }) => (
    <div className={cn('flex flex-wrap gap-0.5 text-[10px] font-black text-white sm:gap-1 sm:text-[11px]', className)}>
        <span className="rounded-full bg-[#58CC02] px-1.5 py-0.5 sm:px-2" title="Known">✓ {stats.known}</span>
        <span className="rounded-full bg-[#FF9600] px-1.5 py-0.5 sm:px-2" title="Partially known">~ {stats.partial}</span>
        <span className="rounded-full bg-[#FF4B4B] px-1.5 py-0.5 sm:px-2" title="Unknown">✕ {stats.unknown}</span>
        {stats.fresh > 0 && <span className="rounded-full bg-black/40 px-1.5 py-0.5 sm:px-2" title="Not studied yet">• {stats.fresh}</span>}
    </div>
);

/** The cover picture, filled from the bottom with a see-through colour as you study more of the deck. */
export const CoverArt: React.FC<{ deck: Deck; stats: DeckStats; className?: string; children?: React.ReactNode }> = ({ deck, stats, className, children }) => {
    const color = colorOf(deck.color);
    return (
        <div className={cn('relative overflow-hidden', className)} style={{ backgroundColor: color.base }}>
            {deck.coverUrl ? (
                <img src={deck.coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
                <span className="fc-pattern absolute inset-0 flex items-center justify-center text-6xl">{deck.emoji || '🃏'}</span>
            )}
            <div
                className="absolute inset-x-0 bottom-0 border-t-4 transition-[height] duration-700"
                style={{ height: `${stats.studied}%`, backgroundColor: `${color.base}8c`, borderColor: stats.studied ? color.shade : 'transparent' }}
            />
            <span className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-black text-white">
                {stats.studied === 100 ? '👑 100%' : `${stats.studied}%`}
            </span>
            {children}
        </div>
    );
};

export const DeckTile: React.FC<{ deck: Deck; stats: DeckStats; onOpen: () => void }> = ({ deck, stats, onOpen }) => {
    const color = colorOf(deck.color);
    return (
        <div className="flex h-full min-w-0 flex-col overflow-hidden rounded-3xl border-2 border-b-[6px] border-slate-200 bg-white transition-transform hover:-translate-y-1 dark:border-slate-700 dark:bg-slate-900">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 flex-col text-left">
            <CoverArt deck={deck} stats={stats} className="aspect-[4/3] w-full">
                <StatChips stats={stats} className="absolute inset-x-2 bottom-2" />
            </CoverArt>
            <div className="min-w-0 space-y-1 p-3">
                <Rich html={deck.title} className="line-clamp-2 !overflow-hidden !text-sm font-black leading-snug text-slate-800 dark:text-slate-100" />
                <p className="truncate text-[11px] font-extrabold uppercase tracking-wider" style={{ color: color.shade }}>
                    {deck.category || 'No category'}
                </p>
                <p className="text-[11px] font-bold text-slate-400">{stats.total} card{stats.total === 1 ? '' : 's'}</p>
            </div>
        </button>
        {/* A button of its own: it moves the deck instead of opening it */}
        <FolderPath kind="decks" itemId={deck.id} compact className="px-3 pb-2.5 text-slate-400" />
        </div>
    );
};
