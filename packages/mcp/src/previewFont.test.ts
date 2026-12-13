import { Resvg } from '@resvg/resvg-js';
import { describe, expect, it } from 'vitest';
import { FONT_FILES, previewFont } from './previewFont.ts';

describe('previewFont', () => {
    it('loads one known font file, the first there is, as sans-serif', () => {
        const [linux, mac] = FONT_FILES;
        expect(previewFont((file) => file === mac!.file)).toEqual({
            fontFiles: [mac!.file],
            loadSystemFonts: false,
            defaultFontFamily: mac!.family,
            sansSerifFamily: mac!.family,
        });
        expect(previewFont(() => true)).toMatchObject({ fontFiles: [linux!.file] });
    });

    it('falls back to the system fonts when none of them is there', () => {
        expect(previewFont(() => false)).toEqual({ loadSystemFonts: true });
    });

    it('draws text with the font it picks on this machine', () => {
        const svg = (text: string) =>
            `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect width="120" height="40" fill="#fff"/>` +
            `<text x="10" y="28" font-size="20" font-family="sans-serif">${text}</text></svg>`;
        const draw = (text: string) =>
            new Resvg(svg(text), { font: previewFont() }).render().asPng();
        // Text drawn: a picture with a word differs from one without.
        expect(Buffer.compare(draw('Hall'), draw(''))).not.toBe(0);
    });
});
