import { Resvg } from '@resvg/resvg-js';
import { afterAll, describe, expect, it } from 'vitest';
import { previewFont } from './previewFont.ts';
import { workerRasterizer } from './rasterize.ts';

const svg = (text: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="40"><rect width="160" height="40" fill="#fff"/>` +
    `<text x="10" y="28" font-size="20" font-family="sans-serif">${text}</text></svg>`;

describe('workerRasterizer', () => {
    const rasterizer = workerRasterizer({ workers: 2 });
    afterAll(() => rasterizer.close());

    it('draws in a worker the same picture as on the main thread', async () => {
        const here = new Resvg(svg('Hall 4'), { font: previewFont() }).render().asPng();
        expect(Buffer.compare(await rasterizer.rasterize(svg('Hall 4')), here)).toBe(0);
    });

    it('queues more pictures than it has workers, each to its own caller', async () => {
        const words = Array.from({ length: 7 }, (_, i) => `Stand ${i}`);
        const drawn = await Promise.all(words.map((w) => rasterizer.rasterize(svg(w))));
        words.forEach((w, i) => {
            const here = new Resvg(svg(w), { font: previewFont() }).render().asPng();
            expect(Buffer.compare(drawn[i]!, here)).toBe(0);
        });
    });

    it('refuses a broken picture and goes on drawing the next', async () => {
        await expect(rasterizer.rasterize('<svg')).rejects.toThrow();
        expect((await rasterizer.rasterize(svg('ok'))).length).toBeGreaterThan(0);
    });
});
