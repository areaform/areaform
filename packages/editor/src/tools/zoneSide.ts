import type { Ring, Vec2 } from '@areaform/core';
import { ringSide } from '@areaform/objects';
import { project } from '../interaction/snap.ts';
import { pickedSide } from './overlayStyles.ts';
import type { Tool, ToolContext } from './tool.ts';

/** The side of `ring` nearest `point` and its distance, metres. */
export function nearestSide(ring: Ring, point: Vec2): { side: number; distance: number } {
    let best = { side: 0, distance: Infinity };
    ring.forEach((_, i) => {
        const [a, b] = ringSide(ring, i);
        const [x, y] = project(point, a, b);
        const distance = Math.hypot(point[0] - x, point[1] - y);
        if (distance < best.distance) best = { side: i, distance };
    });
    return best;
}

/**
 * Picks a side of a Zone: the one being furnished, for its rows to run along (ADR-0040 update:
 * Furnish), or a stand's, to open or close (ADR-0043). The side nearest the pointer lights up, and
 * a click picks it. Ends with `done(side)`, or `done(null)` when left with Esc or another tool;
 * with `repeat` it stays on, giving `done(side)` for each click, until left.
 */
export function createZoneSideTool(
    ctx: ToolContext,
    ring: () => Ring | undefined,
    done: (side: number | null) => void,
    { repeat = false }: { repeat?: boolean } = {},
): Tool {
    let finished = false;
    const finish = (side: number | null) => {
        if (finished) return;
        finished = true;
        done(side);
    };
    /** The side within reach of the pointer: within a metre or so of the Zone's outline. */
    const sideAt = (point: Vec2) => {
        const outer = ring();
        if (!outer) return null;
        const { side, distance } = nearestSide(outer, point);
        return distance <= Math.max(ctx.hitTolerance() * 3, 1) ? side : null;
    };
    const show = (point: Vec2) => {
        const outer = ring();
        const side = sideAt(point);
        if (!outer || side === null) {
            ctx.setOverlay([]);
            ctx.setCursor(null);
            return;
        }
        ctx.setOverlay([{ type: 'line', points: ringSide(outer, side), style: pickedSide }]);
        ctx.setCursor('pointer');
    };
    return {
        pointerDown(input) {
            const side = sideAt(input.point);
            if (side === null) return;
            if (repeat) {
                done(side);
                show(input.point);
                return;
            }
            finish(side);
            ctx.endTool();
        },
        pointerMove(input) {
            show(input.point);
        },
        pointerUp() {},
        keyDown(input) {
            if (input.key !== 'Escape') return false;
            ctx.endTool();
            return true;
        },
        cancel() {
            ctx.setOverlay([]);
            ctx.setCursor(null);
            if (!repeat) finish(null);
        },
    };
}
