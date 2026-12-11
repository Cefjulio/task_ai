import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp, Check, ListFilter } from 'lucide-react';

const MENU_WIDTH = 240;

/** A table column title that opens its sort and filter menu. */
export const ColumnHeader: React.FC<{
    label: string;
    sortLabels: [string, string]; // ascending, descending
    sorted: 'asc' | 'desc' | null;
    onSort: (ascending: boolean | null) => void;
    filtered: boolean;
    /** Either a text search… */
    search?: string;
    onSearch?: (text: string) => void;
    /** …or a list of values to tick. `chosen` undefined means all. */
    options?: string[];
    chosen?: string[];
    onChoose?: (values: string[] | undefined) => void;
}> = ({ label, sortLabels, sorted, onSort, filtered, search, onSearch, options, chosen, onChoose }) => {
    const button = useRef<HTMLButtonElement>(null);
    const menu = useRef<HTMLDivElement>(null);
    const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
    const open = position !== null;

    const toggle = () => {
        if (open) return setPosition(null);
        const rect = (button.current as HTMLButtonElement).getBoundingClientRect();
        setPosition({ top: rect.bottom + 6, left: Math.max(8, Math.min(rect.left, document.documentElement.clientWidth - MENU_WIDTH - 8)) });
    };

    // Open above the title instead when there is no room below it
    useLayoutEffect(() => {
        if (!position || !menu.current || !button.current) return;
        const height = menu.current.offsetHeight;
        if (position.top + height > window.innerHeight - 8) {
            const above = button.current.getBoundingClientRect().top - height - 6;
            const top = Math.max(8, above);
            if (top !== position.top) setPosition({ ...position, top });
        }
    }, [position]);

    useEffect(() => {
        if (!open) return;
        const close = (e: Event) => {
            const target = e.target as Node;
            if (menu.current?.contains(target) || button.current?.contains(target)) return;
            setPosition(null);
        };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPosition(null); };
        document.addEventListener('pointerdown', close);
        document.addEventListener('scroll', close, true); // the menu is fixed, so it must not drift from its column
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', close);
            document.removeEventListener('scroll', close, true);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const isTicked = (value: string) => !chosen || chosen.includes(value);
    const tick = (value: string) => {
        if (!options || !onChoose) return;
        const next = options.filter(o => (o === value ? !isTicked(o) : isTicked(o)));
        onChoose(next.length === options.length ? undefined : next);
    };

    const item = 'flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left text-sm font-bold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700';

    return (
        <>
            <button
                ref={button}
                type="button"
                onClick={toggle}
                aria-expanded={open}
                aria-label={`${label}: sort and filter`}
                className={`flex items-center gap-1 whitespace-nowrap rounded-lg py-1 text-[11px] font-extrabold uppercase tracking-wider ${filtered || sorted ? 'text-[#1899D6]' : 'text-slate-400'}`}
            >
                {label}
                {sorted === 'asc' && <ArrowUp className="h-3.5 w-3.5" />}
                {sorted === 'desc' && <ArrowDown className="h-3.5 w-3.5" />}
                <ListFilter className={`h-3.5 w-3.5 ${filtered ? '' : 'opacity-50'}`} />
            </button>

            {position && createPortal(
                <div
                    ref={menu}
                    role="dialog"
                    aria-label={`${label} sort and filter`}
                    className="fixed z-40 rounded-2xl border-2 border-b-4 border-[#E5E5E5] bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-800"
                    style={{ ...position, width: MENU_WIDTH }}
                >
                    {([true, false] as const).map(ascending => {
                        const active = sorted === (ascending ? 'asc' : 'desc');
                        const Icon = ascending ? ArrowUp : ArrowDown;
                        return (
                            <button key={String(ascending)} type="button" onClick={() => { onSort(active ? null : ascending); setPosition(null); }} className={item}>
                                <Icon className="h-4 w-4 text-slate-400" />
                                <span className="flex-1">{sortLabels[ascending ? 0 : 1]}</span>
                                {active && <Check className="h-4 w-4 text-[#58CC02]" />}
                            </button>
                        );
                    })}

                    <div className="my-1 border-t-2 border-[#E5E5E5] dark:border-slate-700" />

                    {onSearch && (
                        <input
                            autoFocus
                            value={search ?? ''}
                            onChange={e => onSearch(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') setPosition(null); }}
                            placeholder="Search…"
                            aria-label={`Search ${label}`}
                            className="w-full rounded-xl border-2 border-[#E5E5E5] bg-white px-3 py-2 text-base font-bold text-slate-900 focus:border-[#1CB0F6] focus:outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                        />
                    )}

                    {options && (
                        <div className="max-h-52 overflow-y-auto">
                            {options.map(option => (
                                <label key={option} className={`${item} cursor-pointer`}>
                                    <input type="checkbox" checked={isTicked(option)} onChange={() => tick(option)} className="h-4 w-4 shrink-0 accent-[#58CC02]" />
                                    {option}
                                </label>
                            ))}
                        </div>
                    )}

                    {filtered && (
                        <button
                            type="button"
                            onClick={() => { onSearch?.(''); onChoose?.(undefined); setPosition(null); }}
                            className="mt-1 w-full rounded-xl py-2 text-xs font-extrabold uppercase tracking-wider text-[#1899D6] hover:bg-slate-100 dark:hover:bg-slate-700"
                        >
                            Clear this filter
                        </button>
                    )}
                </div>,
                document.body
            )}
        </>
    );
};
