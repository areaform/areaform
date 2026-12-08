// Reads each model's footprint and height from its .glb and writes src/sizes.ts, so they are never
// typed in by hand (docs/notes/object-models.md). Run after a model changes:
//   pnpm --filter @areaform/objects footprints
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { glbParts, modelSize } from '../src/glb.ts';

const models = new URL('../models/', import.meta.url);
const lines = readdirSync(models)
    .filter((file) => file.endsWith('.glb'))
    .sort()
    .map((file) => {
        const id = file.slice(0, -4);
        const size = modelSize(
            glbParts(readFileSync(new URL(file, models))),
            id.startsWith('plant-'),
        );
        return `    '${id}': { footprint: [${size.footprint.join(', ')}], height: ${size.height} },`;
    });
writeFileSync(
    new URL('../src/sizes.ts', import.meta.url),
    `// Written by scripts/footprints.ts from the models; do not edit by hand.\n` +
        `export const SIZES: Record<string, { footprint: [number, number]; height: number }> = {\n` +
        `${lines.join('\n')}\n};\n`,
);
console.log(`${lines.length} models`);
