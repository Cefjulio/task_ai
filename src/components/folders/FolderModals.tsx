import React, { useState } from 'react';
import { Check, Folder as FolderIcon, FolderPlus, Inbox } from 'lucide-react';
import { cn } from '@/components/ui/Button';
import { useFolderStore, type Picking } from '@/store/folderStore';
import { DuoButton, FlashModal, fieldLabel, quietButton, textField } from '@/components/flashcards/ui';
import { buildTree, canHoldSubfolder, canMoveFolder, type Node, type ShelfKind } from './folderLogic';

/** Asks for a folder's name, for a new folder or to rename one. */
export const FolderNameModal: React.FC<{ title: string; initial?: string; onSave: (name: string) => void; onClose: () => void }> = ({ title, initial = '', onSave, onClose }) => {
    const [name, setName] = useState(initial);
    const submit = () => {
        if (!name.trim()) return;
        onSave(name);
        onClose();
    };
    return (
        <FlashModal
            title={title}
            onClose={onClose}
            footer={
                <>
                    <button type="button" className={quietButton} onClick={onClose}>Cancel</button>
                    <DuoButton color="green" onClick={submit} disabled={!name.trim()}>Save</DuoButton>
                </>
            }
        >
            <div>
                <label className={fieldLabel} htmlFor="folder-name">Folder name</label>
                <input id="folder-name" autoFocus className={textField} value={name} maxLength={60} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') submit(); }} />
            </div>
        </FlashModal>
    );
};

const Picker: React.FC<{ picking: Picking; onClose: () => void }> = ({ picking, onClose }) => {
    const { kind } = picking;
    const all = useFolderStore(s => s.folders);
    const placements = useFolderStore(s => s.placements);
    const [naming, setNaming] = useState<{ parentId: string | null } | null>(null);
    const folders = all.filter(f => f.kind === kind);
    const { roots } = buildTree<{ id: string; name: string }>(folders, [], {});

    const movingFolder = 'folderId' in picking ? folders.find(f => f.id === picking.folderId) : undefined;
    // Where everything being moved already is (undefined when they are in different places)
    const places = 'itemIds' in picking ? new Set(picking.itemIds.map(id => (folders.some(f => f.id === placements[id]) ? placements[id] : null))) : new Set([movingFolder?.parentId ?? null]);
    const current = places.size === 1 ? [...places][0] : undefined;
    const allowed = (id: string | null) => !movingFolder || canMoveFolder(folders, movingFolder.id, id);

    const choose = (folderId: string | null) => {
        const store = useFolderStore.getState();
        if ('itemIds' in picking) store.moveItems(picking.itemIds, folderId);
        else store.moveFolder(picking.folderId, folderId);
        onClose();
    };

    const option = (id: string | null, label: string, level: number, icon: React.ReactNode) => (
        <li key={id ?? 'none'} className="flex items-center gap-1" style={{ paddingLeft: level * 18 }}>
            <button
                type="button"
                disabled={!allowed(id)}
                aria-current={current === id}
                onClick={() => choose(id)}
                className={cn('flex min-w-0 flex-1 items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-left text-sm font-extrabold disabled:opacity-35', current === id ? 'border-sky-400 bg-sky-50 text-sky-600 dark:bg-sky-900/30 dark:text-sky-300' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300')}
            >
                {icon}
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {current === id && <Check className="h-4 w-4 shrink-0" />}
            </button>
            {id && !movingFolder && canHoldSubfolder(folders, id) && (
                <button type="button" onClick={() => setNaming({ parentId: id })} aria-label={`New folder inside ${label}`} title="New folder inside" className="shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <FolderPlus className="h-4 w-4" />
                </button>
            )}
        </li>
    );
    const branch = (node: Node<unknown>, level: number): React.ReactNode[] => [
        option(node.folder.id, node.folder.name, level, <FolderIcon className="h-4 w-4 shrink-0 text-amber-500" />),
        ...node.children.flatMap(child => branch(child, level + 1)),
    ];

    const count = 'itemIds' in picking ? picking.itemIds.length : 1;
    return (
        <FlashModal
            title={movingFolder ? `Move “${movingFolder.name}”` : count > 1 ? `Move ${count} ${kind}` : 'Move to folder'}
            onClose={onClose}
            footer={<button type="button" className={quietButton} onClick={onClose}>Cancel</button>}
        >
            <ul className="space-y-1.5">
                {option(null, movingFolder ? 'Top level' : 'Not in a folder', 0, <Inbox className="h-4 w-4 shrink-0 text-slate-400" />)}
                {roots.flatMap(node => branch(node, 0))}
            </ul>
            {!movingFolder && (
                <button type="button" className={cn(quietButton, 'w-full')} onClick={() => setNaming({ parentId: null })}>
                    <FolderPlus className="h-4 w-4" /> New folder
                </button>
            )}
            {naming && (
                <FolderNameModal
                    title="New folder"
                    onClose={() => setNaming(null)}
                    // Making a folder here is how you say "put it there"
                    onSave={name => choose(useFolderStore.getState().createFolder(kind, name, naming.parentId).id)}
                />
            )}
        </FlashModal>
    );
};

/** Shows the "Move to folder" window whenever something asks for it. One per page. */
export const FolderPickerHost: React.FC<{ kind: ShelfKind }> = ({ kind }) => {
    const picking = useFolderStore(s => s.picking);
    const pick = useFolderStore(s => s.pick);
    return picking?.kind === kind ? <Picker picking={picking} onClose={() => pick(null)} /> : null;
};
