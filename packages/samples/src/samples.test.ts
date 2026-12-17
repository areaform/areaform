import { toJSON } from '@areaform/core';
import { copyFile, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readSample, sampleDiagnostics, samplesDir } from './readSample.ts';
import { formatSample } from './writeSample.ts';

const files = readdirSync(samplesDir).filter((file) => file.endsWith('.json'));

describe('the demo plans, edited by hand', () => {
    it.each(files)('%s has no Diagnostic, its Objects measured by the catalogue', (file) => {
        expect(sampleDiagnostics(readSample(file))).toEqual([]);
    });
});

describe('a demo plan exported from the Editor over its file', () => {
    it.each(files)('%s, laid out again, is the file as it is', async (file) => {
        const original = await readFile(new URL(file, samplesDir), 'utf8');
        // Next to the samples' own Prettier settings, as `pnpm samples:format` finds them.
        const dir = await mkdtemp(join(tmpdir(), 'areaform-sample-'));
        const path = join(dir, file);
        // The Editor's Export: the same Document on one line.
        await writeFile(path, toJSON(readSample(file)));
        await copyFile(
            new URL('../../../.prettierrc.ts', import.meta.url),
            join(dir, '.prettierrc.ts'),
        );
        await formatSample(path);
        expect(await readFile(path, 'utf8')).toBe(original);
    });

    it('is refused, and left as it is, when it does not load', async () => {
        const dir = await mkdtemp(join(tmpdir(), 'areaform-sample-'));
        const path = join(dir, 'broken.json');
        await writeFile(path, '{"levels": 1}');
        await expect(formatSample(path)).rejects.toThrow('does not load');
        expect(await readFile(path, 'utf8')).toBe('{"levels": 1}');
    });
});
