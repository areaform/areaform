// Lays a demo plan out as every file in samples/ is laid out: indented by four, then Prettier. The
// Editor's Export is one line, so a plan exported over its file is laid out again before a commit,
// and `git diff` shows only what the edit changed.
import { toJSON } from '@areaform/core';
import { readFile, writeFile } from 'node:fs/promises';
import { format, resolveConfig } from 'prettier';
import { parseSample } from './readSample.ts';

/** Lays out the plan at `path` in place; throws, writing nothing, if it does not load. */
export async function formatSample(path: string) {
    const plan = parseSample(await readFile(path, 'utf8'), path);
    const options = (await resolveConfig(path)) ?? {};
    const text = await format(JSON.stringify(JSON.parse(toJSON(plan)), null, 4), {
        ...options,
        filepath: path,
    });
    await writeFile(path, text);
}
