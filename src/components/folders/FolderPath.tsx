import React from 'react';
import { Folder, FolderPlus } from 'lucide-react';
import { cn } from '@/components/ui/Button';
import { useFolderStore } from '@/store/folderStore';
import { chainOf, type ShelfKind } from './folderLogic';

/**
 * Where a book or deck is filed, in small type. Tapping it moves the item; a loose item offers "Folder"
 * to file it.
 */
export const FolderPath: React.FC<{ kind: ShelfKind; itemId: string; className?: string; compact?: boolean }> = ({ kind, itemId, className, compact }) => {
    const ready = useFolderStore(s => s.status === 'ready');
    const folders = useFolderStore(s => s.folders);
    const folderId = useFolderStore(s => s.placements[itemId]);
    if (!ready) return null;

    const path = chainOf(folders, folderId).map(f => f.name);
    const text = path.join(' › ');
    // On a cover there is only room for the folder it is in and the one above
    const shown = compact && path.length > 2 ? `… › ${path.slice(-2).join(' › ')}` : text;
    return (
        <button
            type="button"
            onClick={e => { e.stopPropagation(); useFolderStore.getState().pick({ kind, itemIds: [itemId] }); }}
            onKeyDown={e => e.stopPropagation()}
            title={path.length ? `In ${text} — tap to move` : 'Put it in a folder'}
            aria-label={path.length ? `In folder ${text}. Move` : 'Put in a folder'}
            className={cn('flex max-w-full items-center gap-1 text-[10px] font-extrabold leading-tight', !path.length && 'opacity-60', className)}
        >
            {path.length ? <Folder className="h-3 w-3 shrink-0" /> : <FolderPlus className="h-3 w-3 shrink-0" />}
            <span className="line-clamp-2 min-w-0 text-left [overflow-wrap:anywhere]">{path.length ? shown : 'Folder'}</span>
        </button>
    );
};
