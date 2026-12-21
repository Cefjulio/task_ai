/**
 * Matching picture files into cards by their names: "pair1_A.png" is the front and "pair1_B.png" its back.
 * The letter goes last (before the extension), after a "_", "-", "." or space, or straight after a number.
 */

export interface PicturePair<T> {
    /** What the two names share, as typed ("pair1") */
    name: string;
    front: T;
    back: T;
}

export interface PairResult<T> {
    pairs: PicturePair<T>[];
    /** Things worth telling the person: files that were left out, and why */
    problems: string[];
}

const NAME = /^(.+?)(?:[\s_.-]+([ab])|(?<=\d)([ab]))$/i;
const withoutExtension = (name: string) => name.replace(/\.[^./\\]+$/, '').trim();
const naturalOrder = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

export function pairPictures<T extends { name: string }>(files: T[]): PairResult<T> {
    const slots = new Map<string, { name: string; a?: T; b?: T }>();
    const problems: string[] = [];

    for (const file of files) {
        const match = NAME.exec(withoutExtension(file.name));
        if (!match) {
            problems.push(`${file.name}: the name should end in A or B, like pair1_A`);
            continue;
        }
        const name = match[1].trim();
        const side = (match[2] ?? match[3]).toLowerCase() as 'a' | 'b';
        const key = name.toLowerCase();
        const slot = slots.get(key) ?? { name };
        slots.set(key, slot);
        if (slot[side]) problems.push(`${file.name}: there is already a ${side.toUpperCase()} picture for ${name}, so this one was left out`);
        else slot[side] = file;
    }

    const pairs: PicturePair<T>[] = [];
    for (const slot of [...slots.values()].sort((x, y) => naturalOrder.compare(x.name, y.name))) {
        if (slot.a && slot.b) pairs.push({ name: slot.name, front: slot.a, back: slot.b });
        else problems.push(`${slot.name}: no ${slot.a ? 'B' : 'A'} picture, so it was left out`);
    }
    return { pairs, problems };
}
