// Writes a demo plan to samples/ for the apps' `pnpm plan` scripts (ADR-0023): the Wall and corner
// ids it already has there kept (`keepIds`), and formatted as Prettier formats it, so writing it
// again changes only what the plan does.
import { keepIds } from './keepIds.ts';
import { toJSON, type AreaformDocument } from '@areaform/core';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

/** Writes `plan` to samples/`file`. */
export async function writeSample(file: string, plan: AreaformDocument) {
    const out = new URL(`../../../samples/${file}`, import.meta.url);
    // A file path, not the URL's: a space in a folder's name would hide Prettier's config.
    const path = fileURLToPath(out);
    const previous = await readFile(out, 'utf8').then(
        (text: string) => JSON.parse(text) as AreaformDocument,
        () => null,
    );
    const options = (await resolveConfig(path)) ?? {};
    const text = await format(
        JSON.stringify(JSON.parse(toJSON(keepIds(plan, previous))), null, 4),
        {
            ...options,
            filepath: path,
        },
    );
    await writeFile(out, text);
    console.log(`Wrote ${path}`);
}
