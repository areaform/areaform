import { newId, objectFront, objectRing, type Vec2 } from '@areaform/core';
import { footprintOf } from '@areaform/objects';
import type { OverlayItem } from '@areaform/render-2d';
import { placeObject, type ObjectPlacement } from '../interaction/objectPlacement.ts';
import { previewFill, previewLine } from './overlayStyles.ts';
import { createSelectTool } from './select.ts';
import type { Tool, ToolContext } from './tool.ts';

/**
 * The Object tool (ADR-0040), for Objects only. With a Type picked in the catalogue, a ghost of
 * its footprint follows the pointer and each click places one; R turns it a quarter first (near a
 * Wall, on top of facing away from it). Without one, it picks, boxes, moves and turns Objects
 * only, never the Zones and Walls under them.
 */
export function createObjectTool(
    ctx: ToolContext,
    /** The id of the Type picked in the catalogue to place; null to edit the Objects there. */
    pickedType: () => string | null,
    /** Clears the picked Type: Esc while placing. */
    unpick: () => void,
): Tool {
    const select = createSelectTool(ctx, { objectsOnly: true });
    /** Quarter turns given with R while placing; they start again with each Type picked. */
    let turns = 0;
    let turnsFor: string | null = null;
    let ghost: ObjectPlacement | null = null;
    /** Where the pointer last was while placing, to place the ghost again after R. */
    let last: { point: Vec2; free: boolean } | null = null;
    let pressed = false;

    /** The picked Type, with the turns reset when it is another one than they were given for. */
    const placing = () => {
        const typeId = pickedType();
        if (typeId !== turnsFor) {
            turnsFor = typeId;
            turns = 0;
        }
        return typeId;
    };

    const placement = (typeId: string, point: Vec2, free: boolean) => {
        last = { point, free };
        return placeObject(ctx.level(), typeId, point, {
            rotation: turns * 90,
            turnsAtWall: turns,
            free,
            grid: ctx.editor.getDocument().grid,
        });
    };

    const show = (typeId: string) => {
        if (!ghost) {
            ctx.setOverlay([]);
            return;
        }
        const footprint = footprintOf(typeId);
        const ring = objectRing({ id: '', type: typeId, ...ghost }, footprint);
        const [fx, fy] = objectFront(ghost.rotation);
        const [cx, cy] = ghost.position;
        const reach = footprint[1] / 2;
        const overlay: OverlayItem[] = [
            { type: 'polygon', shape: { outer: ring }, style: previewFill },
            // Which way its front faces: a short stroke out of the front side.
            {
                type: 'line',
                points: [
                    [cx + fx * reach * 0.4, cy + fy * reach * 0.4],
                    [cx + fx * (reach + 0.25), cy + fy * (reach + 0.25)],
                ],
                style: previewLine,
            },
        ];
        ctx.setOverlay(overlay);
    };

    const reset = () => {
        ghost = null;
        last = null;
        pressed = false;
        ctx.setOverlay([]);
    };

    return {
        pointerDown(input) {
            const typeId = placing();
            if (!typeId) return select.pointerDown(input);
            pressed = true;
            ghost = placement(typeId, input.point, input.alt ?? false);
            show(typeId);
        },
        pointerMove(input) {
            const typeId = placing();
            if (!typeId) return select.pointerMove(input);
            ghost = placement(typeId, input.point, input.alt ?? false);
            show(typeId);
        },
        pointerUp(input) {
            const typeId = placing();
            if (!typeId) return select.pointerUp(input);
            if (!pressed) return;
            pressed = false;
            ghost = placement(typeId, input.point, input.alt ?? false);
            const levelId = ctx.levelId();
            const id = newId();
            const result = ctx.editor.exec({
                type: 'object.add',
                levelId,
                object: { id, type: typeId, position: ghost.position, rotation: ghost.rotation },
            });
            // Selected, so its Properties show; the Type stays picked to place the next one.
            if (result.ok) ctx.select([{ kind: 'object', id, levelId }]);
            show(typeId);
        },
        keyDown(input) {
            const typeId = placing();
            if (!typeId) return select.keyDown(input);
            if (input.key === 'r' || input.key === 'R') {
                turns += input.key === 'R' ? -1 : 1;
                // Placed again: near a Wall, turning end-on changes which side goes flush.
                if (last) ghost = placement(typeId, last.point, last.free);
                show(typeId);
                return true;
            }
            if (input.key === 'Escape') {
                reset();
                unpick();
                return true;
            }
            return select.keyDown(input);
        },
        cancel() {
            reset();
            select.cancel();
        },
        refresh() {
            const typeId = placing();
            if (typeId) show(typeId);
            else select.refresh?.();
        },
    };
}
