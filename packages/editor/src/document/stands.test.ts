import { createEditor, createSpace, type Level, type Zone } from '@areaform/core';
import { describe, expect, it } from 'vitest';
import {
    addStandCommands,
    boothsWithoutStand,
    SHELL_STAND,
    standCommands,
    toggledStandSide,
    withFascia,
    withHeight,
} from './stands.ts';

const booth = (id: string, x: number, extra: Partial<Zone> = {}): Zone => ({
    id,
    category: 'booth',
    shape: {
        outer: [
            [x, 4],
            [x + 3, 4],
            [x + 3, 7],
            [x, 7],
        ],
    },
    ...extra,
});

/** A hall with these Zones, built through the Editor; its Level and a way to run Commands. */
function hall(...zones: Zone[]) {
    const editor = createEditor(createSpace({ name: 'Expo', kind: 'exhibition', size: [20, 10] }));
    const levelId = editor.getDocument().levels[0]!.id;
    for (const zone of zones) editor.exec({ type: 'zone.add', levelId, zone });
    const level = (): Level => editor.getDocument().levels[0]!;
    const zone = (id: string) => level().zones.find((z) => z.id === id)!;
    return { editor, levelId, level, zone };
}

describe('standCommands', () => {
    it('adds a shell stand to the booths without one, and leaves a stand there as it is', () => {
        const kept = { style: 'shell' as const, fascia: 'Acme', height: 3 };
        const { editor, levelId, level, zone } = hall(
            booth('A', 2),
            booth('B', 5, { stand: kept }),
        );
        const commands = standCommands(levelId, level().zones, true);

        expect(commands).toHaveLength(1);
        const tx = editor.begin();
        for (const c of commands) tx.exec(c);
        tx.commit();
        expect(zone('A').stand).toEqual(SHELL_STAND);
        expect(zone('B').stand).toEqual(kept);
    });

    it('takes the stands off, in one undo step', () => {
        const { editor, levelId, level, zone } = hall(
            booth('A', 2, { stand: SHELL_STAND }),
            booth('B', 5, { stand: SHELL_STAND }),
        );
        const tx = editor.begin();
        for (const c of standCommands(levelId, level().zones, false)) tx.exec(c);
        tx.commit();

        expect(zone('A').stand).toBeUndefined();
        expect(zone('B').stand).toBeUndefined();
        editor.undo();
        expect(zone('A').stand).toEqual(SHELL_STAND);
    });
});

describe('boothsWithoutStand', () => {
    it('gives the booths and sponsors’ spaces of a Level that have no stand, not other Zones', () => {
        const { level } = hall(
            booth('A', 2),
            booth('B', 5, { stand: SHELL_STAND }),
            booth('C', 8, { category: 'cafe' }),
            booth('S', 11, { category: 'sponsor' }),
        );
        expect(boothsWithoutStand(level()).map((z) => z.id)).toEqual(['A', 'S']);
    });
});

describe('toggledStandSide', () => {
    // A against B on its east side (point 1 starts it); its other sides are open to the hall.
    const row = () => hall(booth('A', 2, { stand: SHELL_STAND }), booth('B', 5));

    it('opens a side the neighbours close, and keeps that choice', () => {
        const { level, zone } = row();
        expect(toggledStandSide(level(), zone('A'), 1)).toEqual({
            style: 'shell',
            sides: { 1: true },
        });
    });

    it('closes an open side', () => {
        const { level, zone } = row();
        expect(toggledStandSide(level(), zone('A'), 0)).toEqual({
            style: 'shell',
            sides: { 0: false },
        });
    });

    it('drops the entry when a side goes back to what its neighbours make it', () => {
        const { editor, levelId, level, zone } = row();
        const opened = toggledStandSide(level(), zone('A'), 1)!;
        editor.exec({ type: 'zone.update', levelId, zoneId: 'A', changes: { stand: opened } });

        expect(toggledStandSide(level(), zone('A'), 1)).toEqual({ style: 'shell' });
    });

    it('gives nothing without a stand, or for a side the outline does not have', () => {
        const { level, zone } = hall(booth('A', 2));
        expect(toggledStandSide(level(), zone('A'), 0)).toBeNull();
        const { level: l2, zone: z2 } = row();
        expect(toggledStandSide(l2(), z2('A'), 9)).toBeNull();
    });
});

describe('withFascia and withHeight', () => {
    const stand = { style: 'shell' as const, fascia: 'Old', height: 3 };

    it('trims the fascia text, and takes it off when nothing is left', () => {
        expect(withFascia(stand, '  Acme  ').fascia).toBe('Acme');
        expect(withFascia(stand, '   ')).toEqual({ style: 'shell', height: 3 });
    });

    it('keeps the height within 1–6 m, and takes the usual 2.5 m off', () => {
        expect(withHeight(stand, 9).height).toBe(6);
        expect(withHeight(stand, 0.2).height).toBe(1);
        expect(withHeight(stand, 3.2).height).toBe(3.2);
        expect(withHeight(stand, 2.5)).toEqual({ style: 'shell', fascia: 'Old' });
    });
});

describe('addStandCommands', () => {
    const objectsIn = (level: Level, x0: number, x1: number) =>
        (level.objects ?? []).filter((o) => o.position[0] > x0 && o.position[0] < x1);
    const add = (h: ReturnType<typeof hall>, furnish: boolean) => {
        const tx = h.editor.begin();
        for (const c of addStandCommands(h.editor.getDocument(), h.levelId, h.level().zones, {
            furnish,
        }))
            tx.exec(c);
        tx.commit();
    };

    it('adds stands with furniture for them, in one undo step', () => {
        const h = hall(booth('A', 2), booth('B', 5));
        add(h, true);

        expect(h.zone('A').stand).toEqual(SHELL_STAND);
        expect(objectsIn(h.level(), 2, 5).map((o) => o.type)).toContain('counter-1.6m');
        h.editor.undo();
        expect(h.zone('A').stand).toBeUndefined();
        expect(h.level().objects ?? []).toEqual([]);
    });

    it('replaces the furniture a booth held with the new layout, or leaves it out when asked', () => {
        const h = hall(booth('A', 2), booth('B', 5));
        h.editor.exec({
            type: 'object.add',
            levelId: h.levelId,
            object: { id: 'mine', type: 'plant-pot', position: [6.5, 5.5], rotation: 0 },
        });
        add(h, false);
        expect(h.level().objects!.map((o) => o.id)).toEqual(['mine']);

        h.editor.undo();
        add(h, true);
        const inB = objectsIn(h.level(), 5, 8);
        expect(inB.map((o) => o.id)).not.toContain('mine');
        expect(inB.map((o) => o.type)).toContain('counter-1.6m');
    });

    const row: [string, number][] = [
        ['A', 2],
        ['B', 5],
        ['C', 8],
        ['D', 11],
        ['E', 14],
        ['F', 17],
    ];
    const layoutAt = (level: Level, x: number) =>
        objectsIn(level, x, x + 3)
            .map((o) => `${o.type}@${o.position[0] - x},${o.position[1]}`)
            .sort()
            .join();

    it('gives the booths of a row layouts of their own, not one over and over', () => {
        const h = hall(...row.map(([id, x]) => booth(id, x)));
        add(h, true);
        // The middle ones, each closed to both neighbours: alike but for the variant. The end
        // ones have an open side more, a corner, and differ anyway.
        const middle = row.slice(1, -1);
        expect(new Set(middle.map(([, x]) => layoutAt(h.level(), x))).size).toBeGreaterThan(1);
    });

    it('furnishes a booth the same whatever else is added with it', () => {
        const all = hall(...row.map(([id, x]) => booth(id, x)));
        add(all, true);
        const some = hall(...row.map(([id, x]) => booth(id, x)));
        const tx = some.editor.begin();
        const chosen = some.level().zones.filter((z) => ['A', 'C', 'D'].includes(z.id));
        for (const c of addStandCommands(some.editor.getDocument(), some.levelId, chosen, {
            furnish: true,
        }))
            tx.exec(c);
        tx.commit();
        // D's neighbours, C and E, are booths either way, so only its variant could differ.
        expect(layoutAt(some.level(), 11)).toBe(layoutAt(all.level(), 11));
    });
});
