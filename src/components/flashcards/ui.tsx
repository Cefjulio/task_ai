import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { ModalShell } from '@/components/daily/ModalShell';
import { QuillContent } from '@/components/ui/QuillContent';
import { cn } from '@/components/ui/Button';
import { DUO_COLORS, type DuoColor } from '@/utils/duoColors';

export const colorOf = (name: string): DuoColor => DUO_COLORS.find(c => c.name === name) ?? DUO_COLORS[1];

/** The words of a rich text, for lists, search and tiny tiles. */
export const plainText = (html: string) =>
    (new DOMParser().parseFromString(html.replace(/<\/(p|li|h\d)>|<br\s*\/?>/gi, '$& '), 'text/html').body.textContent ?? '')
        .replace(/\s+/g, ' ')
        .trim();

export const firstImage = (html: string) => html.match(/<img[^>]+src="([^"]+)"/i)?.[1] ?? null;
export const isBlank = (html: string) => !plainText(html) && !firstImage(html);

/** Chunky Duolingo-style button. */
export const DuoButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { color?: string }> = ({ color = 'blue', className, style, ...props }) => {
    const c = colorOf(color);
    return (
        <button
            type="button"
            {...props}
            className={cn(
                'inline-flex items-center justify-center gap-2 rounded-2xl border-b-4 px-4 py-3 text-xs font-extrabold uppercase tracking-wider transition-all hover:brightness-105 active:translate-y-0.5 active:border-b-2 disabled:pointer-events-none disabled:opacity-40',
                className
            )}
            style={{ backgroundColor: c.base, borderColor: c.shade, color: c.onBase, ...style }}
        />
    );
};

export const quietButton =
    'inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-b-4 border-slate-200 bg-white px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-500 active:translate-y-0.5 active:border-b-2 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';

export const fieldLabel = 'mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400';
export const textField =
    'w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-800 outline-none focus:border-sky-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

/** Rich text shown on a card or cover. */
export const Rich: React.FC<{ html: string; className?: string }> = ({ html, className }) => (
    <QuillContent html={html} className={cn('fc-content !h-auto !overflow-visible !p-0 [&_p]:m-0', className)} />
);

/**
 * Lets the phone's Back button close what is on top (a deck, a form, the study screen)
 * instead of leaving the app.
 */
export function useBackToClose(onBack: () => void) {
    const latest = useRef(onBack);
    latest.current = onBack;

    useEffect(() => {
        const layer = uuidv4();
        const layers = (): string[] => window.history.state?.fcLayers ?? [];
        let pushed = false;
        let alive = true;
        const push = () => {
            window.history.pushState({ ...(window.history.state ?? {}), fcLayers: [...layers(), layer] }, '');
            pushed = true;
        };
        // Waits a beat so that something just closing has finished stepping back
        const timer = window.setTimeout(push, 100);
        const onPop = () => {
            if (!pushed || layers().includes(layer)) return;
            pushed = false;
            latest.current();
            // Still open (you chose not to discard changes): put the step back
            window.setTimeout(() => { if (alive) push(); }, 100);
        };
        window.addEventListener('popstate', onPop);
        return () => {
            alive = false;
            window.clearTimeout(timer);
            window.removeEventListener('popstate', onPop);
            if (pushed && layers()[layers().length - 1] === layer) window.history.back();
        };
    }, []);
}

/** A form window: a bottom sheet on phones, centred on larger screens. */
export const FlashModal: React.FC<{
    title: string;
    onClose: () => void;
    footer?: React.ReactNode;
    wide?: boolean;
    children: React.ReactNode;
}> = ({ title, onClose, footer, wide, children }) => {
    useBackToClose(onClose);
    return createPortal(
        <ModalShell label={title} widthClass={wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'}>
            <div className="flex shrink-0 items-center justify-between border-b-2 border-slate-100 px-5 py-4 dark:border-slate-800">
                <h2 className="text-lg font-black uppercase tracking-tight text-slate-700 dark:text-slate-100">{title}</h2>
                <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <X className="h-5 w-5" />
                </button>
            </div>
            <div className="custom-scrollbar min-h-0 flex-1 space-y-4 overflow-y-auto p-5">{children}</div>
            {footer && <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t-2 border-slate-100 p-4 dark:border-slate-800">{footer}</div>}
        </ModalShell>,
        document.body
    );
};
