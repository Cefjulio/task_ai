export type CardStatus = 'new' | 'known' | 'partial' | 'unknown';
/** What you can answer after seeing a card. */
export type CardMark = Exclude<CardStatus, 'new'>;

export interface Flashcard {
    id: string;
    deckId: string;
    /** Rich text (HTML), may hold images and emojis. */
    front: string;
    back: string;
    /** Optional full explanation of the answer (HTML), opened from a button on the back of the card. */
    explanation?: string;
    status: CardStatus;
    /** How many times in a row it has been "Known" on different days; sets the next review gap. */
    level: number;
    /** Day (YYYY-MM-DD) it should be reviewed again; null until it has been studied. */
    due: string | null;
    lastReviewed: string | null;
    order: number;
    createdAt: string;
}

export interface Deck {
    id: string;
    /** Rich text. */
    title: string;
    description: string;
    /** Plain text so filtering is reliable. */
    category: string;
    tags: string[];
    coverUrl: string;
    /** Shown on the cover when there is no picture. */
    emoji: string;
    /** Name of a colour in the Duo palette. */
    color: string;
    createdAt: string;
    lastPlayedAt: string | null;
}

export type StudyFilter = 'all' | 'partial' | 'unknown';

/** A hand of cards being studied, saved so you can continue later (on any device). */
export interface StudySession {
    /** "deck:<id>", "rescue" or "review". */
    key: string;
    queue: string[];
    /** How many cards of the queue have been answered. */
    done: number;
    /** A group just ended and its memory match hasn't been played yet. */
    matchPending: boolean;
    reverse: boolean;
    startedAt: string;
}

export interface StudyStats {
    /** Cards to answer per day to keep the streak. */
    goal: number;
    /** Day → cards answered. */
    days: Record<string, number>;
    /** Day the Rescue Deck was last played (for the daily pop-up). */
    rescueDoneOn: string | null;
    /** The day the whole Rescue / Review hand was last finished: nothing more is dealt until the next day. */
    clearedOn?: { rescue?: string; review?: string };
}
