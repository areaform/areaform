// Whether text reads on a colour: WCAG's contrast ratio, for the brand colour's warning (ADR-0033).

/** The contrast between two `#rrggbb` colours, from 1 (none) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
    const [la, lb] = [luminance(a), luminance(b)];
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** The least contrast for text to read, WCAG AA for normal text. */
export const READABLE_CONTRAST = 4.5;

/** WCAG's relative luminance of a `#rrggbb` colour. */
function luminance(hex: string): number {
    const channel = (at: number) => {
        const c = parseInt(hex.slice(at, at + 2), 16) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}
