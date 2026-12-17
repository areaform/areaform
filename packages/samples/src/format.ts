// Lays out demo plans exported from the Editor over their files in samples/ (see its README):
//   pnpm samples:format samples/mall.json [more files…]
// The commit hook runs it with `--samples-only` on every file staged, so a plan copied into
// samples/ is laid out on commit and the others are left to Prettier.
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatSample } from './writeSample.ts';

const args = process.argv.slice(2);
const samplesOnly = args.includes('--samples-only');
const files = args.filter((arg) => arg !== '--samples-only');
if (files.length === 0 && !samplesOnly) {
    console.error('Usage: pnpm samples:format <file.json>…');
    process.exit(1);
}
// Paths as typed: pnpm runs a root script in the repository's root, and INIT_CWD is where it was
// typed. Then from the root, as Prettier finds the plugins its settings name from where it runs.
const from = process.env.INIT_CWD ?? process.cwd();
const root = fileURLToPath(new URL('../../../', import.meta.url));
const samples = resolve(root, 'samples') + sep;
const paths = files
    .map((file) => resolve(from, file))
    .filter((path) => !samplesOnly || (path.startsWith(samples) && path.endsWith('.json')));
process.chdir(root);
for (const path of paths) {
    await formatSample(path);
    console.log(`Laid out ${path}`);
}
