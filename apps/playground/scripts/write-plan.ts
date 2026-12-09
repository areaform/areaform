// Writes the playground's demo plans to samples/ furnished (ADR-0040 update: Furnish): the Expo
// built again from src/sampleExpo.ts, and the Office, a file of its own, furnished where it is
// still bare. Run after changing either, or the Furnish rules:
//   pnpm --filter @areaform/playground plan
import { fromJSON } from '@areaform/core';
import { furnishPlan } from '@areaform/objects';
import { writeSample } from '@areaform/samples/write-sample';
import { readFile } from 'node:fs/promises';
import { sampleExpo } from '../src/sampleExpo.ts';

const office = fromJSON(
    await readFile(new URL('../../../samples/office.json', import.meta.url), 'utf8'),
);
if (!office.ok)
    throw new Error(`samples/office.json does not load: ${JSON.stringify(office.errors)}`);

await writeSample('expo.json', sampleExpo());
await writeSample('office.json', furnishPlan(office.doc));
