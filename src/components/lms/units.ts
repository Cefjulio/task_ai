import { Lesson } from '@/types/Lms';

/** Lessons per unit in the course map. */
export const UNIT_SIZE = 5;

export interface Unit {
    /** 1-based unit number. */
    number: number;
    /** 1-based page number of this unit's first lesson. */
    firstPage: number;
    lessons: Lesson[];
}

/** Splits a book's lessons (already in page order) into consecutive units. */
export function groupIntoUnits(sorted: Lesson[], size: number = UNIT_SIZE): Unit[] {
    const units: Unit[] = [];
    for (let i = 0; i < sorted.length; i += size) {
        units.push({ number: units.length + 1, firstPage: i + 1, lessons: sorted.slice(i, i + size) });
    }
    return units;
}
