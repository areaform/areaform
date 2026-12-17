// The demo plans in samples/, read as the apps and the release read them, for tests and scripts.
import { diagnose, fromJSON, type AreaformDocument } from '@areaform/core';
import { objectType } from '@areaform/objects';
import { readFileSync } from 'node:fs';

/** The samples/ folder. */
export const samplesDir = new URL('../../../samples/', import.meta.url);

/** A plan from its text, brought to the current schema version; throws, naming `where`, if it does not load. */
export function parseSample(text: string, where: string): AreaformDocument {
    const loaded = fromJSON(text);
    if (!loaded.ok) throw new Error(`${where} does not load: ${JSON.stringify(loaded.errors)}`);
    return loaded.doc;
}

/** The plan in samples/`file`. */
export function readSample(file: string): AreaformDocument {
    return parseSample(readFileSync(new URL(file, samplesDir), 'utf8'), `samples/${file}`);
}

/**
 * The plan's Diagnostics as the Editor lists them: its Objects measured by the catalogue, without
 * which every Object gets a default footprint and seems to stand in Walls and doors.
 */
export function sampleDiagnostics(plan: AreaformDocument) {
    return diagnose(plan, { objectTypes: (type) => objectType(type) });
}
