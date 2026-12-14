import type { Command } from '@areaform/core';
import { describe, expect, it } from 'vitest';
import { COMMAND_EXAMPLES, commandReference, LEVEL } from './commandReference.ts';
import { createDraftSession } from './session.ts';

describe('the Command reference', () => {
    it('applies, example by example, to a new Draft', () => {
        const session = createDraftSession();
        const levelId = session.create({ name: 'Hall', kind: 'exhibition' }).levels[0]!.id;
        for (const { command } of COMMAND_EXAMPLES) {
            const real = JSON.parse(JSON.stringify(command).replaceAll(LEVEL, levelId)) as Command;
            expect(session.apply([real]), command.type).toMatchObject({ ok: true });
        }
    });

    it('changes the Space Kind and a Level’s ceiling height, as the owner’s tests needed', () => {
        // An office first read as a flat (2026-12-13); a plan saying 3.05 m (2026-12-14).
        const session = createDraftSession();
        const levelId = session.create({ name: 'SIR', kind: 'flat' }).levels[0]!.id;
        const example = (match: (c: Command) => boolean) =>
            JSON.parse(
                JSON.stringify(COMMAND_EXAMPLES.find(({ command }) => match(command))!.command),
            ) as Command;
        const kind = example((c) => c.type === 'space.update' && 'kind' in c.changes);
        const height = example((c) => c.type === 'level.update');
        const real = JSON.parse(JSON.stringify([kind, height]).replaceAll(LEVEL, levelId));
        expect(session.apply(real)).toMatchObject({ ok: true });
        expect(session.document().kind).toBe('office');
        expect(session.document().levels[0]!.height).toBe(3.05);
    });

    it('lists each example with its note', () => {
        const text = commandReference();
        for (const { command } of COMMAND_EXAMPLES) expect(text).toContain(JSON.stringify(command));
        expect(text.split('\n- ')).toHaveLength(COMMAND_EXAMPLES.length);
    });
});
