import React, { useState } from 'react';
import { Check, ChevronDown, ChevronRight, CornerUpRight, Folder as FolderIcon, FolderInput, FolderPlus, Inbox, ListChecks, Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/components/ui/Button';
import { useFolderStore } from '@/store/folderStore';
import { SHELF_PLANK_CLASS } from '@/components/lms/bookStyles';
import { DuoButton, quietButton } from '@/components/flashcards/ui';
import { buildTree, canHoldSubfolder, chainOf, fromCategories, type Node, type ShelfKind } from './folderLogic';
import { FolderNameModal } from './FolderModals';

export type ShelfView = 'shelf' | 'folders';

/** Which view you were last on, remembered on this device. */
export function useShelfView(kind: ShelfKind) {
    const key = `shelf-view:${kind}`;
    const [view, setView] = useState<ShelfView>(() => (localStorage.getItem(key) === 'folders' ? 'folders' : 'shelf'));
    return [view, (next: ShelfView) => { localStorage.setItem(key, next); setView(next); }] as const;
}

export const ViewToggle: React.FC<{ view: ShelfView; onChange: (view: ShelfView) => void }> = ({ view, onChange }) => (
    <div role="radiogroup" aria-label="View" className="flex shrink-0 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
        {([['shelf', 'Shelf'], ['folders', 'Folders']] as const).map(([value, label]) => (
            <button
                key={value}
                type="button"
                role="radio"
                aria-checked={view === value}
                onClick={() => onChange(value)}
                className={cn('rounded-xl px-3 py-1.5 text-xs font-extrabold', view === value ? 'bg-white text-sky-600 shadow dark:bg-slate-700 dark:text-sky-300' : 'text-slate-400')}
            >
                {label}
            </button>
        ))}
    </div>
);

const collapsedKey = (kind: ShelfKind) => `folders-closed:${kind}`;
const readClosed = (kind: ShelfKind): string[] => {
    try {
        return JSON.parse(localStorage.getItem(collapsedKey(kind)) ?? '[]');
    } catch {
        return [];
    }
};

const tool = 'rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800';

interface FolderViewProps<T> {
    kind: ShelfKind;
    items: T[];
    render: (item: T) => React.ReactNode;
    /** A search or filter is on: open everything and leave out folders with nothing that matches. */
    filtering: boolean;
    /** Width of one item on a shelf. */
    itemClass: string;
    /** Draws the board under items that don't bring their own. */
    plank?: boolean;
}

/** Your folders as shelves: one row per folder that you swipe sideways, subfolders nested under it. */
export function FolderView<T extends { id: string; name: string; category: string }>({ kind, items, render, filtering, itemClass, plank }: FolderViewProps<T>) {
    const status = useFolderStore(s => s.status);
    const all = useFolderStore(s => s.folders);
    const placements = useFolderStore(s => s.placements);
    const [closed, setClosed] = useState(() => readClosed(kind));
    const [naming, setNaming] = useState<{ parentId: string | null } | { renameId: string; name: string } | null>(null);
    const [organizing, setOrganizing] = useState(false);
    const [ticked, setTicked] = useState<string[]>([]);

    if (status !== 'ready') {
        return (
            <div className="rounded-3xl border-2 border-dashed border-amber-300 bg-amber-50 p-6 text-center dark:border-amber-800 dark:bg-amber-900/20">
                {status === 'loading' ? (
                    <p className="text-sm font-bold text-amber-700 dark:text-amber-300">Loading your folders…</p>
                ) : (
                    <>
                        <p className="text-sm font-black text-amber-800 dark:text-amber-200">{status === 'needs-setup' ? 'One setup step left' : 'Couldn’t load your folders.'}</p>
                        {status === 'needs-setup' && <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">Run <b>supabase_folders.sql</b> in the Supabase SQL editor, then check again.</p>}
                        <button type="button" className={cn(quietButton, 'mt-4')} onClick={() => void useFolderStore.getState().load()}>Check again</button>
                    </>
                )}
            </div>
        );
    }

    const folders = all.filter(f => f.kind === kind);
    const { roots, loose } = buildTree(folders, items, placements);
    const word = (n: number) => (kind === 'books' ? `${n} book${n === 1 ? '' : 's'}` : `${n} deck${n === 1 ? '' : 's'}`);
    const categorised = fromCategories(kind, items, folders, placements, name => ({ id: name, kind, name, parentId: null, createdAt: '' }));
    const chosen = ticked.filter(id => items.some(i => i.id === id));

    const toggle = (id: string) => {
        const next = closed.includes(id) ? closed.filter(x => x !== id) : [...closed, id];
        localStorage.setItem(collapsedKey(kind), JSON.stringify(next));
        setClosed(next);
    };
    const stopOrganizing = () => { setOrganizing(false); setTicked([]); };

    const remove = (node: Node<T>) => {
        const parent = chainOf(folders, node.folder.parentId).slice(-1)[0];
        const where = parent ? `“${parent.name}”` : 'the top level';
        if (window.confirm(`Delete the folder “${node.folder.name}”? What is inside moves to ${where}. No ${kind} are deleted.`)) {
            useFolderStore.getState().deleteFolder(node.folder.id);
        }
    };

    const row = (list: T[]) => (
        <div className="custom-scrollbar flex overflow-x-auto pb-1">
            {list.map(item => {
                const on = chosen.includes(item.id);
                return (
                    <div key={item.id} data-shelf-item={item.id} className={cn('relative shrink-0', itemClass)}>
                        {render(item)}
                        {plank && <div aria-hidden className={SHELF_PLANK_CLASS} />}
                        {organizing && (
                            <button
                                type="button"
                                aria-pressed={on}
                                aria-label={`${on ? 'Unselect' : 'Select'} ${item.name}`}
                                onClick={() => setTicked(now => (now.includes(item.id) ? now.filter(id => id !== item.id) : [...now, item.id]))}
                                className={cn('absolute inset-1 z-20 flex items-start justify-end rounded-2xl border-4 p-1', on ? 'border-sky-400 bg-sky-400/20' : 'border-dashed border-slate-300 bg-white/10 dark:border-slate-600')}
                            >
                                <span className={cn('flex h-7 w-7 items-center justify-center rounded-lg border-2 shadow', on ? 'border-sky-500 bg-sky-500 text-white' : 'border-slate-300 bg-white')}>
                                    {on && <Check className="h-5 w-5" strokeWidth={4} />}
                                </span>
                            </button>
                        )}
                    </div>
                );
            })}
            {/* Runs the board to the end of the shelf */}
            <div aria-hidden className="relative min-w-0 flex-1 self-stretch">
                <div className={SHELF_PLANK_CLASS} />
            </div>
        </div>
    );

    const shelf = (node: Node<T>, level: number): React.ReactNode => {
        if (filtering && node.count === 0) return null;
        const { folder } = node;
        const open = filtering || !closed.includes(folder.id);
        return (
            <section key={folder.id} aria-label={`Folder ${folder.name}`} className={cn(level > 0 && 'ml-2 border-l-4 border-amber-200 pl-2 dark:border-amber-900/50 sm:ml-4 sm:pl-3')}>
                <header className="flex items-center gap-1">
                    <button type="button" onClick={() => toggle(folder.id)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 text-left">
                        {open ? <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />}
                        <FolderIcon className="h-5 w-5 shrink-0 fill-amber-300 text-amber-500" />
                        <span className={cn('min-w-0 truncate font-black text-slate-700 dark:text-slate-100', level ? 'text-sm' : 'text-base')}>{folder.name}</span>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 text-[10px] font-black text-slate-400 dark:bg-slate-800">{node.count}</span>
                    </button>
                    {canHoldSubfolder(folders, folder.id) && (
                        <button type="button" className={tool} onClick={() => setNaming({ parentId: folder.id })} aria-label={`New subfolder in ${folder.name}`} title="New subfolder"><FolderPlus className="h-4 w-4" /></button>
                    )}
                    <button type="button" className={tool} onClick={() => setNaming({ renameId: folder.id, name: folder.name })} aria-label={`Rename ${folder.name}`} title="Rename"><Pencil className="h-4 w-4" /></button>
                    <button type="button" className={tool} onClick={() => useFolderStore.getState().pick({ kind, folderId: folder.id })} aria-label={`Move the folder ${folder.name}`} title="Move folder"><CornerUpRight className="h-4 w-4" /></button>
                    <button type="button" className={cn(tool, 'hover:!text-rose-500')} onClick={() => remove(node)} aria-label={`Delete the folder ${folder.name}`} title="Delete folder"><Trash2 className="h-4 w-4" /></button>
                </header>
                {open && (
                    <div className="space-y-2">
                        {node.items.length > 0 && row(node.items)}
                        {node.count === 0 && node.children.length === 0 && (
                            <p className="rounded-2xl border-2 border-dashed border-slate-200 px-4 py-4 text-xs font-bold text-slate-400 dark:border-slate-700">
                                Empty. Tap the folder label on a {kind === 'books' ? 'book' : 'deck'}, or use Organize, to move things here.
                            </p>
                        )}
                        {node.children.map(child => shelf(child, level + 1))}
                    </div>
                )}
            </section>
        );
    };

    return (
        <div className="space-y-3 rounded-3xl border-2 border-b-4 border-[#E5E5E5] bg-white p-2 dark:border-slate-700 dark:bg-slate-900 sm:p-3">
            <div className="flex flex-wrap items-center gap-2">
                <DuoButton color="green" onClick={() => setNaming({ parentId: null })} className="!px-3 !py-2"><FolderPlus className="h-4 w-4" /> New folder</DuoButton>
                {items.length > 0 && (
                    organizing
                        ? <button type="button" className={cn(quietButton, '!py-2')} onClick={stopOrganizing}>Done</button>
                        : <button type="button" className={cn(quietButton, '!py-2')} onClick={() => setOrganizing(true)}><ListChecks className="h-4 w-4" /> Organize</button>
                )}
                {organizing && (
                    <DuoButton color="blue" disabled={!chosen.length} className="!px-3 !py-2" onClick={() => { useFolderStore.getState().pick({ kind, itemIds: chosen }); setTicked([]); }}>
                        <FolderInput className="h-4 w-4" /> Move {chosen.length || ''}
                    </DuoButton>
                )}
            </div>

            {folders.length === 0 && categorised.moves.length > 0 && !filtering && (
                <div className="space-y-2 rounded-2xl bg-sky-50 p-3 dark:bg-sky-900/20">
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                        Quick start: make {categorised.created.length} folder{categorised.created.length === 1 ? '' : 's'} from your categories ({categorised.created.map(f => f.name).join(', ')}) and file {word(categorised.moves.length)} in them.
                    </p>
                    <button type="button" className={cn(quietButton, '!py-2')} onClick={() => useFolderStore.getState().adoptCategories(kind, items)}>Use my categories</button>
                </div>
            )}

            {roots.map(node => shelf(node, 0))}

            {loose.length > 0 && (
                <section aria-label="Not in a folder">
                    <header className="flex items-center gap-1.5 py-1.5">
                        <Inbox className="h-5 w-5 text-slate-400" />
                        <span className="text-base font-black text-slate-500 dark:text-slate-300">Not in a folder</span>
                        <span className="rounded-full bg-slate-100 px-2 text-[10px] font-black text-slate-400 dark:bg-slate-800">{loose.length}</span>
                    </header>
                    {row(loose)}
                </section>
            )}

            {filtering && items.length === 0 && <p className="py-6 text-center text-sm font-bold text-slate-400">Nothing matches your search.</p>}

            {naming && (
                <FolderNameModal
                    title={'renameId' in naming ? 'Rename folder' : naming.parentId ? 'New subfolder' : 'New folder'}
                    initial={'renameId' in naming ? naming.name : ''}
                    onClose={() => setNaming(null)}
                    onSave={name => {
                        const store = useFolderStore.getState();
                        if ('renameId' in naming) store.renameFolder(naming.renameId, name);
                        else store.createFolder(kind, name, naming.parentId);
                    }}
                />
            )}
        </div>
    );
}
