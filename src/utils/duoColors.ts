import { hueOf } from '@/utils/colorUtils';

export interface DuoColor {
    name: string;
    /** The bright flat colour. */
    base: string;
    /** The darker edge used for the chunky "3D" bottom border. */
    shade: string;
    /** A pale tint for backgrounds. */
    soft: string;
    /** Text colour that reads on top of `base`. */
    onBase: string;
}

/** Duolingo's bright, flat palette. */
export const DUO_COLORS: DuoColor[] = [
    { name: 'green', base: '#58CC02', shade: '#58A700', soft: '#D7FFB8', onBase: '#FFFFFF' },
    { name: 'blue', base: '#1CB0F6', shade: '#1899D6', soft: '#DDF4FF', onBase: '#FFFFFF' },
    { name: 'purple', base: '#CE82FF', shade: '#A568CC', soft: '#F3E3FF', onBase: '#FFFFFF' },
    { name: 'pink', base: '#FF86D0', shade: '#D96BB0', soft: '#FFE3F5', onBase: '#FFFFFF' },
    { name: 'red', base: '#FF4B4B', shade: '#EA2B2B', soft: '#FFDFE0', onBase: '#FFFFFF' },
    { name: 'orange', base: '#FF9600', shade: '#E08600', soft: '#FFE9C7', onBase: '#FFFFFF' },
    { name: 'yellow', base: '#FFC800', shade: '#E5B400', soft: '#FFF4C2', onBase: '#6B4E00' },
    { name: 'teal', base: '#00CD9C', shade: '#00A87E', soft: '#C9F7EA', onBase: '#FFFFFF' },
    { name: 'navy', base: '#2B70C9', shade: '#1F58A6', soft: '#D6E6FA', onBase: '#FFFFFF' },
];

/** Neutrals from the same palette. */
export const DUO = {
    swan: '#E5E5E5',
    swanShade: '#CECECE',
    polar: '#F7F7F7',
    eel: '#4B4B4B',
    wolf: '#777777',
    hare: '#AFAFAF',
    cardinal: '#FF4B4B',
    cardinalShade: '#EA2B2B',
    cardinalSoft: '#FFDFE0',
    feather: '#58CC02',
    featherShade: '#58A700',
    featherSoft: '#D7FFB8',
    macaw: '#1CB0F6',
    macawShade: '#1899D6',
    bee: '#FFC800',
    beeShade: '#E5B400',
    beeSoft: '#FFF4C2',
};

const HUES = DUO_COLORS.map(c => hueOf(c.base) ?? 0);

/**
 * Maps whatever colour a course was saved with (the old violet/indigo/… swatches) onto the nearest
 * Duolingo colour, so existing books pick up the new look without being edited.
 */
export function duoFor(hex?: string | null): DuoColor {
    const hue = hex ? hueOf(hex) : null;
    if (hue === null) return DUO_COLORS[1];

    let best = 0;
    let bestDistance = Infinity;
    HUES.forEach((candidate, i) => {
        const diff = Math.abs(candidate - hue);
        const distance = Math.min(diff, 360 - diff);
        if (distance < bestDistance) {
            best = i;
            bestDistance = distance;
        }
    });
    return DUO_COLORS[best];
}
