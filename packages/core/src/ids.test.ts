import { afterEach, describe, expect, it, vi } from 'vitest';
import { newId } from './ids.ts';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('newId', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('is a version 4 UUID, different every time', () => {
        const ids = new Set(Array.from({ length: 100 }, newId));
        expect(ids.size).toBe(100);
        for (const id of ids) expect(id).toMatch(UUID_V4);
    });

    it('is made from random bytes on a page without crypto.randomUUID (plain HTTP)', () => {
        // Core has no DOM typings: the one part of `crypto` this needs.
        const real = (
            globalThis as unknown as {
                crypto: { getRandomValues<T extends Uint8Array>(array: T): T };
            }
        ).crypto;
        vi.stubGlobal('crypto', {
            getRandomValues: <T extends Uint8Array>(array: T) => real.getRandomValues(array),
        });
        const ids = new Set(Array.from({ length: 100 }, newId));
        expect(ids.size).toBe(100);
        for (const id of ids) expect(id).toMatch(UUID_V4);
    });
});
