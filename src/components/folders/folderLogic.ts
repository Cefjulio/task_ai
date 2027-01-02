/** Folders for books and decks. Books and decks each have their own tree. */

export type ShelfKind = 'books' | 'decks';

export interface Folder {
    id: string;
    kind: ShelfKind;
    name: string;
    parentId: string | null;
    createdAt: string;
}

/** Which folder each book or deck sits in (by item id). Items not listed are loose. */
export type Placements = Record<string, string>;

/** Folder → subfolder → sub-subfolder. Deeper gets cramped on a phone. */
export const MAX_DEPTH = 3;

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
/** "Part 2" before "Part 10". */
export const byName = (a: string, b: string) => collator.compare(a, b);

/** The folder and those above it, outermost first. Stops if the chain ever loops. */
export function chainOf(folders: Folder[], id: string | null | undefined): Folder[] {
    const byId = new Map(folders.map(f => [f.id, f]));
    const chain: Folder[] = [];
    const seen = new Set<string>();
    for (let folder = id ? byId.get(id) : undefined; folder && !seen.has(folder.id); folder = folder.parentId ? byId.get(folder.parentId) : undefined) {
        seen.add(folder.id);
        chain.unshift(folder);
    }
    return chain;
}

export const depthOf = (folders: Folder[], id: string | null) => chainOf(folders, id).length;

/** How many levels the folder takes up, itself included. */
export function heightOf(folders: Folder[], id: string, seen = new Set<string>()): number {
    seen.add(id);
    const below = folders.filter(f => f.parentId === id && !seen.has(f.id)).map(f => heightOf(folders, f.id, seen));
    return 1 + Math.max(0, ...below);
}

export const canHoldSubfolder = (folders: Folder[], id: string | null) => depthOf(folders, id) < MAX_DEPTH;

/** A folder can't go inside itself or its own subfolders, nor push anything past the deepest level. */
export function canMoveFolder(folders: Folder[], id: string, parentId: string | null): boolean {
    if (parentId && chainOf(folders, parentId).some(f => f.id === id)) return false;
    return depthOf(folders, parentId) + heightOf(folders, id) <= MAX_DEPTH;
}

export interface Node<T> {
    folder: Folder;
    items: T[];
    children: Node<T>[];
    /** Items in this folder and all its subfolders */
    count: number;
}

export function buildTree<T extends { id: string; name: string }>(folders: Folder[], items: T[], placements: Placements): { roots: Node<T>[]; loose: T[] } {
    const nodes = new Map<string, Node<T>>(folders.map(folder => [folder.id, { folder, items: [], children: [], count: 0 }]));
    const loose: T[] = [];
    for (const item of [...items].sort((a, b) => byName(a.name, b.name))) {
        const node = nodes.get(placements[item.id]);
        if (node) node.items.push(item);
        else loose.push(item);
    }

    const roots: Node<T>[] = [];
    for (const node of [...nodes.values()].sort((a, b) => byName(a.folder.name, b.folder.name))) {
        const chain = chainOf(folders, node.folder.id);
        // A missing parent, or two folders moved into each other on two devices: show it at the top
        const looped = chain[0]?.parentId && chain.some(f => f.id === chain[0].parentId);
        const parent = !looped && node.folder.parentId ? nodes.get(node.folder.parentId) : undefined;
        if (parent) parent.children.push(node);
        else roots.push(node);
    }

    const tally = (node: Node<T>): number => (node.count = node.items.length + node.children.reduce((sum, child) => sum + tally(child), 0));
    roots.forEach(tally);
    return { roots, loose };
}

/** Deleting a folder deletes nothing else: its subfolders and items move up a level. */
export function removalPlan(folders: Folder[], placements: Placements, id: string) {
    const gone = folders.find(f => f.id === id);
    const parentId = gone?.parentId && folders.some(f => f.id === gone.parentId) ? gone.parentId : null;
    return {
        parentId,
        subfolders: folders.filter(f => f.parentId === id).map(f => ({ ...f, parentId })),
        itemIds: Object.keys(placements).filter(item => placements[item] === id),
    };
}

/**
 * A folder for each category in use, holding its loose items. A top folder that already has the name
 * is reused. Items already in a folder stay where they are.
 */
export function fromCategories(
    kind: ShelfKind,
    items: { id: string; category: string }[],
    folders: Folder[],
    placements: Placements,
    makeFolder: (name: string) => Folder,
) {
    const known = new Set(folders.map(f => f.id));
    const byLabel = new Map(folders.filter(f => f.kind === kind && !f.parentId).map(f => [f.name.trim().toLowerCase(), f]));
    const created: Folder[] = [];
    const moves: { itemId: string; folderId: string }[] = [];
    for (const item of items) {
        const label = item.category.trim();
        if (!label || known.has(placements[item.id])) continue;
        let folder = byLabel.get(label.toLowerCase());
        if (!folder) {
            folder = makeFolder(label);
            byLabel.set(label.toLowerCase(), folder);
            created.push(folder);
        }
        moves.push({ itemId: item.id, folderId: folder.id });
    }
    return { created, moves };
}
