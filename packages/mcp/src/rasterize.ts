import { Worker } from 'node:worker_threads';
import { Resvg } from '@resvg/resvg-js';
import { previewFont } from './previewFont.ts';

/** Turns a preview's SVG into a PNG. */
export type Rasterize = (svg: string) => Promise<Buffer>;

/** The worker's file beside this one: `.ts` from the sources, `.js` once built. */
const WORKER_FILE = new URL(
    `./rasterizeWorker${import.meta.url.endsWith('.ts') ? '.ts' : '.js'}`,
    import.meta.url,
);

/** Looked up once: which font file the previews draw their names with. */
const font = previewFont();

/** On this thread: for the local server, where one person waits for their own pictures. */
export const rasterizeHere: Rasterize = async (svg) => new Resvg(svg, { font }).render().asPng();

interface Job {
    svg: string;
    resolve: (png: Buffer) => void;
    reject: (error: Error) => void;
}

/**
 * Draws on worker threads, at most `workers` pictures at a time and the rest in turn, so a
 * hosted server's previews never hold up its other requests: one with a large Source photo
 * takes a few hundred milliseconds of processor time. Workers start when first needed, a
 * broken one is replaced, and they do not keep the process alive.
 */
export function workerRasterizer({ workers = 2 }: { workers?: number } = {}) {
    const queue: Job[] = [];
    const idle: Worker[] = [];
    const all = new Set<Worker>();
    let closed = false;

    function start(): Worker {
        const worker = new Worker(WORKER_FILE);
        worker.unref();
        all.add(worker);
        return worker;
    }

    function run(worker: Worker, job: Job) {
        const done = () => {
            worker.off('message', onMessage);
            worker.off('error', onError);
        };
        const onMessage = (reply: { png?: Uint8Array; error?: string }) => {
            done();
            if (reply.png) job.resolve(Buffer.from(reply.png));
            else job.reject(new Error(reply.error ?? 'The preview could not be drawn'));
            next(worker);
        };
        const onError = (error: Error) => {
            done();
            all.delete(worker);
            void worker.terminate();
            job.reject(error);
            next(undefined);
        };
        worker.on('message', onMessage);
        worker.on('error', onError);
        worker.postMessage(job.svg);
    }

    /** Gives a freed (or, after a crash, a new) worker the next job, or lets it rest. */
    function next(worker: Worker | undefined) {
        const job = queue.shift();
        if (!job) {
            if (worker) idle.push(worker);
            return;
        }
        run(worker ?? start(), job);
    }

    const rasterize: Rasterize = (svg) =>
        new Promise((resolve, reject) => {
            if (closed) return reject(new Error('The previews are closed'));
            const job = { svg, resolve, reject };
            const worker = idle.pop() ?? (all.size < workers ? start() : undefined);
            if (worker) run(worker, job);
            else queue.push(job);
        });

    return {
        rasterize,
        async close() {
            closed = true;
            for (const job of queue.splice(0)) job.reject(new Error('The previews are closed'));
            await Promise.all([...all].map((w) => w.terminate()));
            all.clear();
            idle.length = 0;
        },
    };
}
