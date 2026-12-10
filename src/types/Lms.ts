export type LessonStatus = 'not_started' | 'in_progress' | 'completed';

/** What kind of study material a page points to. */
export type MaterialType = 'video' | 'mind_map' | 'flash_cards' | 'quiz';

export interface Course {
    id: string;
    title: string;
    description: string; // HTML rich text
    emoji: string;
    color: string; // hex accent
    category: string; // free-text label used for filter chips
    bookmarkLessonId?: string | null; // lesson (page) the reader bookmarked in this book
    pinned?: boolean; // manually pinned to the Reading area (stays until unpinned)
    lastReadAt?: string | null; // ISO: last time a lesson in this book was worked on — drives the automatic pin rotation
    unpinnedAt?: string | null; // ISO: when it was last unpinned — sends it to the back of the rotation
    createdAt: string; // ISO String
    updatedAt: string; // ISO String
}

export interface Lesson {
    id: string;
    courseId: string;
    title: string; // HTML rich text
    content: string; // HTML rich text
    resourceUrl: string; // Gemini NotebookLM share link
    materialType?: MaterialType | null;
    status: LessonStatus;
    order: number;
    createdAt: string; // ISO String
    updatedAt: string; // ISO String
}
