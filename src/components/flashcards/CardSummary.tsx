import React from 'react';
import { cn } from '@/components/ui/Button';
import { useFlashcardStore } from '@/store/flashcardStore';
import type { Flashcard } from '@/types/Flashcard';
import type { Likeness } from './duplicates';
import { firstImage, plainText } from './ui';

const Side: React.FC<{ html: string; className?: string }> = ({ html, className }) => {
    const image = firstImage(html);
    return (
        <span className="flex min-w-0 items-center gap-2">
            {image && <img src={image} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />}
            <span className={cn('line-clamp-2 [overflow-wrap:anywhere]', className)}>{plainText(html)}</span>
        </span>
    );
};

export const LikenessBadge: React.FC<{ likeness: Likeness }> = ({ likeness }) => (
    <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider', likeness === 'same' ? 'bg-[#FFDFE0] text-[#B01A1A]' : 'bg-[#FFE9C7] text-[#8A5100]')}>
        {likeness === 'same' ? 'Same front' : 'Look-alike'}
    </span>
);

/** One of your cards in a line or two: its deck, what it asks and what it answers. */
export const CardSummary: React.FC<{ card: Flashcard; children?: React.ReactNode }> = ({ card, children }) => {
    const deck = useFlashcardStore(s => s.decks.find(d => d.id === card.deckId));
    return (
        <div className="flex items-center gap-2 rounded-xl bg-white p-2.5 dark:bg-slate-900">
            <div className="min-w-0 flex-1">
                <p className="truncate text-[10px] font-extrabold uppercase tracking-wider text-slate-400">{deck?.emoji} {plainText(deck?.title ?? '')}</p>
                <Side html={card.front} className="text-sm font-bold text-slate-800 dark:text-slate-100" />
                <Side html={card.back} className="text-xs text-slate-500 dark:text-slate-400" />
            </div>
            {children}
        </div>
    );
};
