import React, { useRef, useState, useEffect } from 'react';
import { cn } from '@/components/ui/Button';
import type { Flashcard } from '@/types/Flashcard';
import { shuffle } from './flashcardLogic';
import { flashFx } from './fx';
import { Rich, firstImage, plainText } from './ui';
import type { DuoColor } from '@/utils/duoColors';

interface Tile {
    cardId: string;
    side: 'front' | 'back';
    html: string;
}

const Thumb: React.FC<{ html: string }> = ({ html }) => {
    const image = firstImage(html);
    const text = plainText(html);
    return (
        <span className="flex h-full w-full flex-col items-center justify-center gap-1 overflow-hidden p-1">
            {image && <img src={image} alt="" className={cn('min-h-0 rounded-md object-contain', text ? 'h-1/2' : 'h-full')} />}
            {text && <span className="line-clamp-3 text-[11px] font-extrabold leading-tight [overflow-wrap:anywhere] sm:text-sm">{text}</span>}
        </span>
    );
};

/**
 * Find each card's front and back among face-down tiles. It is only for practice:
 * nothing here changes a card's mark or your statistics.
 */
export const MatchGame: React.FC<{ cards: Flashcard[]; color: DuoColor; onComplete: (moves: number) => void }> = ({ cards, color, onComplete }) => {
    const [tiles] = useState<Tile[]>(() => shuffle(cards.flatMap(card => [
        { cardId: card.id, side: 'front' as const, html: card.front },
        { cardId: card.id, side: 'back' as const, html: card.back },
    ])));
    const [open, setOpen] = useState<number[]>([]);
    const [found, setFound] = useState<string[]>([]);
    const [moves, setMoves] = useState(0);
    const timer = useRef<number>(0);
    useEffect(() => () => window.clearTimeout(timer.current), []);

    const flip = (index: number) => {
        if (open.length === 2 || open.includes(index) || found.includes(tiles[index].cardId)) return;
        flashFx.tap();
        const next = [...open, index];
        setOpen(next);
        if (next.length < 2) return;

        const [a, b] = next.map(i => tiles[i]);
        const tries = moves + 1;
        setMoves(tries);
        const matched = a.cardId === b.cardId && a.side !== b.side;
        timer.current = window.setTimeout(() => {
            setOpen([]);
            if (!matched) {
                flashFx.miss();
                return;
            }
            flashFx.match();
            const all = [...found, a.cardId];
            setFound(all);
            if (all.length === cards.length) timer.current = window.setTimeout(() => onComplete(tries), 700);
        }, matched ? 650 : 1300);
    };

    return (
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3">
            <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-400">
                <span>Memory match · {found.length}/{cards.length} pairs</span>
                <span>{moves} move{moves === 1 ? '' : 's'}</span>
            </div>

            {/* The tiles you've turned over, big enough to read */}
            <div className="grid h-28 shrink-0 grid-cols-2 gap-2 sm:h-36" aria-live="polite">
                {[0, 1].map(slot => {
                    const tile = open[slot] !== undefined ? tiles[open[slot]] : null;
                    return (
                        <div key={slot} className={cn('custom-scrollbar flex min-w-0 overflow-y-auto rounded-2xl border-2 p-2 text-center', tile ? 'border-sky-300 bg-white dark:bg-slate-800' : 'border-dashed border-slate-200 dark:border-slate-700')}>
                            {tile
                                ? <Rich html={tile.html} className="m-auto w-full !text-sm font-bold text-slate-800 dark:text-slate-100 [&_img]:max-h-24" />
                                : <span className="m-auto text-xs font-bold text-slate-300 dark:text-slate-600">{slot === 0 ? 'Turn over a tile' : 'Find its partner'}</span>}
                        </div>
                    );
                })}
            </div>

            {/* The rows share the height left on screen, so the whole board shows at once */}
            <div
                className="grid flex-1 grid-cols-4 gap-2 sm:grid-cols-5"
                style={{ gridAutoRows: 'minmax(3.75rem, 1fr)', maxHeight: `${Math.ceil(tiles.length / 5) * 10}rem` }}
            >
                {tiles.map((tile, i) => {
                    const matched = found.includes(tile.cardId);
                    const shown = matched || open.includes(i);
                    return (
                        <button
                            key={`${tile.cardId}-${tile.side}`}
                            type="button"
                            onClick={() => flip(i)}
                            aria-label={shown ? plainText(tile.html) || 'Picture' : `Face-down tile ${i + 1}`}
                            className="fc-scene min-h-0 min-w-0"
                        >
                            <span className={cn('fc-card block h-full w-full', shown && 'is-flipped')}>
                                <span
                                    className="fc-face fc-pattern flex items-center justify-center rounded-2xl border-b-4 text-2xl font-black text-white"
                                    style={{ backgroundColor: color.base, borderColor: color.shade }}
                                >
                                    ?
                                </span>
                                <span
                                    className={cn(
                                        'fc-face fc-face-back block overflow-hidden rounded-2xl border-2 border-b-4',
                                        matched ? 'border-[#58A700] bg-[#D7FFB8] text-[#2F6B00]' : 'border-sky-300 bg-white text-slate-700'
                                    )}
                                >
                                    <Thumb html={tile.html} />
                                </span>
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
};
