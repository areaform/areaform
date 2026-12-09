// Writing a demo plan to samples/ again (ADR-0023), for the apps' `pnpm plan` scripts: the plan
// builders give Walls and their corners new random ids on each run, so a plan written again would
// differ in thousands of lines though nothing changed. `keepIds` gives each the id it has in the
// file already, matched by where it stands, and anything new an id from its Level and place in the
// list; `writeSample.ts` writes the file with it, as Prettier formats it.
import type { AreaformDocument, Level } from '@areaform/core';

/** A corner's place, to a millimetre, as its key. */
const at = ([x, y]: [number, number]) => `${x.toFixed(3)},${y.toFixed(3)}`;

/**
 * `fresh` with the Document's id, and the Wall and corner ids, that `previous` gives the same
 * Document, corners and Walls, by place.
 */
export function keepIds(
    fresh: AreaformDocument,
    previous: AreaformDocument | null,
): AreaformDocument {
    const levels = fresh.levels.map((level) => {
        const before = previous?.levels.find((l) => l.id === level.id);
        return withIdsOf(level, before);
    });
    // The Document's own id is new on each run too.
    return { ...fresh, ...(previous && { id: previous.id }), levels };
}

function withIdsOf(level: Level, before: Level | undefined): Level {
    const used = new Set<string>();
    const fresh = (kind: 'n' | 'w', i: number) => {
        let n = i;
        while (used.has(`${level.id}-${kind}${n}`)) n++;
        return `${level.id}-${kind}${n}`;
    };
    // Corners by their place.
    const oldNode = new Map(before?.wallNodes.map((n) => [at(n.position), n.id]) ?? []);
    const nodeId = new Map<string, string>();
    for (const node of level.wallNodes) {
        const kept = oldNode.get(at(node.position));
        if (kept && !used.has(kept)) {
            nodeId.set(node.id, kept);
            used.add(kept);
        }
    }
    level.wallNodes.forEach((node, i) => {
        if (nodeId.has(node.id)) return;
        const id = fresh('n', i);
        nodeId.set(node.id, id);
        used.add(id);
    });
    // Walls by the corners they join, either way round.
    const pair = (a: string, b: string) => [a, b].sort().join('|');
    const oldWall = new Map(before?.walls.map((w) => [pair(w.a, w.b), w.id]) ?? []);
    const wallId = new Map<string, string>();
    for (const wall of level.walls) {
        const kept = oldWall.get(pair(nodeId.get(wall.a)!, nodeId.get(wall.b)!));
        if (kept && !used.has(kept)) {
            wallId.set(wall.id, kept);
            used.add(kept);
        }
    }
    level.walls.forEach((wall, i) => {
        if (wallId.has(wall.id)) return;
        const id = fresh('w', i);
        wallId.set(wall.id, id);
        used.add(id);
    });
    return {
        ...level,
        wallNodes: level.wallNodes.map((n) => ({ ...n, id: nodeId.get(n.id)! })),
        walls: level.walls.map((w) => ({
            ...w,
            id: wallId.get(w.id)!,
            a: nodeId.get(w.a)!,
            b: nodeId.get(w.b)!,
        })),
        openings: level.openings.map((o) =>
            o.host === 'wall' ? { ...o, wallId: wallId.get(o.wallId)! } : o,
        ),
    };
}
