import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Course, Lesson, LessonStatus } from '../types/Lms';
import { supabaseService } from '../services/storage/supabaseService';
import { supabase } from '../services/supabase/supabaseClient';
import { v4 as uuidv4 } from 'uuid';

interface LmsState {
    courses: Course[];
    lessons: Lesson[];

    addCourse: (course: Omit<Course, 'id' | 'createdAt' | 'updatedAt'>) => void;
    updateCourse: (id: string, updates: Partial<Course>) => void;
    deleteCourse: (id: string) => void;

    /** Adds a page at the end of its book, or right after `afterId` when given. */
    addLesson: (lesson: Omit<Lesson, 'id' | 'createdAt' | 'updatedAt' | 'order' | 'status'>, afterId?: string | null) => void;
    updateLesson: (id: string, updates: Partial<Lesson>) => void;
    deleteLesson: (id: string) => void;
    reorderLesson: (id: string, direction: 'up' | 'down') => void;
    setLessonStatus: (id: string, status: LessonStatus) => void;
    /** Set every lesson in a book to the same status in one update. */
    setAllLessonsStatus: (courseId: string, status: LessonStatus) => void;

    /** Bookmark a lesson in its book (null clears it). Leaves updatedAt alone so the shelf order doesn't shuffle. */
    setBookmark: (courseId: string, lessonId: string | null) => void;

    /**
     * Pin a book to the Reading area (or unpin it). Unpinning sends it to the back of the automatic rotation.
     * Leaves updatedAt alone so the shelf order doesn't shuffle.
     */
    setPinned: (courseId: string, pinned: boolean) => void;
}

/** Working on a lesson counts as reading its book — that is what rotates the automatic pin. */
const stampRead = (courses: Course[], courseIds: Set<string>, at: string): Course[] =>
    courses.map((c) => (courseIds.has(c.id) ? { ...c, lastReadAt: at } : c));

export const useLmsStore = create<LmsState>()(
    persist(
        (set, get) => ({
            courses: [],
            lessons: [],

            addCourse: (courseData) => {
                const now = new Date().toISOString();
                const newCourse: Course = {
                    ...courseData,
                    id: uuidv4(),
                    createdAt: now,
                    updatedAt: now,
                };
                set((state) => ({ courses: [newCourse, ...state.courses] }));
            },

            updateCourse: (id, updates) => {
                set((state) => ({
                    courses: state.courses.map((c) =>
                        c.id === id ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c
                    ),
                }));
            },

            deleteCourse: async (id) => {
                set((state) => ({
                    courses: state.courses.filter((c) => c.id !== id),
                    lessons: state.lessons.filter((l) => l.courseId !== id),
                }));

                const { error: courseError } = await supabase.from('lms_courses').delete().eq('id', id);
                if (courseError) console.error('Error deleting course from Supabase:', courseError);

                const { error: lessonError } = await supabase.from('lms_lessons').delete().eq('course_id', id);
                if (lessonError) console.error('Error deleting course lessons from Supabase:', lessonError);
            },

            addLesson: (lessonData, afterId) => {
                const now = new Date().toISOString();
                // Page order with the new page slotted in, then renumbered 0..n-1
                const siblings = get().lessons
                    .filter((l) => l.courseId === lessonData.courseId)
                    .sort((a, b) => a.order - b.order);
                const afterIndex = afterId ? siblings.findIndex((l) => l.id === afterId) : -1;
                const at = afterIndex >= 0 ? afterIndex + 1 : siblings.length;

                const id = uuidv4();
                const newLesson: Lesson = {
                    ...lessonData,
                    id,
                    status: 'not_started',
                    order: 0,
                    createdAt: now,
                    updatedAt: now,
                };
                const ordered = [...siblings.slice(0, at), newLesson, ...siblings.slice(at)];
                const orderById = new Map(ordered.map((l, i) => [l.id, i]));

                set((state) => ({
                    lessons: [...state.lessons, newLesson].map((l) => {
                        const order = orderById.get(l.id);
                        return order === undefined || order === l.order ? l : { ...l, order };
                    }),
                }));
            },

            updateLesson: (id, updates) => {
                set((state) => ({
                    lessons: state.lessons.map((l) =>
                        l.id === id ? { ...l, ...updates, updatedAt: new Date().toISOString() } : l
                    ),
                }));
            },

            deleteLesson: async (id) => {
                set((state) => ({
                    lessons: state.lessons.filter((l) => l.id !== id),
                    courses: state.courses.map((c) => (c.bookmarkLessonId === id ? { ...c, bookmarkLessonId: null } : c)),
                }));
                const { error } = await supabase.from('lms_lessons').delete().eq('id', id);
                if (error) console.error('Error deleting lesson from Supabase:', error);
            },

            reorderLesson: (id, direction) => {
                set((state) => {
                    const lesson = state.lessons.find((l) => l.id === id);
                    if (!lesson) return state;

                    const siblings = state.lessons
                        .filter((l) => l.courseId === lesson.courseId)
                        .sort((a, b) => a.order - b.order);

                    const index = siblings.findIndex((l) => l.id === id);
                    const swapIndex = direction === 'up' ? index - 1 : index + 1;
                    if (swapIndex < 0 || swapIndex >= siblings.length) return state;

                    const other = siblings[swapIndex];
                    const now = new Date().toISOString();

                    return {
                        lessons: state.lessons.map((l) => {
                            if (l.id === lesson.id) return { ...l, order: other.order, updatedAt: now };
                            if (l.id === other.id) return { ...l, order: lesson.order, updatedAt: now };
                            return l;
                        }),
                    };
                });
            },

            setBookmark: (courseId, lessonId) => {
                set((state) => ({
                    courses: state.courses.map((c) => (c.id === courseId ? { ...c, bookmarkLessonId: lessonId } : c)),
                }));
            },

            setPinned: (courseId, pinned) => {
                const now = new Date().toISOString();
                set((state) => ({
                    courses: state.courses.map((c) =>
                        c.id === courseId
                            ? { ...c, pinned, unpinnedAt: pinned ? c.unpinnedAt ?? null : now }
                            : c
                    ),
                }));
            },

            setAllLessonsStatus: (courseId, status) => {
                const now = new Date().toISOString();
                set((state) => ({
                    lessons: state.lessons.map((l) =>
                        l.courseId === courseId && l.status !== status ? { ...l, status, updatedAt: now } : l
                    ),
                    courses: status === 'not_started' ? state.courses : stampRead(state.courses, new Set([courseId]), now),
                }));
            },

            setLessonStatus: (id, status) => {
                const now = new Date().toISOString();
                set((state) => {
                    const lesson = state.lessons.find((l) => l.id === id);
                    return {
                        lessons: state.lessons.map((l) => (l.id === id ? { ...l, status, updatedAt: now } : l)),
                        courses:
                            lesson && status !== 'not_started'
                                ? stampRead(state.courses, new Set([lesson.courseId]), now)
                                : state.courses,
                    };
                });
            },
        }),
        {
            name: 'todo-ai-lms-storage',
            storage: supabaseService as any,
            partialize: (state) => ({
                courses: state.courses,
                lessons: state.lessons,
            }),
        }
    )
);
