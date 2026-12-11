import React, { useEffect, useRef, useState } from 'react';
import { Check, Pencil, Plus, Wrench } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { useGarageStore } from '@/store/garageStore';
import type { Car, ServiceItem } from '@/types/Garage';
import { carPlan, toDay, type ItemDue } from './garageLogic';
import { defaultPlan } from './maintenanceTemplates';
import { ColumnHeader } from './ColumnHeader';
import { CATEGORY, filterOptions, intervalText, isDone, viewRows, type ColumnId, type Filters, type SortState } from './planTable';
import { Chip, STATUS_STYLE, btn, card, dueText, num, prettyDate } from './ui';

const COLUMNS: { id: ColumnId; label: string; sort: [string, string] }[] = [
    { id: 'done', label: 'Done', sort: ['Not done first', 'Done first'] },
    { id: 'item', label: 'Item', sort: ['A to Z', 'Z to A'] },
    { id: 'category', label: 'Category', sort: ['Minor to major', 'Major to minor'] },
    { id: 'status', label: 'Status', sort: ['Most urgent first', 'Least urgent first'] },
    { id: 'nextDue', label: 'Next due', sort: ['Soonest first', 'Latest first'] },
    { id: 'lastDone', label: 'Last done', sort: ['Oldest first', 'Newest first'] },
    { id: 'every', label: 'Every', sort: ['Most often first', 'Least often first'] },
];

// The tick box and the name stay in place while the rest of the table scrolls sideways
const stickyDone = 'sticky left-0 z-10 w-[4.75rem] min-w-[4.75rem]';
const stickyItem = 'sticky left-[4.75rem] z-10 w-36 min-w-36 sm:w-56 sm:min-w-56';

const Row: React.FC<{ car: Car; due: ItemDue; today: string; highlighted: boolean; onDone: () => void; onEdit: () => void }> = ({
    car, due, today, highlighted, onDone, onEdit,
}) => {
    const ref = useRef<HTMLTableRowElement>(null);
    useEffect(() => {
        if (highlighted) ref.current?.scrollIntoView({ block: 'center' });
    }, [highlighted]);

    const style = STATUS_STYLE[due.status];
    const done = isDone(due);
    const fill = highlighted ? 'bg-[#DDF4FF] dark:bg-sky-950' : 'bg-white dark:bg-slate-900';
    const cell = 'border-t-2 border-[#E5E5E5] px-3 py-3 align-middle dark:border-slate-700';

    return (
        <tr ref={ref} className={fill}>
            <td className={`${cell} ${stickyDone} ${fill}`}>
                <button
                    type="button"
                    onClick={onDone}
                    aria-pressed={done}
                    aria-label={done ? `${due.item.name}: done. Log it again` : `Mark ${due.item.name} as done`}
                    title={done ? 'Done. Press to log it again' : 'Mark as done'}
                    className={`flex h-8 w-8 items-center justify-center rounded-xl border-2 border-b-4 transition-all active:translate-y-0.5 active:border-b-2 ${done ? 'border-[#58A700] bg-[#58CC02] text-white' : 'bg-white text-transparent hover:text-slate-300 dark:bg-slate-900'}`}
                    style={done ? undefined : { borderColor: style.base }}
                >
                    <Check className="h-5 w-5" strokeWidth={4} />
                </button>
            </td>
            <th scope="row" className={`${cell} ${stickyItem} ${fill} text-left text-sm font-extrabold text-slate-900 dark:text-white`}>
                {due.item.name}
            </th>
            <td className={`${cell} whitespace-nowrap text-xs font-bold text-slate-500 dark:text-slate-400`}>{CATEGORY[due.item.tier]}</td>
            <td className={cell}><Chip className={style.chip}>{style.label}</Chip></td>
            <td className={`${cell} min-w-44 text-xs font-bold text-slate-600 dark:text-slate-300`}>
                {due.status === 'unknown' ? (
                    <span className="text-slate-300 dark:text-slate-600">—</span>
                ) : (
                    <>
                        <span className="block">{dueText(due, car.unit, today)}</span>
                        {due.status !== 'overdue' && due.dueDate && <span className="block text-slate-400">around {prettyDate(due.dueDate)}</span>}
                    </>
                )}
            </td>
            <td className={`${cell} whitespace-nowrap text-xs font-bold text-slate-600 dark:text-slate-300`}>
                {due.last ? (
                    <>
                        <span className="block">{prettyDate(due.last.date)}</span>
                        {due.last.odometer != null && <span className="block text-slate-400">{num(due.last.odometer)} {car.unit}</span>}
                    </>
                ) : (
                    <span className="text-slate-400">Never</span>
                )}
            </td>
            <td className={`${cell} whitespace-nowrap text-xs font-bold text-slate-500 dark:text-slate-400`}>{intervalText(due, car.unit)}</td>
            <td className={cell}>
                <button type="button" onClick={onEdit} aria-label={`Edit ${due.item.name}`} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <Pencil className="h-4 w-4" />
                </button>
            </td>
        </tr>
    );
};

export const PlanTab: React.FC<{
    car: Car;
    highlightItemId: string | null;
    onLog: (itemIds: string[]) => void;
    onEditItem: (item: ServiceItem | null) => void;
}> = ({ car, highlightItemId, onLog, onEditItem }) => {
    const updateCar = useGarageStore(s => s.updateCar);
    const [filters, setFilters] = useState<Filters>({});
    const [sort, setSort] = useState<SortState>(null);

    const today = toDay();
    const plan = carPlan(car, today);
    const rows = viewRows(plan, filters, sort, today, car.unit);
    const filtering = !!filters.item?.trim() || Object.entries(filters).some(([key, value]) => key !== 'item' && value);

    const have = new Set(car.items.map(i => i.name));
    const missing = defaultPlan(car, uuidv4).filter(i => !have.has(i.name));

    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => onLog([])} className={btn.blue}>
                    <Wrench className="h-4 w-4" /> Log work done
                </button>
                <button type="button" onClick={() => onEditItem(null)} className={btn.plain}>
                    <Plus className="h-4 w-4" /> Add item
                </button>
                {(filtering || sort) && (
                    <button
                        type="button"
                        onClick={() => { setFilters({}); setSort(null); }}
                        className="ml-auto text-xs font-extrabold text-[#1899D6] underline underline-offset-4"
                    >
                        Showing {rows.length} of {plan.length} · Reset
                    </button>
                )}
            </div>

            <div className={`${card} relative overflow-x-auto`}>
                <table className="w-full border-separate border-spacing-0">
                    <thead>
                        <tr>
                            {COLUMNS.map(column => {
                                const { id } = column;
                                return (
                                    <th
                                        key={id}
                                        scope="col"
                                        aria-sort={sort?.column === id ? (sort.ascending ? 'ascending' : 'descending') : undefined}
                                        className={`px-3 py-2 text-left ${id === 'done' ? `${stickyDone} bg-white dark:bg-slate-900` : id === 'item' ? `${stickyItem} bg-white dark:bg-slate-900` : ''}`}
                                    >
                                        <ColumnHeader
                                            label={column.label}
                                            sortLabels={column.sort}
                                            sorted={sort?.column === id ? (sort.ascending ? 'asc' : 'desc') : null}
                                            onSort={ascending => setSort(ascending === null ? null : { column: id, ascending })}
                                            {...(id === 'item'
                                                ? {
                                                    filtered: !!filters.item?.trim(),
                                                    search: filters.item,
                                                    onSearch: (text: string) => setFilters(f => ({ ...f, item: text })),
                                                }
                                                : {
                                                    filtered: !!filters[id],
                                                    options: filterOptions(id, plan, today, car.unit),
                                                    chosen: filters[id],
                                                    onChoose: (values: string[] | undefined) => setFilters(f => ({ ...f, [id]: values })),
                                                })}
                                        />
                                    </th>
                                );
                            })}
                            <th scope="col"><span className="sr-only">Edit</span></th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map(due => (
                            <Row
                                key={due.item.id}
                                car={car}
                                due={due}
                                today={today}
                                highlighted={highlightItemId === due.item.id}
                                onDone={() => onLog([due.item.id])}
                                onEdit={() => onEditItem(due.item)}
                            />
                        ))}
                        {rows.length === 0 && (
                            <tr>
                                <td colSpan={COLUMNS.length + 1} className="border-t-2 border-[#E5E5E5] p-6 text-center text-sm font-bold text-slate-400 dark:border-slate-700">
                                    No items match these filters.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <p className="text-xs font-bold text-slate-400">
                Intervals are common starting points. Check your owner’s manual and edit any item that differs.
            </p>

            {missing.length > 0 && (
                <button
                    type="button"
                    onClick={() => void updateCar(car.id, c => ({ ...c, items: [...c.items, ...missing] }))}
                    className="text-left text-xs font-extrabold text-[#1899D6] underline underline-offset-4"
                >
                    Add {missing.length} suggested item{missing.length === 1 ? '' : 's'} not in this plan: {missing.map(i => i.name).join(', ')}
                </button>
            )}
        </div>
    );
};
