/**
 * Spotting cards that repeat each other, by the words on the front.
 *
 * A "[heading]" before the words is ignored. A "[note]" or "(note)" after them says which form or
 * meaning is asked, so "speak [Past]" and "speak [Participle]" are different cards. Field names such
 * as "Verb:" are ignored too.
 */

export type Likeness = 'same' | 'similar';

export interface Sides {
    front: string;
    back: string;
}

interface Shape {
    words: string[];
    note: string;
    /** Picture sources on the front */
    images: string;
    back: Set<string>;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const linesOf = (html: string) =>
    html
        .replace(/<\/(p|li|h\d|div|pre|blockquote)>|<br\s*\/?>/gi, '\n')
        .replace(/<[^>]*>/g, '')
        .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, name: string) => {
            if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? whole;
            const hex = name[1].toLowerCase() === 'x';
            return String.fromCodePoint(parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10));
        })
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean);

/** Words without capitals, accents or punctuation. Emojis and maths signs count. */
const wordsOf = (text: string): string[] =>
    text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}\p{Sm}\p{Extended_Pictographic}]+/gu) ?? [];

const FILLERS = new Set(['to', 'a', 'an', 'the']);
const NOTES = /\[[^\]]*\]|\([^)]*\)/g;

export function shapeOf({ front, back }: Sides): Shape {
    let lines = linesOf(front);
    // A card written as fields ("Level: … Question: …"): the question is what is being asked
    const question = lines.filter(l => /^question\s*:/i.test(l));
    if (question.length) lines = [...lines.filter(l => /^passage[\w ]*:/i.test(l) && !/:\s*n\/a$/i.test(l)), ...question];

    const text = lines.join('\n').replace(/^\s*(\[[^\]]*\]\s*)+(?=\S)/, '');
    let core = text.replace(NOTES, ' ');
    let note = wordsOf((text.match(NOTES) ?? []).join(' ')).join(' ');
    if (!wordsOf(core).length) { // nothing but brackets: they are the words
        core = text;
        note = '';
    }
    let words = wordsOf(core.replace(/^[ \t]*\p{L}[\p{L}_ ]{1,30}:[ \t]*(?=\S)/gmu, ''));
    if (words.length > 1 && FILLERS.has(words[0])) words = words.slice(1);

    return {
        words,
        note,
        images: [...front.matchAll(/<img[^>]+src="([^"]+)"/gi)].map(m => m[1]).sort().join(' '),
        back: new Set(wordsOf(linesOf(back).join(' '))),
    };
}

const shared = (a: Set<string>, b: Set<string>) => [...a].filter(word => b.has(word)).length;
const overlap = (a: Set<string>, b: Set<string>) => {
    const both = shared(a, b);
    return both ? both / (a.size + b.size - both) : 0;
};

/** Letters to add, drop, change or swap to get from one word to the other. */
function distance(a: string, b: string): number {
    const table = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) table[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const change = a[i - 1] === b[j - 1] ? 0 : 1;
            table[i][j] = Math.min(table[i - 1][j] + 1, table[i][j - 1] + 1, table[i - 1][j - 1] + change);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) table[i][j] = Math.min(table[i][j], table[i - 2][j - 2] + 1);
        }
    }
    return table[a.length][b.length];
}

export function compare(a: Shape, b: Shape): Likeness | null {
    if (a.images && b.images && a.images !== b.images) return null; // different pictures, different question
    if (!a.words.length || !b.words.length) {
        return !a.words.length && !b.words.length && a.images && a.images === b.images ? 'same' : null;
    }
    if (a.note && b.note && a.note !== b.note) return null;
    if (a.words.join(' ') === b.words.join(' ')) return a.note === b.note && !a.images === !b.images ? 'same' : 'similar';

    const answers = overlap(a.back, b.back) >= 0.6;

    // A slip of the keyboard in one word
    if (a.words.length === b.words.length) {
        const differing = a.words.map((_, i) => i).filter(i => a.words[i] !== b.words[i]);
        if (differing.length === 1) {
            const [x, y] = [a.words[differing[0]], b.words[differing[0]]];
            const length = Math.max(x.length, y.length);
            const slips = Math.abs(x.length - y.length) <= 2 ? distance(x, y) : 9;
            // An extra letter at one end usually makes another word ("close", "closet"), not a typo
            const [small, big] = x.length < y.length ? [x, y] : [y, x];
            const atAnEnd = big.length === small.length + 1 && (big.startsWith(small) || big.endsWith(small));
            const slip = slips === 1 && (answers ? length >= 4 : length >= 6 && !atAnEnd);
            if (slip || (slips === 2 && length >= 10)) return 'similar';
        }
    }

    const [short, long] = a.words.length <= b.words.length ? [a.words, b.words] : [b.words, a.words];
    const left = [...long];
    const contained = short.every(word => {
        const at = left.indexOf(word);
        if (at >= 0) left.splice(at, 1);
        return at >= 0;
    });
    // Words swapped for other words make a different question, however many stay the same
    if (!contained) return null;
    if (left.length === 0) return 'similar'; // the same words in another order
    if (short.length >= 5 && short.length / long.length >= 0.8) return 'similar';
    // One word more or less, and much the same answer
    if (answers && left.length === 1) return 'similar';
    return null;
}

export interface Match<T> {
    card: T;
    likeness: Likeness;
}

/** Cards arranged so that look-alikes are found without reading every card each time. */
export function indexCards<T extends Sides & { id: string }>(cards: T[]) {
    const entries: { card: T; shape: Shape }[] = [];
    const buckets = new Map<string, number[]>();
    const put = (key: string, at: number) => {
        const bucket = buckets.get(key);
        if (bucket) bucket.push(at);
        else buckets.set(key, [at]);
    };
    const ends = (words: string[]) => {
        const text = words.join(' ');
        return [`start:${words.length}:${text.slice(0, 2)}`, `end:${words.length}:${text.slice(-2)}`];
    };

    const add = (card: T) => {
        const shape = shapeOf(card);
        const at = entries.push({ card, shape }) - 1;
        if (!shape.words.length) {
            if (shape.images) put(`picture:${shape.images}`, at);
            return;
        }
        new Set(shape.words).forEach(word => put(`word:${word}`, at));
        ends(shape.words).forEach(key => put(key, at));
    };
    cards.forEach(add);

    const matches = (sides: Sides, skipId?: string): Match<T>[] => {
        const shape = shapeOf(sides);
        const size = (word: string) => buckets.get(`word:${word}`)?.length ?? 0;
        const rarest = [...new Set(shape.words)].filter(size).sort((a, b) => size(a) - size(b)).slice(0, 3);
        const keys = shape.words.length
            ? [...rarest.map(word => `word:${word}`), ...ends(shape.words)]
            : [`picture:${shape.images}`];
        const candidates = new Set(keys.flatMap(key => buckets.get(key) ?? []));

        const found: (Match<T> & { at: number })[] = [];
        for (const at of candidates) {
            const { card, shape: other } = entries[at];
            const likeness = card.id !== skipId ? compare(shape, other) : null;
            if (likeness) found.push({ card, likeness, at });
        }
        return found
            .sort((a, b) => Number(b.likeness === 'same') - Number(a.likeness === 'same') || a.at - b.at)
            .map(({ card, likeness }) => ({ card, likeness }));
    };

    return { add, matches };
}

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

export interface DuplicatePair<T> {
    key: string;
    first: T;
    second: T;
    likeness: Likeness;
}

/** Every pair of cards that look alike, except those you have said to keep. */
export function findPairs<T extends Sides & { id: string }>(cards: T[], kept: string[]): DuplicatePair<T>[] {
    const index = indexCards(cards);
    const skip = new Set(kept);
    const order = new Map(cards.map((c, i) => [c.id, i]));
    const pairs = new Map<string, DuplicatePair<T>>();
    for (const card of cards) {
        for (const match of index.matches(card, card.id)) {
            const key = pairKey(card.id, match.card.id);
            if (skip.has(key) || pairs.has(key)) continue;
            const [first, second] = order.get(card.id)! < order.get(match.card.id)! ? [card, match.card] : [match.card, card];
            pairs.set(key, { key, first, second, likeness: match.likeness });
        }
    }
    return [...pairs.values()].sort((a, b) => Number(b.likeness === 'same') - Number(a.likeness === 'same') || order.get(a.first.id)! - order.get(b.first.id)!);
}

export interface Checked<T> {
    likeness: Likeness | null;
    /** The card of yours it repeats or resembles; null when it only repeats an earlier row of the file */
    existing: T | null;
}

/** Looks each card about to be imported up among yours, and among the rows before it. */
export function checkImport<T extends Sides & { id: string; deckId: string }>(incoming: Sides[], cards: T[], deckId: string): Checked<T>[] {
    const yours = indexCards(cards);
    const file = indexCards<Sides & { id: string }>([]);
    const taken = new Set<string>();

    return incoming.map((sides, row) => {
        const found = yours.matches(sides);
        const earlier = file.matches(sides);
        file.add({ ...sides, id: `row-${row}` });

        const same = found.filter(m => m.likeness === 'same' && !taken.has(m.card.id));
        const target = same.find(m => m.card.deckId === deckId) ?? same[0];
        if (target) {
            taken.add(target.card.id);
            return { likeness: 'same' as const, existing: target.card };
        }
        if (earlier.some(m => m.likeness === 'same') || found.some(m => m.likeness === 'same')) return { likeness: 'same' as const, existing: null };
        if (found.length || earlier.length) return { likeness: 'similar' as const, existing: found[0]?.card ?? null };
        return { likeness: null, existing: null };
    });
}
