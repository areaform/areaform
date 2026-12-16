import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The MCP Registry's entry for this package (`server.json`) names the npm package, its version and
// the name it is listed under, which npm's copy of `package.json` must carry as `mcpName`. A new
// version from `pnpm version-packages` changes only `package.json`: this catches the entry left
// behind before it is published.
const read = (file: string) =>
    JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')) as Record<
        string,
        unknown
    >;

describe('the MCP Registry entry', () => {
    const pkg = read('package.json');
    const entry = read('server.json') as {
        name: string;
        version: string;
        packages: { identifier: string; version: string }[];
    };

    it('is listed under the package’s mcpName', () => {
        expect(entry.name).toBe(pkg.mcpName);
    });

    it('names this package at its version', () => {
        expect(entry.version).toBe(pkg.version);
        expect(entry.packages).toEqual([
            expect.objectContaining({ identifier: pkg.name, version: pkg.version }),
        ]);
    });
});
