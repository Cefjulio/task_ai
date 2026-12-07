import type { Course, Lesson } from '../../types/Lms';

/**
 * The Reading area = every manually pinned book + ONE automatic pick from the books that aren't pinned.
 *
 * The automatic pick is whichever eligible book has gone the longest without being read, so it is derived
 * rather than stored: reading it stamps `lastReadAt`, which moves it to the back of the line and the next
 * book steps in by itself — on every device.
 */

const time = (iso?: string | null): number => {
    if (!iso) return NaN;
    const t = new Date(iso).getTime();
    return Number.isFinite(t) ? t : NaN;
};

/** An unpinned book can be picked automatically if it has pages and there is still something left to read. */
export const isAutoEligible = (course: Course, lessons: Lesson[]): boolean => {
    if (course.pinned) return false;
    const mine = lessons.filter(l => l.courseId === course.id);
    return mine.length > 0 && mine.some(l => l.status !== 'completed');
};

/**
 * Rotation order (first = picked next):
 *  1. Books never read go first (oldest created first).
 *  2. Then by how long ago the book was last read (or last sent back to the shelf, whichever is later).
 */
export const rotationKey = (course: Course): { never: boolean; at: number } => {
    const read = time(course.lastReadAt);
    const back = time(course.unpinnedAt);
    const latest = Math.max(Number.isNaN(read) ? -Infinity : read, Number.isNaN(back) ? -Infinity : back);
    if (latest === -Infinity) return { never: true, at: time(course.createdAt) || 0 };
    return { never: false, at: latest };
};

export const compareRotation = (a: Course, b: Course): number => {
    const ka = rotationKey(a);
    const kb = rotationKey(b);
    if (ka.never !== kb.never) return ka.never ? -1 : 1;
    if (ka.at !== kb.at) return ka.at - kb.at;
    return a.id.localeCompare(b.id); // stable tie-break
};

/** Unpinned, eligible books in the order the rotation will take them. */
export const rotationQueue = (courses: Course[], lessons: Lesson[]): Course[] =>
    courses.filter(c => isAutoEligible(c, lessons)).sort(compareRotation);

export interface ReadingSet {
    /** Manually pinned books, most recently read first. */
    pinned: Course[];
    /** The automatic pick (null when nothing is eligible). */
    auto: Course | null;
    /** The book that will replace the automatic pick once it has been read. */
    upNext: Course | null;
}

export const buildReadingSet = (courses: Course[], lessons: Lesson[]): ReadingSet => {
    const pinned = courses
        .filter(c => c.pinned)
        .sort((a, b) => {
            // Recently read on top; never-read books keep their creation order below
            const ra = time(a.lastReadAt);
            const rb = time(b.lastReadAt);
            if (Number.isNaN(ra) && Number.isNaN(rb)) return (time(a.createdAt) || 0) - (time(b.createdAt) || 0);
            if (Number.isNaN(ra)) return 1;
            if (Number.isNaN(rb)) return -1;
            return rb - ra;
        });
    const queue = rotationQueue(courses, lessons);
    return { pinned, auto: queue[0] ?? null, upNext: queue[1] ?? null };
};

/** A title short enough for a toast. */
export const shortTitle = (title: string, max = 38): string =>
    title.length > max ? `${title.slice(0, max - 1).trimEnd()}…` : title;

/** "today", "yesterday", "5 days ago", "3 weeks ago", "2 months ago" … */
export const relativeDays = (iso: string | null | undefined, now: number = Date.now()): string | null => {
    const t = time(iso);
    if (Number.isNaN(t)) return null;
    const startOfDay = (ms: number) => {
        const d = new Date(ms);
        d.setHours(0, 0, 0, 0);
        return d.getTime();
    };
    const days = Math.max(0, Math.round((startOfDay(now) - startOfDay(t)) / 86_400_000));
    if (days === 0) return 'today';
    if (days === 1) return 'yesterday';
    if (days < 14) return `${days} days ago`;
    if (days < 60) return `${Math.round(days / 7)} weeks ago`;
    if (days < 730) return `${Math.round(days / 30)} months ago`;
    return `${Math.round(days / 365)} years ago`;
};
