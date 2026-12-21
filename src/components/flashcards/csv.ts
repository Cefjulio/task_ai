/** Reading a CSV of cards. Columns: front, back, front_image, back_image (the last two optional). */

export interface CsvCard {
    front: string;
    back: string;
    frontImage: string;
    backImage: string;
    explanation: string;
    explanationImage: string;
}

export const CSV_TEMPLATE = [
    'front,back,front_image,back_image,explanation,explanation_image',
    'Hello 👋,Hola,,,,',
    '"What is 7 x 8?",56,,,"7 x 8 = 7 x 4 x 2 = 28 x 2 = 56",',
    'Which animal is this?,A red panda,https://example.com/panda.jpg,,Red pandas live in the Himalayas.,',
].join('\r\n');

/** Excel often saves CSV in the old Windows encoding, which would garble accents if read as UTF-8. */
export function decodeCsv(bytes: ArrayBuffer): string {
    try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
        return new TextDecoder('windows-1252').decode(bytes);
    }
}

// Spanish and European spreadsheets separate with ";" — take whichever the first line uses most
const delimiterOf = (text: string) => {
    const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 };
    let quoted = false;
    for (const ch of text) {
        if (ch === '"') quoted = !quoted;
        else if (!quoted && ch === '\n') break;
        else if (!quoted && ch in counts) counts[ch] += 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
};

export function parseCsv(input: string): string[][] {
    const text = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const delimiter = delimiterOf(text);
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (quoted) {
            if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
            else if (ch === '"') quoted = false;
            else cell += ch;
        } else if (ch === '"' && cell === '') quoted = true;
        else if (ch === delimiter) { row.push(cell); cell = ''; }
        else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
        else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(c => c.trim() !== ''));
}

const NAMES = ['front', 'back', 'front_image', 'back_image', 'explanation', 'explanation_image'];
const isWebLink = (value: string) => /^https?:\/\/\S+$/i.test(value);

export function csvToCards(rows: string[][]): { cards: CsvCard[]; skipped: number } {
    if (rows.length === 0) return { cards: [], skipped: 0 };
    const header = rows[0].map(c => c.trim().toLowerCase().replace(/[ -]+/g, '_'));
    const hasHeader = header.includes('front') && header.includes('back');
    const column = NAMES.map((name, i) => (hasHeader ? header.indexOf(name) : i));

    const cards: CsvCard[] = [];
    let skipped = 0;
    for (const row of hasHeader ? rows.slice(1) : rows) {
        const [front, back, frontImage, backImage, explanation, explanationImage] = column.map(i => (i >= 0 ? (row[i] ?? '').trim() : ''));
        const card = {
            front,
            back,
            frontImage: isWebLink(frontImage) ? frontImage : '',
            backImage: isWebLink(backImage) ? backImage : '',
            explanation,
            explanationImage: isWebLink(explanationImage) ? explanationImage : '',
        };
        // Each side needs something to show
        if ((card.front || card.frontImage) && (card.back || card.backImage)) cards.push(card);
        else skipped += 1;
    }
    return { cards, skipped };
}

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * An earlier version of the import wrote a quotation mark as "%22" in the text.
 * Puts the quotation marks back, in the text only (never in picture links).
 */
export const repairQuotes = (html: string): string => html.replace(/>([^<]*%22[^<]*)</g, (_, text: string) => `>${text.replace(/%22/g, '&quot;')}<`);

/** Imported text is always shown as text, never run as markup. */
export function sideHtml(text: string, image: string): string {
    const lines = text ? text.split('\n').map(line => `<p>${escapeHtml(line) || '<br>'}</p>`).join('') : '';
    const picture = image ? `<p><img src="${image.replace(/"/g, '%22')}"></p>` : '';
    return picture + lines;
}
