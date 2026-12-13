import { parentPort } from 'node:worker_threads';
import { Resvg } from '@resvg/resvg-js';
import { previewFont } from './previewFont.ts';

/** One of `workerRasterizer`'s threads: an SVG in, a PNG (or why not) out. */
const font = previewFont();
parentPort!.on('message', (svg: string) => {
    try {
        const png = new Resvg(svg, { font }).render().asPng();
        parentPort!.postMessage({ png });
    } catch (error) {
        parentPort!.postMessage({ error: error instanceof Error ? error.message : String(error) });
    }
});
