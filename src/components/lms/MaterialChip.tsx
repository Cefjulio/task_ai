import React from 'react';
import type { MaterialType } from '@/types/Lms';
import { MATERIALS } from './materials';

/** The little icon + name that says what kind of material a page has (nothing if it wasn't set). */
export const MaterialChip: React.FC<{ type?: MaterialType | null }> = ({ type }) => {
    const material = type ? MATERIALS[type] : undefined;
    if (!material) return null;
    const { label, Icon, base } = material;
    return (
        <span
            className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-200"
            style={{ backgroundColor: `${base}26` }}
        >
            <Icon className="h-3 w-3" strokeWidth={3} style={{ color: base }} />
            {label}
        </span>
    );
};
