import { newId } from '@areaform/core';
import { underlayCorners, underlayToWorld } from '@areaform/core';
import type {
    ElementRef,
    AreaformDocument,
    Level,
    PlacedObject,
    Shape,
    Transaction,
    Underlay,
    Vec2,
} from '@areaform/core';
import { footprintOf } from '@areaform/objects';
import type { OverlayItem } from '@areaform/render-2d';
import { hitTest, objectAt, zoneLabelBoxes } from '@areaform/render-2d';
import { dragObjectEnd, objectEnds, type ObjectEnd } from '../interaction/objectLength.ts';
import { placeObject } from '../interaction/objectPlacement.ts';
import type { PointerInput } from '../interaction/controller.ts';
import type { SnapResult } from '../interaction/snap.ts';
import { boxesOverlap, dimensionLabels, overlayLabelBox } from '../interaction/dimensions.ts';
import { formatLength, formatSize } from '../interaction/units.ts';
import {
    flipDoorCommands,
    moveCommand,
    objectsInZones,
    refsInBox,
    wallAt,
    rotateCommand,
    sameRef,
    selectionPoints,
} from '../interaction/elements.ts';
import {
    dragRectangleCorner,
    dragRectangleSide,
    holesValid,
    insertCorner,
    isShaped,
    midpoints,
    moveCorner,
    rectangleSides,
    removeCorner,
    reshapeCommand,
    ringsOf,
    shapeOf,
    withRing,
    type Corner,
    type ShapedRef,
} from '../interaction/shapeEdit.ts';
import { previewFill, previewLine, snapMarker } from './overlayStyles.ts';
import type { Tool, ToolContext } from './tool.ts';

type Gesture =
    | {
          kind: 'pending';
          start: Vec2;
          hit: ElementRef | null;
          wasSelected: boolean;
          shift: boolean;
          /** Pressed with ⌘: a drag draws a box; a click picks what is under it, on release. */
          boxFrom?: { under: ElementRef | null };
      }
    | {
          kind: 'move';
          start: Vec2;
          tx: Transaction;
          applied: Vec2;
          node: ElementRef | null;
          /** Where a dragged Wall Node last snapped to. */
          target?: SnapResult;
          /** A lone Object as the drag began: it goes flush against Walls near it. */
          object?: PlacedObject;
          /**
           * Objects standing in the dragged Zones, not selected themselves, as the drag began:
           * they go with the Zones, and stay put while Alt is held (ADR-0040).
           */
          carried?: PlacedObject[];
      }
    | { kind: 'box'; start: Vec2 }
    | {
          kind: 'rotate';
          pivot: Vec2;
          startAngle: number;
          tx: Transaction;
          /** The angle turned so far, radians; each step turns `start` by the whole of it. */
          applied: number;
          /** The Document when the turn began: steps never pile up rounding on one another. */
          start: AreaformDocument;
          /**
           * When only Objects are selected, the first one's rotation as the turn began, degrees:
           * the turn then snaps to whole 15° angles and to the Walls' angles.
           */
          objectStart?: number;
          /** The selection with the Objects its Zones carry; Alt turns the selection alone. */
          withCarried: ElementRef[];
      }
    | {
          kind: 'reshape';
          ref: ShapedRef;
          /** The shape when the drag began; every step is worked out from it. */
          start: Shape;
          handle: { type: 'corner'; corner: Corner } | { type: 'side'; ring: number; edge: number };
          tx: Transaction;
      }
    | {
          kind: 'scale';
          /** The Underlay when the drag began; every step is worked out from it. */
          start: Underlay;
          /** Which corner, counter-clockwise from the image's bottom-left, as `underlayCorners`. */
          corner: number;
          tx: Transaction;
      }
    | {
          kind: 'length';
          /** The Object when the drag began; every step is worked out from it. */
          start: PlacedObject;
          end: ObjectEnd;
          from: Vec2;
          /** Whether the pointer has gone far enough to be a drag, not a click that slipped. */
          dragging: boolean;
          tx: Transaction;
      };

/** How far (screen px) the pointer must travel before a press becomes a drag. */
const DRAG_PX = 3;
/** Distance of the rotation handle above the selection frame, screen px. */
const HANDLE_PX = 24;
const ROTATE_STEP = Math.PI / 12; // 15°
/** Edges shorter than this on screen (px) show no midpoint handle. */
const MIDPOINT_MIN_PX = 24;
/** Objects shorter than this on screen (px) show no end handles: they would cover the Object. */
const OBJECT_ENDS_MIN_PX = 40;
/** The smallest an Underlay is resized to: its longer side, metres. */
const UNDERLAY_MIN_SIDE = 1;
/** How far (screen px) the size label sits below the pointer while something is resized. */
const SIZE_LABEL_PX = 20;

const activeHandle = { stroke: '#ff6a00', fill: '#ff6a00', strokeWidth: 1.5 };
const midpointHandle = { stroke: '#2f6fdb', fill: '#ffffff', strokeWidth: 1 };

/**
 * Click / Shift-click selection, drag to move (one undo step), drag on empty space to box-select.
 * The selection is framed with a rotation handle; R / Shift+R turn it a quarter (Q37). A selection
 * of Objects only turns to whole 15° angles and catches the angles of the Walls, so an Object
 * lines up with a slanted Wall (ADR-0040 update).
 *
 * A lone Zone, Obstacle or Stop also shows a handle on every corner and side. Dragging a corner of
 * a rectangle keeps it square (Shift moves just that corner); dragging a side of a rectangle moves
 * the side (Shift adds a corner there). On other shapes a corner moves alone and a side handle
 * adds a corner. A clicked corner is highlighted, and Delete removes it.
 *
 * A lone Wall shows a handle on each end, and a lone Wall Node (an end picked, or a corner where
 * Walls meet) one in the highlight colour; pressing an end picks its node, and dragging it moves
 * every Wall joined there.
 *
 * A lone unlocked Underlay shows a handle on each corner: dragging one resizes the image, keeping
 * its proportions and the opposite corner in place (Alt: the centre), never below 1 m on its
 * longer side. Esc during any drag puts things back as they were.
 *
 * A lone Object of a Type that stretches (ADR-0044) shows a handle on each end: dragging one makes
 * it whole grid steps long (Alt: any length), within its Type's range, the other end staying.
 */
export function createSelectTool(
    ctx: ToolContext,
    {
        objectsOnly = false,
    }: {
        /** Picks, boxes and moves Objects only, as the Object tool does (ADR-0040). */
        objectsOnly?: boolean;
    } = {},
): Tool {
    let gesture: Gesture | null = null;
    /** The highlighted corner, of the element selected when it was clicked. */
    let active: { ref: ShapedRef; corner: Corner } | null = null;
    /**
     * The pivot of the last quarter turn, reused while nothing else has changed, so that R and
     * Shift+R undo each other and repeated turns do not drift from a grid-snapped pivot.
     */
    let lastTurn: { doc: AreaformDocument; selection: ElementRef[]; pivot: Vec2 } | null = null;

    const bounds = () => {
        const points = selectionPoints(ctx.editor.getDocument(), ctx.levelId(), ctx.selection());
        if (points.length === 0) return null;
        const xs = points.map((p) => p[0]);
        const ys = points.map((p) => p[1]);
        return {
            minX: Math.min(...xs),
            minY: Math.min(...ys),
            maxX: Math.max(...xs),
            maxY: Math.max(...ys),
        };
    };
    const center = (b: NonNullable<ReturnType<typeof bounds>>): Vec2 => [
        (b.minX + b.maxX) / 2,
        (b.minY + b.maxY) / 2,
    ];
    /** Selection dimensions shown with the frame (unless always-on dimensions cover them). */
    const selectionLabels = () =>
        ctx.dimensionsOn()
            ? []
            : dimensionLabels(
                  ctx.editor.getDocument(),
                  ctx.levelId(),
                  ctx.selection(),
                  ctx.zoom(),
                  ctx.units(),
                  ctx.i18n(),
              );
    /**
     * The rotation handle and the point on the frame it hangs from: above the frame, or the first
     * of right, left and below that covers no Zone name or selection dimension.
     */
    const handlePosition = (b: NonNullable<ReturnType<typeof bounds>>): [Vec2, Vec2] => {
        const zoom = ctx.zoom();
        const gap = HANDLE_PX / zoom;
        const [cx, cy] = center(b);
        const sides: [Vec2, Vec2][] = [
            [
                [cx, b.maxY + gap],
                [cx, b.maxY],
            ],
            [
                [b.maxX + gap, cy],
                [b.maxX, cy],
            ],
            [
                [b.minX - gap, cy],
                [b.minX, cy],
            ],
            [
                [cx, b.minY - gap],
                [cx, b.minY],
            ],
        ];
        const taken = [
            ...zoneLabelBoxes(ctx.level(), zoom, ctx.theme(), undefined, ctx.labelResolver()),
            ...selectionLabels().flatMap((l) =>
                l.type === 'label' ? [overlayLabelBox(l, zoom)] : [],
            ),
        ];
        const r = ctx.hitTolerance() * 1.5;
        const free = sides.find(([[x, y]]) => {
            const footprint = { minX: x - r, minY: y - r, maxX: x + r, maxY: y + r };
            return !taken.some((box) => boxesOverlap(footprint, box));
        });
        return (free ?? sides[0])!;
    };

    /** The lone selected element whose shape can be edited, and that shape. */
    const editable = (): { ref: ShapedRef; shape: Shape } | null => {
        const selection = ctx.selection();
        const ref = selection.length === 1 ? selection[0]! : null;
        if (!ref || !isShaped(ref)) return null;
        const shaped = { kind: ref.kind, id: ref.id, levelId: ref.levelId } as ShapedRef;
        const shape = shapeOf(ctx.editor.getDocument(), shaped);
        return shape ? { ref: shaped, shape } : null;
    };
    /** The lone selected Underlay that can be resized (unlocked, of known size), and its corners. */
    const resizable = () => {
        const selection = ctx.selection();
        const ref = selection.length === 1 ? selection[0]! : null;
        if (ref?.kind !== 'underlay') return null;
        const underlay = ctx.level().underlays.find((u) => u.id === ref.id);
        const corners = underlay && !underlay.locked ? underlayCorners(underlay) : undefined;
        return underlay && corners ? { underlay, corners } : null;
    };
    /** The ends to show: both of a lone Wall, or a lone Wall Node itself (highlighted). */
    const wallEnds = (): { id: string; position: Vec2; picked: boolean }[] => {
        const selection = ctx.selection();
        const ref = selection.length === 1 ? selection[0]! : null;
        const level = ctx.level();
        const node = (id: string, picked: boolean) => {
            const found = level.wallNodes.find((n) => n.id === id);
            return found ? [{ id, position: found.position, picked }] : [];
        };
        if (ref?.kind === 'wallNode') return node(ref.id, true);
        if (ref?.kind !== 'wall') return [];
        const wall = level.walls.find((w) => w.id === ref.id);
        return wall ? [...node(wall.a, false), ...node(wall.b, false)] : [];
    };
    const wallEndHandles = (): OverlayItem[] =>
        wallEnds().map(({ position, picked }) => ({
            type: 'marker',
            position,
            kind: 'vertex',
            style: picked ? activeHandle : snapMarker,
        }));
    /** Whether a handle at `position` is within reach of `point`. */
    const reaches = (position: Vec2, point: Vec2) =>
        Math.hypot(position[0] - point[0], position[1] - point[1]) <= ctx.hitTolerance();
    const wallEndAt = (point: Vec2) => wallEnds().some(({ position }) => reaches(position, point));
    const underlayHandles = (): OverlayItem[] =>
        (resizable()?.corners ?? []).map((position) => ({
            type: 'marker',
            position,
            kind: 'vertex',
            style: snapMarker,
        }));
    /** The resizable Underlay's corner under `point`, the nearest within reach. */
    const underlayCornerAt = (point: Vec2) => {
        const target = resizable();
        if (!target) return null;
        const reach = target.corners
            .map((p, corner) => ({
                corner,
                distance: Math.hypot(p[0] - point[0], p[1] - point[1]),
            }))
            .filter(({ distance }) => distance <= ctx.hitTolerance())
            .sort((a, b) => a.distance - b.distance)[0];
        return reach
            ? { underlay: target.underlay, corner: reach.corner, corners: target.corners }
            : null;
    };
    /** The lone selected Object's ends, when its Type stretches and it is long enough on screen. */
    const lengthEnds = () => {
        const selection = ctx.selection();
        const ref = selection.length === 1 ? selection[0]! : null;
        if (ref?.kind !== 'object') return null;
        const object = ctx.level().objects?.find((o) => o.id === ref.id);
        if (!object || footprintOf(object)[0] * ctx.zoom() < OBJECT_ENDS_MIN_PX) return null;
        return { object, ends: objectEnds(object) };
    };
    const lengthHandles = (): OverlayItem[] =>
        (lengthEnds()?.ends ?? []).map(({ position }) => ({
            type: 'marker',
            position,
            kind: 'edge',
            style: midpointHandle,
        }));
    const lengthEndAt = (point: Vec2) => {
        const target = lengthEnds();
        const hit = target?.ends.find(({ position }) => reaches(position, point));
        return target && hit ? { object: target.object, end: hit.end } : null;
    };
    const lengthTo = (gesture: Extract<Gesture, { kind: 'length' }>, input: PointerInput) => {
        const { start, end, from, tx } = gesture;
        const { grid } = ctx.editor.getDocument();
        const changes = dragObjectEnd(
            start,
            end,
            [input.point[0] - from[0], input.point[1] - from[1]],
            grid.snap && !input.alt ? grid.step : undefined,
        );
        tx.exec({
            type: 'object.update',
            levelId: ctx.levelId(),
            objectId: start.id,
            changes,
        });
        const now = ctx.level().objects?.find((o) => o.id === start.id) ?? start;
        const [length] = footprintOf(now);
        ctx.setOverlay([
            ...frame(),
            {
                type: 'label',
                position: [input.point[0], input.point[1] - SIZE_LABEL_PX / ctx.zoom()],
                text: formatLength(length, ctx.units(), ctx.i18n()),
            },
        ]);
    };

    /** A diagonal resize cursor along the line from the image's centre to its corner, on screen. */
    const resizeCursor = (corners: Vec2[], corner: number) => {
        const [cx, cy] = [
            (corners[0]![0] + corners[2]![0]) / 2,
            (corners[0]![1] + corners[2]![1]) / 2,
        ];
        const [dx, dy] = [corners[corner]![0] - cx, corners[corner]![1] - cy];
        // Plan Y goes up and screen Y down: up-right on screen is +x, +y here.
        return dx * dy > 0 ? 'nesw-resize' : 'nwse-resize';
    };
    const scaleTo = (scale: Extract<Gesture, { kind: 'scale' }>, input: PointerInput) => {
        const { start, corner, tx } = scale;
        const [w, h] = start.size!;
        const pixels: Vec2[] = [
            [0, h],
            [w, h],
            [w, 0],
            [0, 0],
        ];
        const fixed: Vec2 = input.alt ? [w / 2, h / 2] : pixels[(corner + 2) % 4]!;
        const anchor = underlayToWorld(start, fixed);
        const from = underlayToWorld(start, pixels[corner]!);
        // Only the pointer's progress along the diagonal counts, so the proportions hold.
        const d: Vec2 = [from[0] - anchor[0], from[1] - anchor[1]];
        const along =
            ((input.point[0] - anchor[0]) * d[0] + (input.point[1] - anchor[1]) * d[1]) /
            (d[0] * d[0] + d[1] * d[1]);
        const factor = Math.max(along, UNDERLAY_MIN_SIDE / (Math.max(w, h) * start.scale));
        const next = start.scale * factor;
        // The image's top-left pixel, placed so that the fixed point stays where it was.
        const [x, y] = [fixed[0] * next, -fixed[1] * next];
        const [cos, sin] = [Math.cos(start.rotation), Math.sin(start.rotation)];
        const position: Vec2 = [anchor[0] - (x * cos - y * sin), anchor[1] - (x * sin + y * cos)];
        tx.exec({
            type: 'underlay.update',
            levelId: ctx.levelId(),
            underlayId: start.id,
            changes: { scale: next, position },
        });
        ctx.setOverlay([
            ...frame(),
            {
                type: 'label',
                position: [input.point[0], input.point[1] - SIZE_LABEL_PX / ctx.zoom()],
                text: formatSize(w * next, h * next, ctx.units(), ctx.i18n()),
            },
        ]);
    };

    const activeCorner = (ref: ShapedRef) =>
        active && sameRef(active.ref, ref) ? active.corner : null;
    /** The side handles worth showing: on edges long enough on screen. */
    const sideHandles = (shape: Shape) =>
        ringsOf(shape).flatMap((ring, r) =>
            midpoints(ring).flatMap((position, edge) => {
                const [p, q] = [ring[edge]!, ring[(edge + 1) % ring.length]!];
                const long = Math.hypot(q[0] - p[0], q[1] - p[1]) * ctx.zoom() >= MIDPOINT_MIN_PX;
                return long ? [{ ring: r, edge, position }] : [];
            }),
        );
    const shapeHandles = (): OverlayItem[] => {
        const target = editable();
        if (!target) return [];
        const highlighted = activeCorner(target.ref);
        return [
            ...ringsOf(target.shape).flatMap((ring, r) =>
                ring.map((position, index): OverlayItem => ({
                    type: 'marker',
                    position,
                    kind: 'vertex',
                    style:
                        highlighted?.ring === r && highlighted.index === index
                            ? activeHandle
                            : snapMarker,
                })),
            ),
            ...sideHandles(target.shape).map(({ position }): OverlayItem => ({
                type: 'marker',
                position,
                kind: 'edge',
                style: midpointHandle,
            })),
        ];
    };
    /** The corner, else the side handle, of the editable element under `point`. */
    const handleAt = (point: Vec2) => {
        const target = editable();
        if (!target) return null;
        const near = (p: Vec2) => Math.hypot(p[0] - point[0], p[1] - point[1]);
        let corner: { corner: Corner; distance: number } | null = null;
        ringsOf(target.shape).forEach((ring, r) =>
            ring.forEach((p, index) => {
                const distance = near(p);
                if (distance <= ctx.hitTolerance() && (!corner || distance < corner.distance))
                    corner = { corner: { ring: r, index }, distance };
            }),
        );
        if (corner) return { ...target, corner: (corner as { corner: Corner }).corner };
        const side = sideHandles(target.shape)
            .filter((h) => near(h.position) <= ctx.hitTolerance())
            .sort((a, b) => near(a.position) - near(b.position))[0];
        return side ? { ...target, side } : null;
    };

    /**
     * The Level to snap a reshape against: without the dragged corner, or without the whole
     * element while a side moves, so the shape cannot stick to itself.
     */
    const snapLevel = (ref: ShapedRef, shape: Shape | null): Level => {
        const level = ctx.level();
        if (ref.kind === 'stop') return level;
        const list = ref.kind === 'zone' ? 'zones' : 'obstacles';
        const others = (level[list] as { id: string; shape: Shape }[]).filter(
            (e) => e.id !== ref.id,
        );
        const own = (level[list] as { id: string; shape: Shape }[]).find((e) => e.id === ref.id);
        return {
            ...level,
            [list]: shape && own ? [...others, { ...own, shape }] : others,
        };
    };

    const reshapeTo = (reshape: Extract<Gesture, { kind: 'reshape' }>, input: PointerInput) => {
        const { ref, start, handle, tx } = reshape;
        let next: Shape | undefined;
        let target;
        if (handle.type === 'corner') {
            const { ring, index } = handle.corner;
            const r = ringsOf(start)[ring]!;
            const withoutCorner = withRing(
                start,
                ring,
                r.filter((_, i) => i !== index),
            );
            target = ctx.snap(input, { level: snapLevel(ref, withoutCorner) });
            const square = rectangleSides(r) !== undefined && !input.shift;
            const moved = square
                ? dragRectangleCorner(r, index, target.point)
                : moveCorner(r, index, target.point);
            next = moved && withRing(start, ring, moved);
        } else {
            target = ctx.snap(input, { level: snapLevel(ref, null) });
            const r = ringsOf(start)[handle.ring]!;
            const moved = dragRectangleSide(r, handle.edge, target.point);
            next = moved && withRing(start, handle.ring, moved);
        }
        if (next && holesValid(next)) {
            const command = reshapeCommand(ctx.editor.getDocument(), ref, next);
            if (command) tx.exec(command);
        }
        ctx.setOverlay([
            ...shapeHandles(),
            ...(target.kind === 'none'
                ? []
                : [
                      {
                          type: 'marker' as const,
                          position: target.point,
                          kind: target.kind,
                          style: snapMarker,
                      },
                  ]),
        ]);
    };

    /** Starts reshaping at a handle; a side handle on a non-rectangle, or with Shift, adds a corner. */
    const startReshape = (
        hit: NonNullable<ReturnType<typeof handleAt>>,
        input: PointerInput,
    ): Gesture => {
        const tx = ctx.editor.begin();
        const { ref } = hit;
        if ('corner' in hit) {
            active = { ref, corner: hit.corner };
            return {
                kind: 'reshape',
                ref,
                start: hit.shape,
                handle: { type: 'corner', corner: hit.corner },
                tx,
            };
        }
        const { ring, edge } = hit.side;
        const r = ringsOf(hit.shape)[ring]!;
        if (rectangleSides(r) !== undefined && !input.shift) {
            active = null;
            return {
                kind: 'reshape',
                ref,
                start: hit.shape,
                handle: { type: 'side', ring, edge },
                tx,
            };
        }
        const start = withRing(hit.shape, ring, insertCorner(r, edge));
        const command = reshapeCommand(ctx.editor.getDocument(), ref, start);
        if (command) tx.exec(command);
        const corner = { ring, index: edge + 1 };
        active = { ref, corner };
        return { kind: 'reshape', ref, start, handle: { type: 'corner', corner }, tx };
    };

    /** The selection frame and its rotation handle. */
    const frame = (): OverlayItem[] => {
        const b = bounds();
        if (!b) return [];
        const [handle, foot] = handlePosition(b);
        return [
            {
                type: 'line',
                closed: true,
                points: [
                    [b.minX, b.minY],
                    [b.maxX, b.minY],
                    [b.maxX, b.maxY],
                    [b.minX, b.maxY],
                ],
                style: { ...previewLine, strokeWidth: 1 },
            },
            {
                type: 'line',
                points: [foot, handle],
                style: { ...previewLine, strokeWidth: 1 },
            },
            { type: 'marker', position: handle, kind: 'node', style: snapMarker },
            ...selectionLabels(),
            ...shapeHandles(),
            ...wallEndHandles(),
            ...underlayHandles(),
            ...lengthHandles(),
        ];
    };
    const showFrame = () => ctx.setOverlay(frame());

    /** The selection and the Objects its Zones carry with them (ADR-0040). */
    const selectionWithCarried = (): ElementRef[] => {
        const selected = ctx.selection();
        const zoneIds = new Set(selected.filter((r) => r.kind === 'zone').map((r) => r.id));
        const levelId = ctx.levelId();
        const carried = objectsInZones(ctx.level(), zoneIds)
            .map((o): ElementRef => ({ kind: 'object', id: o.id, levelId }))
            .filter((ref) => !selected.some((s) => sameRef(s, ref)));
        return [...selected, ...carried];
    };

    const rotate = (pivot: Vec2, angle: number, tx?: Transaction) => {
        const command = rotateCommand(
            ctx.editor.getDocument(),
            ctx.levelId(),
            selectionWithCarried(),
            pivot,
            angle,
        );
        return command ? (tx ?? ctx.editor).exec(command).ok : false;
    };

    const hitAt = (point: Vec2): ElementRef | null => {
        if (objectsOnly) {
            const object = objectAt(ctx.level(), point);
            return object ? { kind: 'object', id: object.id, levelId: ctx.levelId() } : null;
        }
        return hitTest(ctx.editor.getDocument(), ctx.levelId(), point, ctx.hitTolerance(), {
            objects: true,
        });
    };

    const currentLevel = () => ctx.editor.getDocument().levels.find((l) => l.id === ctx.levelId());

    const isSelected = (ref: ElementRef) => ctx.selection().some((s) => sameRef(s, ref));

    const startDrag = (pending: Extract<Gesture, { kind: 'pending' }>, input: PointerInput) => {
        if (!pending.hit) {
            gesture = { kind: 'box', start: pending.start };
            return;
        }
        // A lone Wall Node snaps to where it is dropped; anything else moves by grid steps.
        const lone = ctx.selection().length === 1;
        const node = pending.hit.kind === 'wallNode' && lone ? pending.hit : null;
        const hitId = pending.hit.id;
        const object =
            pending.hit.kind === 'object' && lone
                ? ctx.level().objects?.find((o) => o.id === hitId)
                : undefined;
        const selected = ctx.selection();
        const carriedIds = new Set(
            selectionWithCarried()
                .slice(selected.length)
                .map((r) => r.id),
        );
        const carried = (ctx.level().objects ?? []).filter((o) => carriedIds.has(o.id));
        gesture = {
            kind: 'move',
            start: pending.start,
            tx: ctx.editor.begin(),
            applied: [0, 0],
            node,
            ...(object && { object }),
            ...(carried.length > 0 && { carried }),
        };
        moveTo(input);
    };

    const moveTo = (input: PointerInput) => {
        const move = gesture;
        if (move?.kind !== 'move') return;
        if (move.object) {
            // A lone Object: against a Wall near it, otherwise its centre on the grid (ADR-0040).
            const { object } = move;
            const wanted: Vec2 = [
                object.position[0] + input.point[0] - move.start[0],
                object.position[1] + input.point[1] - move.start[1],
            ];
            const placed = placeObject(ctx.level(), object.type, wanted, {
                rotation: object.rotation,
                free: input.alt ?? false,
                grid: ctx.editor.getDocument().grid,
                ...(object.length !== undefined && { length: object.length }),
            });
            move.tx.exec({
                type: 'object.update',
                levelId: ctx.levelId(),
                objectId: object.id,
                changes: { position: placed.position, rotation: placed.rotation },
            });
            return;
        }
        let total: Vec2;
        if (move.node) {
            const nodeId = move.node.id;
            const node = ctx.level().wallNodes.find((n) => n.id === nodeId);
            if (!node) return;
            const target = ctx.snap(input, { exclude: new Set([node.id]) });
            move.target = target;
            const origin: Vec2 = [
                node.position[0] - move.applied[0],
                node.position[1] - move.applied[1],
            ];
            total = [target.point[0] - origin[0], target.point[1] - origin[1]];
            ctx.setOverlay(
                target.kind === 'none'
                    ? []
                    : [
                          {
                              type: 'marker',
                              position: target.point,
                              kind: target.kind,
                              style: snapMarker,
                          },
                      ],
            );
        } else {
            total = ctx.gridDelta(
                [input.point[0] - move.start[0], input.point[1] - move.start[1]],
                input.alt ?? false,
            );
        }
        const step: Vec2 = [total[0] - move.applied[0], total[1] - move.applied[1]];
        if (step[0] !== 0 || step[1] !== 0) {
            const doc = ctx.editor.getDocument();
            const command = moveCommand(doc, ctx.levelId(), ctx.selection(), step);
            if (command && move.tx.exec(command).ok) move.applied = total;
        }
        if (move.carried) carry(move, input.alt ? [0, 0] : move.applied);
    };

    /** The Objects a dragged Zone carries, `offset` from where they stood as the drag began. */
    const carry = (move: Extract<Gesture, { kind: 'move' }>, offset: Vec2) => {
        const levelId = ctx.levelId();
        const now = new Map((ctx.level().objects ?? []).map((o) => [o.id, o.position]));
        for (const object of move.carried ?? []) {
            const position: Vec2 = [object.position[0] + offset[0], object.position[1] + offset[1]];
            const at = now.get(object.id);
            if (!at || (at[0] === position[0] && at[1] === position[1])) continue;
            move.tx.exec({
                type: 'object.update',
                levelId,
                objectId: object.id,
                changes: { position },
            });
        }
    };

    /**
     * A Wall Node dropped on another joins it; one dropped on a Wall splits it there and joins
     * the new node. Part of the drag's transaction, so one undo step.
     */
    const joinDropped = (move: Extract<Gesture, { kind: 'move' }>) => {
        const { node, target, tx } = move;
        if (!node || !target) return;
        const levelId = ctx.levelId();
        let into: string | undefined;
        if (target.kind === 'node' && target.ref?.kind === 'wallNode') {
            into = target.ref.id;
        } else {
            const level = ctx.level();
            const position = level.wallNodes.find((n) => n.id === node.id)?.position;
            const host =
                position &&
                wallAt(level, position, (wall) => wall.a === node.id || wall.b === node.id);
            if (!host || host.offset < 1e-6 || host.offset > host.length - 1e-6) return;
            into = newId();
            const split = tx.exec({
                type: 'wall.split',
                levelId,
                wallId: host.wallId,
                offset: host.offset,
                nodeId: into,
            });
            if (!split.ok) return;
        }
        if (into === node.id) return;
        if (tx.exec({ type: 'wallNode.merge', levelId, nodeId: node.id, into }).ok) {
            ctx.select([{ kind: 'wallNode', id: into, levelId }]);
        }
    };

    return {
        pointerDown(input) {
            const b = bounds();
            if (b) {
                const [handle] = handlePosition(b);
                const nearHandle =
                    Math.hypot(input.point[0] - handle[0], input.point[1] - handle[1]) <=
                    ctx.hitTolerance() * 1.5;
                if (nearHandle) {
                    const pivot = center(b);
                    const startAngle = Math.atan2(
                        input.point[1] - pivot[1],
                        input.point[0] - pivot[0],
                    );
                    const selection = ctx.selection();
                    const objectStart = selection.every((r) => r.kind === 'object')
                        ? currentLevel()?.objects?.find((o) => o.id === selection[0]?.id)?.rotation
                        : undefined;
                    gesture = {
                        kind: 'rotate',
                        pivot,
                        startAngle,
                        tx: ctx.editor.begin(),
                        applied: 0,
                        start: ctx.editor.getDocument(),
                        ...(objectStart !== undefined && { objectStart }),
                        withCarried: selectionWithCarried(),
                    };
                    return;
                }
            }
            // Above everything, so a corner under a Zone is still the Underlay's.
            const corner = underlayCornerAt(input.point);
            if (corner) {
                gesture = {
                    kind: 'scale',
                    start: corner.underlay,
                    corner: corner.corner,
                    tx: ctx.editor.begin(),
                };
                return;
            }
            const lengthEnd = lengthEndAt(input.point);
            if (lengthEnd) {
                gesture = {
                    kind: 'length',
                    start: lengthEnd.object,
                    end: lengthEnd.end,
                    from: input.point,
                    dragging: false,
                    tx: ctx.editor.begin(),
                };
                return;
            }
            const handle = handleAt(input.point);
            if (handle) {
                gesture = startReshape(handle, input);
                showFrame();
                return;
            }
            active = null;
            const hit = hitAt(input.point);
            if (input.meta) {
                // Nothing is picked or moved yet: a drag becomes a box even over a Zone.
                gesture = {
                    kind: 'pending',
                    start: input.point,
                    hit: null,
                    wasSelected: false,
                    shift: input.shift ?? false,
                    boxFrom: { under: hit },
                };
                return;
            }
            const wasSelected = hit !== null && isSelected(hit);
            if (hit && input.shift) {
                ctx.select(
                    wasSelected
                        ? ctx.selection().filter((s) => !sameRef(s, hit))
                        : [...ctx.selection(), hit],
                );
            } else if (hit && !wasSelected) {
                ctx.select([hit]);
            }
            gesture = {
                kind: 'pending',
                start: input.point,
                hit,
                wasSelected,
                shift: input.shift ?? false,
            };
        },
        pointerMove(input) {
            if (!gesture) {
                const corner = underlayCornerAt(input.point);
                const lengthEnd = corner ? null : lengthEndAt(input.point);
                ctx.setCursor(
                    corner
                        ? resizeCursor(corner.corners, corner.corner)
                        : lengthEnd
                          ? lengthCursor(lengthEnd.object.rotation)
                          : wallEndAt(input.point)
                            ? 'move'
                            : null,
                );
                ctx.setHover(corner || lengthEnd ? null : hitAt(input.point));
                return;
            }
            if (gesture.kind === 'scale') {
                scaleTo(gesture, input);
                return;
            }
            if (gesture.kind === 'length') {
                const { from } = gesture;
                const moved = Math.hypot(input.point[0] - from[0], input.point[1] - from[1]);
                if (!gesture.dragging && moved < DRAG_PX / ctx.zoom()) return;
                gesture.dragging = true;
                lengthTo(gesture, input);
                return;
            }
            if (gesture.kind === 'reshape') {
                reshapeTo(gesture, input);
                return;
            }
            if (gesture.kind === 'rotate') {
                const { pivot, startAngle } = gesture;
                const raw =
                    Math.atan2(input.point[1] - pivot[1], input.point[0] - pivot[0]) - startAngle;
                const angle = input.alt
                    ? raw
                    : gesture.objectStart !== undefined
                      ? objectTurn(currentLevel(), gesture.objectStart, raw)
                      : Math.round(raw / ROTATE_STEP) * ROTATE_STEP;
                if (angle === gesture.applied) return;
                // The whole turn from where it began, so rounding never builds up step by step.
                const command = rotateCommand(
                    gesture.start,
                    ctx.levelId(),
                    input.alt ? ctx.selection() : gesture.withCarried,
                    pivot,
                    angle,
                );
                if (command && gesture.tx.exec(command).ok) gesture.applied = angle;
                return;
            }
            if (gesture.kind === 'pending') {
                const moved = Math.hypot(
                    input.point[0] - gesture.start[0],
                    input.point[1] - gesture.start[1],
                );
                if (moved < DRAG_PX / ctx.zoom()) return;
                if (gesture.shift && gesture.hit) return; // Shift-press toggles; it does not drag.
                startDrag(gesture, input);
            }
            if (gesture.kind === 'move') moveTo(input);
            if (gesture.kind === 'box') {
                const [a, b] = [gesture.start, input.point];
                ctx.setOverlay([
                    {
                        type: 'polygon',
                        shape: { outer: [a, [b[0], a[1]], b, [a[0], b[1]]] },
                        style: previewFill,
                    },
                ]);
            }
        },
        pointerUp(input) {
            const done = gesture;
            gesture = null;
            if (!done) return;
            if (
                done.kind === 'move' ||
                done.kind === 'rotate' ||
                done.kind === 'reshape' ||
                done.kind === 'scale' ||
                done.kind === 'length'
            ) {
                if (done.kind === 'move') joinDropped(done);
                done.tx.commit();
                showFrame();
            } else if (done.kind === 'box') {
                const inBox = refsInBox(ctx.level(), done.start, input.point).filter(
                    (r) => !objectsOnly || r.kind === 'object',
                );
                ctx.select(
                    input.shift
                        ? [...ctx.selection(), ...inBox.filter((r) => !isSelected(r))]
                        : inBox,
                );
                showFrame();
            } else if (done.boxFrom) {
                // A ⌘-click with no drag: a plain click (Shift adds or removes).
                const under = done.boxFrom.under;
                if (!under) {
                    if (!done.shift) ctx.select([]);
                } else if (done.shift) {
                    ctx.select(
                        isSelected(under)
                            ? ctx.selection().filter((s) => !sameRef(s, under))
                            : [...ctx.selection(), under],
                    );
                } else {
                    ctx.select([under]);
                }
                showFrame();
            } else if (!done.hit && !done.shift) {
                ctx.select([]);
            } else if (done.hit && done.wasSelected && !done.shift) {
                ctx.select([done.hit]);
            }
        },
        keyDown({ key }) {
            if (key === 'Escape' && gesture && 'tx' in gesture) {
                // Mid-drag: back to where things were, still selected, and nothing to undo.
                gesture.tx.cancel();
                gesture = null;
                showFrame();
                return true;
            }
            const target = editable();
            const corner = target && activeCorner(target.ref);
            if ((key === 'Delete' || key === 'Backspace') && target && corner) {
                const next = removeCorner(target.shape, corner);
                if (!next) {
                    ctx.setMessage('A shape needs at least three corners.');
                    return true;
                }
                const command = reshapeCommand(ctx.editor.getDocument(), target.ref, next);
                if (command && ctx.editor.exec(command).ok) {
                    active = null;
                    showFrame();
                }
                return true;
            }
            if (key === 'Escape' && corner) {
                active = null;
                showFrame();
                return true;
            }
            if (key === 'Delete' || key === 'Backspace') {
                if (ctx.selection().length === 0) return false;
                ctx.requestDelete();
                return true;
            }
            if (key === 'Escape' && ctx.selection().length > 0) {
                ctx.select([]);
                return true;
            }
            if (key === 'f' || key === 'F') {
                const part = key === 'F' ? 'hinge' : 'swing';
                const commands = flipDoorCommands(ctx.level(), ctx.selection(), part);
                if (commands.length === 0) return false;
                const tx = ctx.editor.begin();
                for (const command of commands) tx.exec(command);
                tx.commit();
                return true;
            }
            if (key === 'r' || key === 'R') {
                const b = bounds();
                if (!b) return false;
                const selection = ctx.selection();
                const continuing =
                    lastTurn !== null &&
                    lastTurn.doc === ctx.editor.getDocument() &&
                    lastTurn.selection === selection;
                // A lone Object turns in place, about its own centre.
                const lone =
                    selection.length === 1 && selection[0]!.kind === 'object'
                        ? currentLevel()?.objects?.find((o) => o.id === selection[0]!.id)?.position
                        : undefined;
                const pivot = continuing
                    ? lastTurn!.pivot
                    : (lone ?? quarterTurnPivot(center(b), ctx.editor.getDocument().grid));
                if (rotate(pivot, key === 'R' ? -Math.PI / 2 : Math.PI / 2)) {
                    lastTurn = { doc: ctx.editor.getDocument(), selection, pivot };
                }
                return true;
            }
            return false;
        },
        refresh() {
            if (!gesture) showFrame();
        },
        cancel() {
            if (gesture && 'tx' in gesture) gesture.tx.cancel();
            gesture = null;
            ctx.setOverlay([]);
            ctx.setCursor(null);
        },
    };
}

/** The resize cursor nearest an Object's own X, turned `rotation` degrees counter-clockwise. */
function lengthCursor(rotation: number): string {
    const cursors = ['ew-resize', 'nesw-resize', 'ns-resize', 'nwse-resize'];
    return cursors[Math.round(rotation / 45) % 4]!;
}

/** How near, in degrees, an Object's turn catches the angle of a Wall (ADR-0040 update). */
const WALL_SNAP_DEGREES = 3;
/** The whole angles, degrees, an Object's turn snaps to away from Walls: square to the plan. */
const OBJECT_STEP_DEGREES = 15;

/**
 * The turn, radians, for Objects turned by `raw` radians from `start` degrees: lined up with the
 * nearest Wall (its sides along or across it) within a few degrees, otherwise at a whole 15°
 * angle, so a desk at 67.2° can still go back to 90°.
 */
function objectTurn(level: Level | undefined, start: number, raw: number): number {
    const target = start + (raw * 180) / Math.PI;
    const nodes = new Map((level?.wallNodes ?? []).map((n) => [n.id, n.position]));
    let nearest: number | undefined;
    for (const wall of level?.walls ?? []) {
        const [a, b] = [nodes.get(wall.a), nodes.get(wall.b)];
        if (!a || !b) continue;
        const along = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
        // How far the target is from the Wall's angle, within a quarter turn either way.
        const off = ((((target - along) % 90) + 135) % 90) - 45;
        if (
            Math.abs(off) <= WALL_SNAP_DEGREES &&
            (nearest === undefined || Math.abs(off) < Math.abs(nearest))
        )
            nearest = off;
    }
    const snapped =
        nearest !== undefined
            ? target - nearest
            : Math.round(target / OBJECT_STEP_DEGREES) * OBJECT_STEP_DEGREES;
    return ((snapped - start) * Math.PI) / 180;
}

/**
 * A pivot about which a quarter turn maps grid points to grid points: both coordinates whole
 * grid steps, or both half steps. The exact centre is kept when it already qualifies (so a
 * square booth turns in place); otherwise its half coordinate is rounded to a grid line.
 */
function quarterTurnPivot(center: Vec2, grid: { step: number; snap: boolean }): Vec2 {
    if (!grid.snap || grid.step <= 0) return center;
    const halves = center.map((v) => Math.round((v / grid.step) * 2)) as [number, number];
    const [hx, hy] = halves;
    const sameKind = hx % 2 === hy % 2 || (hx % 2 !== 0 && hy % 2 !== 0);
    const units: Vec2 = sameKind
        ? [hx / 2, hy / 2]
        : [hx % 2 === 0 ? hx / 2 : Math.round(hx / 2), hy % 2 === 0 ? hy / 2 : Math.round(hy / 2)];
    return [Number((units[0] * grid.step).toFixed(9)), Number((units[1] * grid.step).toFixed(9))];
}
