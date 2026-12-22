import {
    containsPoint,
    objectZone,
    type Connection,
    resolveOpening,
    standSides,
    rectangle,
    wallOutlines,
    type ElementRef,
    type AreaformDocument,
    type Id,
    type Level,
    type Opening,
    type Shape,
    type Vec2,
    type Zone,
} from '@areaform/core';
import {
    layoutStopIcon,
    layoutZoneLabel,
    type LabelMeasure,
    type LabelResolver,
} from './labels.ts';
import { footprintOf, objectType } from '@areaform/objects';
import type { Box } from './camera.ts';
import {
    defaultTheme,
    drawnZoneColor,
    mergeStyles,
    themeWithCategories,
    type Style,
    type Theme,
} from './theme.ts';

/** One thing to draw, in plan coordinates (metres, Y-up), listed in paint order. */
export type SceneItem =
    | {
          type: 'polygon';
          ref: ElementRef;
          shape: Shape;
          style: Style;
          /** Which piece of its element, when it is drawn as several: a stand's sides. */
          part?: string;
      }
    | {
          type: 'opening';
          ref: ElementRef;
          kind: Opening['kind'];
          position: Vec2;
          angle: number;
          width: number;
          /** How far the gap reaches across the wall, metres. */
          depth: number;
          /** For doors: the jamb the leaf hangs from, along `angle` (`start` is at −width/2). */
          hinge: 'start' | 'end';
          /** For doors: the side the leaf opens to, looking along `angle`. */
          swing: 'left' | 'right';
          /**
           * The side (looking along `angle`) inside the Outline, when only one side is: an
           * entrance points in from there, an emergency exit out. Absent for inner Openings.
           */
          inside?: 'left' | 'right';
          /** Stands in no Wall: drawn as a narrow gap in the line it crosses, not a Wall's depth. */
          free?: true;
          style: Style;
      }
    | {
          type: 'label';
          ref: ElementRef;
          text: string;
          /** One or two lines, centred one below the other. */
          lines: string[];
          position: Vec2;
          /** Font height, metres. */
          size: number;
          style: Style;
          halo?: Halo;
      }
    /**
     * An icon: a Connection's in one of its Stops, or a Zone Category's above the Zone's name. SVG
     * markup drawn as a one-colour silhouette in `style.stroke`, centred, `size` metres across.
     */
    | {
          type: 'icon';
          ref: ElementRef;
          /** The Connection's kind; absent for a Zone's icon. */
          kind?: Connection['kind'];
          svg: string;
          position: Vec2;
          size: number;
          style: Style;
          halo?: Halo;
      }
    /**
     * An Object (ADR-0040): its footprint, `size` metres before turning, turned by `angle` about
     * `position`; round for a plant. In the Editor its front is marked with a bar along that side.
     */
    | {
          type: 'object';
          ref: ElementRef;
          position: Vec2;
          /** Width and depth as in the catalogue, before turning. */
          size: [number, number];
          /** Radians counter-clockwise on the plan: the Object's rotation. */
          angle: number;
          round?: true;
          /** Marks its front: a bar along the side that faces south before turning (−y). */
          front?: true;
          /** The front bar's look (`stroke`, `strokeWidth` in pixels). */
          frontStyle?: Style;
          style: Style;
      }
    /** A host's logo on a Zone, in its own colours: SVG markup fitted whole into the box, centred. */
    | {
          type: 'logo';
          ref: ElementRef;
          svg: string;
          position: Vec2;
          /** Metres. */
          width: number;
          height: number;
          /** 0–1; 1 when absent. */
          opacity?: number;
      }
    | {
          type: 'image';
          ref: ElementRef;
          src: string;
          position: Vec2;
          scale: number;
          rotation: number;
          opacity: number;
      };

/** The band round a Zone's name or icon (ADR-0010 update). */
export interface Halo {
    color: string;
    /** Screen pixels out from the text's edge. */
    width: number;
}

/** A host's runtime look for an Element (e.g. booth status); never saved. */
export type StyleResolver = (ref: ElementRef, element: unknown) => Style | undefined;

/**
 * Turns an Underlay's `src` (a URL, a relative path or an asset id) into a URL the browser can
 * load, e.g. a file the host holds as a `blob:` URL. The Document keeps the original `src`.
 */
export type AssetResolver = (src: string) => string;

export interface SceneOptions {
    /** Current camera zoom, screen pixels per metre; drives level-of-detail. */
    zoom: number;
    theme?: Theme;
    styleResolver?: StyleResolver;
    resolveAsset?: AssetResolver;
    highlight?: ElementRef[];
    /**
     * Zones to bring forward, by id (ADR-0038): they keep their look with a thick outline and
     * every other Zone goes pale. None, or an empty list, focuses nothing.
     */
    focus?: readonly Id[];
    /** Measures label text; the browser's canvas by default. */
    measure?: LabelMeasure;
    /** A host's runtime names and logos for Zones. */
    labelResolver?: LabelResolver;
    /**
     * How furniture is drawn (ADR-0040): `edit`, footprints with their fronts marked, to place
     * them by; `faint` (default), a shade on the floor for visitors; `off`, not at all.
     */
    objects?: 'edit' | 'faint' | 'off';
}

/** Below this, in screen pixels across its narrow side, an Object's front is not marked. */
const OBJECT_FRONT_MIN_PX = 6;

const refKey = (ref: ElementRef) => `${ref.kind}:${ref.id}:${'levelId' in ref ? ref.levelId : ''}`;

export function buildScene(doc: AreaformDocument, levelId: Id, options: SceneOptions): SceneItem[] {
    const level = doc.levels.find((l) => l.id === levelId);
    if (!level) return [];
    // The Space's own categories over the Theme's (ADR-0018).
    const theme = themeWithCategories(options.theme ?? defaultTheme, doc);
    const highlighted = new Set((options.highlight ?? []).map(refKey));
    const focused = new Set(options.focus ?? []);
    /** The focus look of a Zone: forward, faded, or none when nothing is focused. */
    const focusOf = (zone: Zone) =>
        focused.size === 0 ? undefined : focused.has(zone.id) ? theme.focus : theme.unfocused;
    const { zoom } = options;
    const style = (ref: ElementRef, element: unknown, ...base: (Style | undefined)[]): Style =>
        mergeStyles(
            ...base,
            options.styleResolver?.(ref, element),
            // A focus outranks the host's look, so a picked category shows whatever the status colours.
            ref.kind === 'zone' ? focusOf(element as Zone) : undefined,
            highlighted.has(refKey(ref)) ? theme.highlight : undefined,
        );
    const visible = (metres: number) => metres * zoom >= theme.minFeaturePx;

    const items: SceneItem[] = [];

    const outlineRef: ElementRef = { kind: 'level', id: levelId };
    items.push({
        type: 'polygon',
        ref: outlineRef,
        shape: level.outline,
        style: style(outlineRef, level, theme.outline),
    });

    // Above the opaque floor fill, below everything drawn on the floor.
    for (const underlay of level.underlays) {
        const { position, scale, rotation, opacity } = underlay;
        const ref: ElementRef = { kind: 'underlay', id: underlay.id, levelId };
        const src = options.resolveAsset?.(underlay.src) ?? underlay.src;
        items.push({ type: 'image', ref, src, position, scale, rotation, opacity });
    }

    /** Each Zone's colour as drawn on the floor, for the halo round its name. */
    const floorColor = theme.outline.fill ?? '#ffffff';
    const drawnFill = new Map<Id, string>();
    for (const zone of level.zones) {
        const ref: ElementRef = { kind: 'zone', id: zone.id, levelId };
        const zoneStyle = style(
            ref,
            zone,
            theme.zone,
            zone.category !== undefined ? theme.categories[zone.category] : undefined,
            zone.restricted ? theme.restricted : undefined,
            zone.style,
        );
        items.push({ type: 'polygon', ref, shape: zone.shape, style: zoneStyle });
        drawnFill.set(zone.id, drawnZoneColor(zoneStyle, floorColor));
    }

    for (const obstacle of level.obstacles) {
        if (!visible(extent(obstacle.shape))) continue;
        const ref: ElementRef = { kind: 'obstacle', id: obstacle.id, levelId };
        items.push({
            type: 'polygon',
            ref,
            shape: obstacle.shape,
            style: style(ref, obstacle, theme.obstacle),
        });
    }

    // Under the furniture: a shelf stands against a closed side, its back over the line.
    items.push(...standItems(level, theme, options, focusOf));
    items.push(...objectItems(level, theme, options, style));

    for (const connection of doc.connections) {
        for (const stop of connection.stops) {
            if (stop.levelId !== levelId) continue;
            const ref: ElementRef = { kind: 'stop', id: connection.id, levelId };
            items.push({
                type: 'polygon',
                ref,
                shape: stop.shape,
                style: style(ref, connection, theme.stop),
            });
        }
    }

    const wallShapes = wallOutlines(level);
    for (const wall of level.walls) {
        const shape = wallShapes.get(wall.id);
        if (!shape) continue;
        const ref: ElementRef = { kind: 'wall', id: wall.id, levelId };
        items.push({ type: 'polygon', ref, shape, style: style(ref, wall, theme.wall) });
    }

    const thickness = new Map(level.walls.map((w) => [w.id, w.thickness]));
    for (const opening of level.openings) {
        if (!visible(opening.width)) continue;
        const placement = resolveOpening(level, opening);
        if (!placement) continue;
        const ref: ElementRef = { kind: 'opening', id: opening.id, levelId };
        const depth =
            opening.host === 'wall'
                ? (thickness.get(opening.wallId) ?? theme.freeOpeningDepth)
                : theme.freeOpeningDepth;
        items.push({
            type: 'opening',
            ref,
            kind: opening.kind,
            position: placement.position,
            angle: placement.angle,
            width: opening.width,
            depth,
            hinge: opening.hinge ?? 'start',
            swing: opening.swing ?? 'left',
            ...insideSide(level, placement.position, placement.angle, depth),
            ...(opening.host === 'free' && { free: true as const }),
            style: style(
                ref,
                opening,
                theme.opening,
                opening.kind === 'emergency-exit' ? theme.emergencyExit : undefined,
            ),
        });
    }

    for (const connection of doc.connections) {
        for (const stop of connection.stops) {
            if (stop.levelId !== levelId) continue;
            const ref: ElementRef = { kind: 'stop', id: connection.id, levelId };
            const { position, size } = layoutStopIcon(stop.shape, theme);
            if (size * zoom < theme.minLabelPx) continue;
            items.push({
                type: 'icon',
                ref,
                kind: connection.kind,
                svg: theme.connectionIcons[connection.kind],
                position,
                size,
                style: style(ref, connection, theme.connectionIcon),
            });
        }
    }

    for (const zone of level.zones) {
        const labels = zoneLabel(
            zone,
            levelId,
            theme,
            zoom,
            options.measure,
            options.labelResolver,
        );
        const { width, color } = theme.labelHalo;
        if (width > 0) {
            const halo = { color: color ?? drawnFill.get(zone.id) ?? floorColor, width };
            for (const item of labels)
                if (item.type === 'label' || item.type === 'icon') item.halo = halo;
        }
        // The names and pictures of Zones out of focus fade with them.
        if (focusOf(zone) === theme.unfocused) {
            const opacity = theme.unfocusedLabelOpacity;
            for (const item of labels) {
                if (item.type === 'logo') item.opacity = opacity;
                else if (item.type === 'label' || item.type === 'icon')
                    item.style = { ...item.style, opacity: (item.style.opacity ?? 1) * opacity };
            }
        }
        items.push(...labels);
    }

    return items;
}

/**
 * The Level's furniture, over the Zones and under the Walls. Types that tuck under others (chairs)
 * go first, so a desk covers the part of a chair pushed under it, as on an architect's plan. An
 * Object in a Zone the host hides (opacity 0) is left out with it, and fades with an unfocused one.
 */
function objectItems(
    level: Level,
    theme: Theme,
    options: SceneOptions,
    style: (ref: ElementRef, element: unknown, ...base: (Style | undefined)[]) => Style,
): SceneItem[] {
    const mode = options.objects ?? 'faint';
    const objects = level.objects ?? [];
    if (mode === 'off' || objects.length === 0) return [];
    const { zoom } = options;
    const focused = new Set(options.focus ?? []);
    const under: SceneItem[] = [];
    const over: SceneItem[] = [];
    for (const object of objects) {
        const type = objectType(object.type);
        const size = footprintOf(object);
        if (Math.max(...size) * zoom < theme.minFeaturePx) continue;
        const zone = objectZone(level, object);
        let floor: Style | undefined;
        if (zone) {
            const zoneRef: ElementRef = { kind: 'zone', id: zone.id, levelId: level.id };
            floor = options.styleResolver?.(zoneRef, zone);
            if (floor && (floor.opacity ?? 1) <= 0) continue;
        }
        const ref: ElementRef = { kind: 'object', id: object.id, levelId: level.id };
        const plant = type?.plant === true;
        const look =
            mode === 'edit'
                ? style(ref, object, theme.object, plant ? theme.plant : undefined)
                : style(ref, object, theme.objectFaint);
        // Outside the focused Zones, faded like their names, front bar and all.
        const fade =
            focused.size > 0 && !(zone && focused.has(zone.id)) ? theme.unfocusedLabelOpacity : 1;
        look.opacity = (look.opacity ?? 1) * fade;
        const marked = mode === 'edit' && !plant && Math.min(...size) * zoom >= OBJECT_FRONT_MIN_PX;
        const item: SceneItem = {
            type: 'object',
            ref,
            position: object.position,
            size,
            angle: (object.rotation * Math.PI) / 180,
            ...(plant && roundFootprint(size) && { round: true as const }),
            ...(marked && {
                front: true as const,
                frontStyle: {
                    ...theme.objectFront,
                    opacity: (theme.objectFront.opacity ?? 1) * fade,
                },
            }),
            style: look,
        };
        (type?.tucks ? under : over).push(item);
    }
    return [...under, ...over];
}

/**
 * A Zone's name and picture (category icon or host logo) as scene items, leaving out either one
 * too small at this zoom.
 */
function zoneLabel(
    zone: Zone,
    levelId: Id,
    theme: Theme,
    zoom: number,
    measure?: LabelMeasure,
    resolver?: LabelResolver,
): SceneItem[] {
    const override = resolver?.(zone);
    const layout = layoutZoneLabel(zone, theme, measure, override);
    if (!layout) return [];
    const ref: ElementRef = { kind: 'zone', id: zone.id, levelId };
    const colour = zone.labelColor ?? theme.label.fill;
    const items: SceneItem[] = [];
    const { name, icon } = layout;
    if (icon && icon.size * zoom >= theme.minLabelPx) {
        items.push(
            icon.logo
                ? {
                      type: 'logo',
                      ref,
                      svg: icon.svg,
                      position: icon.position,
                      width: icon.width,
                      height: icon.size,
                  }
                : {
                      type: 'icon',
                      ref,
                      svg: icon.svg,
                      position: icon.position,
                      size: icon.size,
                      style: colour !== undefined ? { stroke: colour } : {},
                  },
        );
    }
    if (name && name.size * zoom >= theme.minLabelPx) {
        items.push({
            type: 'label',
            ref,
            text: name.text,
            lines: name.lines,
            position: name.position,
            size: name.size,
            style: {
                ...theme.label,
                ...(zone.labelColor && { fill: zone.labelColor }),
                ...(override?.opacity !== undefined && { opacity: override.opacity }),
            },
        });
    }
    return items;
}

/**
 * The plan area each Zone name and picture drawn at this zoom covers, e.g. so editor labels and
 * handles can stay clear of it.
 */
export function zoneLabelBoxes(
    level: Level,
    zoom: number,
    theme: Theme = defaultTheme,
    measure?: LabelMeasure,
    resolver?: LabelResolver,
): Box[] {
    return level.zones.flatMap((zone) =>
        zoneLabel(zone, level.id, theme, zoom, measure, resolver).flatMap((item): Box[] => {
            let half: Vec2;
            if (item.type === 'label') {
                const { name } = layoutZoneLabel(zone, theme, measure, resolver?.(zone))!;
                half = [(name!.width * name!.size) / 2, (name!.height * name!.size) / 2];
            } else if (item.type === 'logo') half = [item.width / 2, item.height / 2];
            else if (item.type === 'icon') half = [item.size / 2, item.size / 2];
            else return [];
            const [x, y] = item.position;
            return [{ minX: x - half[0], minY: y - half[1], maxX: x + half[0], maxY: y + half[1] }];
        }),
    );
}

/** Largest side of a shape's bounding box, metres. */
function extent(shape: Shape): number {
    const xs = shape.outer.map((p) => p[0]);
    const ys = shape.outer.map((p) => p[1]);
    return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
}

/** Which side of an Opening is inside the Outline, probing just past each face of the gap. */
function insideSide(
    level: Level,
    [x, y]: Vec2,
    angle: number,
    depth: number,
): { inside?: 'left' | 'right' } {
    const reach = depth / 2 + 0.05;
    const [nx, ny] = [-Math.sin(angle) * reach, Math.cos(angle) * reach];
    const left = containsPoint(level.outline, [x + nx, y + ny]);
    const right = containsPoint(level.outline, [x - nx, y - ny]);
    if (left === right) return {};
    return { inside: left ? 'left' : 'right' };
}

/** A plant in a pot is drawn round; a long planter keeps its trough's shape. */
function roundFootprint([width, depth]: readonly [number, number]): boolean {
    return Math.max(width, depth) <= 1.5 * Math.min(width, depth);
}

/**
 * The closed sides of each stand (ADR-0043) as thin bands just inside its Zone's edge; open sides
 * have none, so a visitor sees where each booth is entered from. Drawn in the Theme's own look:
 * a host's colours for the booth do not paint them, and a booth it hides takes them with it.
 */
function standItems(
    level: Level,
    theme: Theme,
    options: SceneOptions,
    focusOf: (zone: Zone) => Style | undefined,
): SceneItem[] {
    const width = theme.standWidth;
    return level.zones.flatMap((zone) => {
        if (!zone.stand) return [];
        const ref: ElementRef = { kind: 'zone', id: zone.id, levelId: level.id };
        if ((options.styleResolver?.(ref, zone)?.opacity ?? 1) <= 0) return [];
        const pale = theme.unfocused.stroke;
        const look =
            focusOf(zone) === theme.unfocused && pale
                ? mergeStyles(theme.stand, { fill: pale })
                : theme.stand;
        return standSides(level, zone).flatMap((side): SceneItem[] => {
            if (side.open) return [];
            const centre: Vec2 = [
                (side.a[0] + side.b[0]) / 2 + (side.inward[0] * width) / 2,
                (side.a[1] + side.b[1]) / 2 + (side.inward[1] * width) / 2,
            ];
            const band = rectangle(centre, side.along, side.length, width);
            return [
                {
                    type: 'polygon',
                    ref,
                    part: `stand-${side.index}`,
                    shape: { outer: band },
                    style: look,
                },
            ];
        });
    });
}

/**
 * What tells a scene item from every other on the plan, for a renderer that keeps one drawn shape
 * per item: its type and element, and which part of the element when it is drawn as several.
 */
export function itemKey(item: SceneItem): string {
    const part = item.type === 'polygon' && item.part ? `:${item.part}` : '';
    return `${item.type}:${item.ref.kind}:${item.ref.id}${part}`;
}
