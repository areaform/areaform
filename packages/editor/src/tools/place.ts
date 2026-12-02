import type { Vec2 } from '@areaform/core';
import { isInside } from '@areaform/wayfinding/place';
import { previewLine, snapMarker } from './overlayStyles.ts';
import type { Tool, ToolContext } from './tool.ts';

/** Where something stands on the plan and the way it faces, as `pickPlace` gives it. */
export interface PickedPlace {
    levelId: string;
    /** Metres, to a tenth. */
    point: Vec2;
    /** Degrees clockwise from the plan's +Y (north when the plan is not turned), 0–360. */
    facing: number;
}

/** Here is given to a tenth of a metre, as the Here tool does. */
const round = (v: number) => Math.round(v * 10) / 10 + 0;
/** A drag shorter than this, metres, is a click: the facing waits for a second click. */
const MIN_DRAG = 0.3;
/** How long the facing arrow is drawn, metres. */
const ARROW = 2;

/** Degrees clockwise from +Y from `from` towards `to`. */
export function facingOf(from: Vec2, to: Vec2): number {
    const degrees = (Math.atan2(to[0] - from[0], to[1] - from[1]) * 180) / Math.PI;
    return Math.round(((degrees % 360) + 360) % 360);
}

/**
 * Picks where something stands and the way it faces, such as a Kiosk Screen (ADR-0038): press
 * where it stands and drag towards where it faces, or click there and click again in that
 * direction. Only inside the building. Ends with `done(place)`, or `done(null)` when left.
 */
export function createPlaceTool(ctx: ToolContext, done: (place: PickedPlace | null) => void): Tool {
    let anchor: Vec2 | null = null;
    let pressed = false;
    let finished = false;
    const finish = (place: PickedPlace | null) => {
        if (finished) return;
        finished = true;
        done(place);
    };
    /** The arrow from the anchor towards `to`, as an overlay. */
    const show = (to?: Vec2) => {
        if (!anchor) {
            ctx.setOverlay(
                to ? [{ type: 'marker', position: to, kind: 'vertex', style: snapMarker }] : [],
            );
            return;
        }
        const items: Parameters<typeof ctx.setOverlay>[0] = [
            { type: 'marker', position: anchor, kind: 'vertex', style: snapMarker },
        ];
        if (to && Math.hypot(to[0] - anchor[0], to[1] - anchor[1]) > 0.01) {
            const angle = Math.atan2(to[1] - anchor[1], to[0] - anchor[0]);
            const tip: Vec2 = [
                anchor[0] + Math.cos(angle) * ARROW,
                anchor[1] + Math.sin(angle) * ARROW,
            ];
            const wing = (turn: number): Vec2 => [
                tip[0] - Math.cos(angle + turn) * 0.5,
                tip[1] - Math.sin(angle + turn) * 0.5,
            ];
            items.push({ type: 'line', points: [anchor, tip], style: previewLine });
            items.push({ type: 'line', points: [wing(0.5), tip, wing(-0.5)], style: previewLine });
        }
        ctx.setOverlay(items);
    };
    const complete = (to: Vec2) => {
        finish({ levelId: ctx.levelId(), point: anchor!, facing: facingOf(anchor!, to) });
        ctx.endTool();
    };
    return {
        pointerDown(input) {
            const point = ctx.snap(input).point;
            if (anchor) {
                // The second click of click-then-click gives the facing.
                if (Math.hypot(point[0] - anchor[0], point[1] - anchor[1]) >= MIN_DRAG)
                    complete(point);
                return;
            }
            const at: Vec2 = [round(point[0]), round(point[1])];
            if (!isInside(ctx.editor.getDocument(), { levelId: ctx.levelId(), point: at })) {
                ctx.setMessage(ctx.i18n().t('place.outside'));
                return;
            }
            anchor = at;
            pressed = true;
            ctx.setMessage(ctx.i18n().t('place.facing'));
            show();
        },
        pointerMove(input) {
            show(ctx.snap(input).point);
        },
        pointerUp(input) {
            if (!pressed || !anchor) return;
            pressed = false;
            const point = ctx.snap(input).point;
            if (Math.hypot(point[0] - anchor[0], point[1] - anchor[1]) >= MIN_DRAG) complete(point);
        },
        keyDown({ key }) {
            if (key !== 'Escape') return false;
            ctx.endTool();
            return true;
        },
        cancel() {
            anchor = null;
            pressed = false;
            ctx.setOverlay([]);
            finish(null);
        },
    };
}
