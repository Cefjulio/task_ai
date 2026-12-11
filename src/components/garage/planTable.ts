import type { ServiceTier } from '../../types/Garage';
import { wasChecked, type DueStatus, type ItemDue } from './garageLogic';

/** Sorting and filtering for the maintenance table. */

export type ColumnId = 'item' | 'category' | 'status' | 'nextDue' | 'lastDone' | 'every';
export type SortState = { column: ColumnId; ascending: boolean } | null;
/** `item` is filtered by typed text; every other column by the values left ticked. */
export type Filters = { item?: string } & Partial<Record<Exclude<ColumnId, 'item'>, string[]>>;

export const CATEGORY: Record<ServiceTier, string> = {
    check: 'Quick check',
    minor: 'Minor',
    intermediate: 'Intermediate',
    major: 'Major',
    long: 'Long-life',
};

/** Items worded "Change…" or "Replace…" are changed; anything else is simply done. */
export const doneWord = (name: string): 'Changed' | 'Done' => (/^(change|replace)\b/i.test(name) ? 'Changed' : 'Done');

/** Parts and fluids whose wear can't be judged by looking at them. */
export const needsSchedule = (name: string): boolean => /engine oil|brake fluid|spark plug|timing belt/i.test(name);

export const statusLabel = (due: ItemDue): string => {
    if (due.status === 'overdue') return 'Overdue';
    if (due.status === 'soon') return 'Due soon';
    if (due.status === 'unknown') return 'Not done';
    return wasChecked(due.last, due.item.id) ? 'Checked OK' : doneWord(due.item.name);
};

const CATEGORY_ORDER = Object.keys(CATEGORY);
const STATUS_ORDER: DueStatus[] = ['overdue', 'soon', 'unknown', 'ok'];

const daysAgo = (day: string, today: string) => (Date.parse(today) - Date.parse(day)) / 86_400_000;

const GROUPS: Record<Exclude<ColumnId, 'item' | 'every'>, string[]> = {
    category: Object.values(CATEGORY),
    status: ['Overdue', 'Due soon', 'Not done', 'Checked OK', 'Changed', 'Done'],
    nextDue: ['Overdue', 'Within 30 days', 'Within 3 months', 'Later', 'Not known yet'],
    lastDone: ['Last 30 days', 'Last 6 months', 'Older', 'Never'],
};

/** The value a row is filtered by in a column. */
export const filterValue = (column: Exclude<ColumnId, 'item'>, due: ItemDue, today: string, unit: string): string => {
    switch (column) {
        case 'category': return CATEGORY[due.item.tier];
        case 'status': return statusLabel(due);
        case 'every': return intervalText(due, unit);
        case 'nextDue':
            if (due.status === 'overdue') return 'Overdue';
            if (due.daysLeft == null) return 'Not known yet';
            return due.daysLeft <= 30 ? 'Within 30 days' : due.daysLeft <= 92 ? 'Within 3 months' : 'Later';
        case 'lastDone': {
            if (!due.last) return 'Never';
            const days = daysAgo(due.last.date, today);
            return days <= 30 ? 'Last 30 days' : days <= 183 ? 'Last 6 months' : 'Older';
        }
    }
};

export const intervalText = (due: ItemDue, unit: string) =>
    [
        due.everyDistance && `${due.everyDistance.toLocaleString('en-US')} ${unit}`,
        due.everyMonths && `${due.everyMonths} mo`,
    ]
        .filter(Boolean)
        .join(' / ');

const compareEvery = (a: ItemDue, b: ItemDue) =>
    (a.everyMonths ?? 9999) - (b.everyMonths ?? 9999) || (a.everyDistance ?? 1e9) - (b.everyDistance ?? 1e9);

/** The choices offered in a column's filter: only values that some row actually has, in a sensible order. */
export const filterOptions = (column: Exclude<ColumnId, 'item'>, rows: ItemDue[], today: string, unit: string): string[] => {
    if (column === 'every') return [...new Set([...rows].sort(compareEvery).map(r => intervalText(r, unit)))];
    const present = new Set(rows.map(r => filterValue(column, r, today, unit)));
    return GROUPS[column].filter(v => present.has(v));
};

// A row with no date always sorts to the bottom, whichever way the column is ordered
const dateKey = (column: 'nextDue' | 'lastDone', due: ItemDue): string | null =>
    column === 'lastDone' ? due.last?.date ?? null : due.status === 'unknown' ? null : due.dueDate;

const compare = (column: ColumnId, a: ItemDue, b: ItemDue): number => {
    switch (column) {
        case 'item': return a.item.name.localeCompare(b.item.name);
        case 'category': return CATEGORY_ORDER.indexOf(a.item.tier) - CATEGORY_ORDER.indexOf(b.item.tier);
        case 'status': return STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
        case 'every': return compareEvery(a, b);
        default: return (dateKey(column, a) as string).localeCompare(dateKey(column, b) as string);
    }
};

/** Filtered and sorted rows. With no sort chosen the incoming order (most urgent first) is kept. */
export const viewRows = (rows: ItemDue[], filters: Filters, sort: SortState, today: string, unit: string): ItemDue[] => {
    const search = filters.item?.trim().toLowerCase();
    const shown = rows.filter(row => {
        if (search && !row.item.name.toLowerCase().includes(search)) return false;
        return (Object.keys(filters) as ColumnId[]).every(column => {
            if (column === 'item') return true;
            const chosen = filters[column];
            return !chosen || chosen.includes(filterValue(column, row, today, unit));
        });
    });
    if (!sort) return shown;

    const { column, ascending } = sort;
    return [...shown].sort((a, b) => {
        if (column === 'nextDue' || column === 'lastDone') {
            const missingA = dateKey(column, a) == null;
            const missingB = dateKey(column, b) == null;
            if (missingA || missingB) return Number(missingA) - Number(missingB);
        }
        return ascending ? compare(column, a, b) : compare(column, b, a);
    });
};
