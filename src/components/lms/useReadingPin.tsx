import { useCallback } from 'react';
import toast from 'react-hot-toast';
import { Course } from '@/types/Lms';
import { useLmsStore } from '@/store/lmsStore';
import { pinFx, unpinFx } from '@/utils/readingFx';
import { shortTitle } from './readingQueue';

/**
 * One place for pin / unpin, so the shelf, the Reading area and the open book all feel the same:
 * the change, the sound + sparkle, and a toast (with Undo when you unpin).
 */
export function useReadingPin() {
    const setPinned = useLmsStore(s => s.setPinned);

    return useCallback(
        (course: Course, origin?: Element | null) => {
            if (course.pinned) {
                setPinned(course.id, false);
                unpinFx(origin);
                toast(
                    (t) => (
                        <span className="flex items-center gap-3 text-sm font-bold">
                            <span>“{shortTitle(course.title)}” is back on the shelf</span>
                            <button
                                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-[#1899D6] hover:bg-slate-200"
                                onClick={() => {
                                    toast.dismiss(t.id);
                                    setPinned(course.id, true);
                                    pinFx(null);
                                }}
                            >
                                Undo
                            </button>
                        </span>
                    ),
                    { icon: '📚', duration: 5000 }
                );
            } else {
                setPinned(course.id, true);
                pinFx(origin);
                toast.success(`“${shortTitle(course.title)}” pinned to Reading`, { icon: '📌' });
            }
        },
        [setPinned]
    );
}
