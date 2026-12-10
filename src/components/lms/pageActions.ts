import type { Lesson } from '../../types/Lms';

/** What you can do to a single page of a book (reading it is just opening it). */
export interface PageActions {
    edit: (lesson: Lesson) => void;
    addBelow: (lesson: Lesson) => void;
    move: (lesson: Lesson, direction: 'up' | 'down') => void;
    remove: (lesson: Lesson) => void;
}
