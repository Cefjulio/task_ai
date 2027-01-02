import { create } from 'zustand';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/services/supabase/supabaseClient';
import { type Folder, type Placements, type ShelfKind, fromCategories, removalPlan } from '@/components/folders/folderLogic';

export type FolderStatus = 'loading' | 'ready' | 'needs-setup' | 'error';

/** What the "Move to folder" window is moving. */
export type Picking = { kind: ShelfKind } & ({ itemIds: string[] } | { folderId: string });

interface FolderState {
    status: FolderStatus;
    folders: Folder[];
    placements: Placements;
    picking: Picking | null;

    load: () => Promise<void>;
    createFolder: (kind: ShelfKind, name: string, parentId: string | null) => Folder;
    renameFolder: (id: string, name: string) => void;
    moveFolder: (id: string, parentId: string | null) => void;
    deleteFolder: (id: string) => void;
    /** null takes them out of their folder. */
    moveItems: (itemIds: string[], folderId: string | null) => void;
    adoptCategories: (kind: ShelfKind, items: { id: string; category: string }[]) => void;
    pick: (picking: Picking | null) => void;
}

const TABLE = 'library_folders';
const PAGE = 1000; // Supabase returns at most this many rows per request

// Writes run one after another, so a slow older save can never land on top of a newer one
let queue: Promise<unknown> = Promise.resolve();
let pending = 0;
let writes = 0;

const now = () => new Date().toISOString();
const folderRow = (folder: Folder) => ({ key: `folder:${folder.id}`, data: folder, updated_at: now() });
const itemRow = (itemId: string, folderId: string) => ({ key: `item:${itemId}`, data: { itemId, folderId }, updated_at: now() });

export const useFolderStore = create<FolderState>((set, get) => {
    const write = (run: () => PromiseLike<{ error: { message: string } | null }>) => {
        pending += 1;
        writes += 1;
        const result = queue.then(async () => {
            try {
                const { error } = await run();
                if (error) throw new Error(error.message);
                return true;
            } catch (e) {
                console.error('Folder save failed', e);
                toast.error('Couldn’t save that folder change. Check your connection and try again.', { id: 'folder-save' });
                return false;
            } finally {
                pending -= 1;
            }
        });
        queue = result;
        // After a failure, show what is really saved
        void result.then(ok => { if (!ok && pending === 0) void get().load(); });
    };

    const save = (rows: ReturnType<typeof folderRow | typeof itemRow>[]) => {
        if (rows.length) write(() => supabase.from(TABLE).upsert(rows));
    };
    const drop = (key: string) => write(() => supabase.from(TABLE).delete().eq('key', key));

    return {
        status: 'loading',
        folders: [],
        placements: {},
        picking: null,

        load: async () => {
            if (pending > 0) return;
            const before = writes;
            const rows: any[] = [];
            for (let from = 0; ; from += PAGE) {
                const { data, error } = await supabase.from(TABLE).select('key, data').order('key').range(from, from + PAGE - 1);
                if (error) {
                    const missing = error.code === '42P01' || error.code === 'PGRST205' || /library_folders.*(not exist|schema cache)|could not find the table/i.test(error.message ?? '');
                    if (missing) set({ status: 'needs-setup' });
                    else if (get().status !== 'ready') set({ status: 'error' });
                    return;
                }
                rows.push(...(data ?? []));
                if ((data ?? []).length < PAGE) break;
            }
            // Something was saved while we were reading: what we just read may already be old
            if (pending > 0 || writes !== before) return;
            const folders: Folder[] = [];
            const placements: Placements = {};
            for (const row of rows) {
                if (String(row.key).startsWith('folder:')) folders.push(row.data);
                else if (String(row.key).startsWith('item:')) placements[row.data.itemId] = row.data.folderId;
            }
            set({ status: 'ready', folders, placements });
        },

        createFolder: (kind, name, parentId) => {
            const folder: Folder = { id: uuidv4(), kind, name: name.trim(), parentId, createdAt: now() };
            set({ folders: [...get().folders, folder] });
            save([folderRow(folder)]);
            return folder;
        },

        renameFolder: (id, name) => {
            const folder = get().folders.find(f => f.id === id);
            if (!folder || !name.trim()) return;
            const next = { ...folder, name: name.trim() };
            set({ folders: get().folders.map(f => (f.id === id ? next : f)) });
            save([folderRow(next)]);
        },

        moveFolder: (id, parentId) => {
            const folder = get().folders.find(f => f.id === id);
            if (!folder || folder.parentId === parentId) return;
            const next = { ...folder, parentId };
            set({ folders: get().folders.map(f => (f.id === id ? next : f)) });
            save([folderRow(next)]);
        },

        deleteFolder: id => {
            const { folders, placements } = get();
            const plan = removalPlan(folders, placements, id);
            const moved = new Map(plan.subfolders.map(f => [f.id, f]));
            set({ folders: folders.filter(f => f.id !== id).map(f => moved.get(f.id) ?? f) });
            // Move what is inside first, so nothing is ever left pointing at a folder that is gone
            save(plan.subfolders.map(folderRow));
            get().moveItems(plan.itemIds, plan.parentId);
            drop(`folder:${id}`);
        },

        moveItems: (itemIds, folderId) => {
            const placements = { ...get().placements };
            for (const id of itemIds) {
                if (folderId) placements[id] = folderId;
                else delete placements[id];
            }
            set({ placements });
            if (folderId) save(itemIds.map(id => itemRow(id, folderId)));
            else itemIds.forEach(id => drop(`item:${id}`));
        },

        adoptCategories: (kind, items) => {
            const { folders, placements } = get();
            const plan = fromCategories(kind, items, folders, placements, name => ({ id: uuidv4(), kind, name, parentId: null, createdAt: now() }));
            if (!plan.moves.length) return;
            set({
                folders: [...folders, ...plan.created],
                placements: { ...placements, ...Object.fromEntries(plan.moves.map(m => [m.itemId, m.folderId])) },
            });
            save(plan.created.map(folderRow));
            save(plan.moves.map(m => itemRow(m.itemId, m.folderId)));
        },

        pick: picking => set({ picking }),
    };
});

void useFolderStore.getState().load();

// Pick up changes made on another device when you come back to this one
if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => void useFolderStore.getState().load());
}
