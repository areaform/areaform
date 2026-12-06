// The camera driven by the page (ADR-0030): what a host's `flyTo`, `lookAt` and `setProgress` name, found in
// the Document, and the 2D plan's pan and zoom for a 3D camera. Pure, so it is tested without a
// browser; the View moves the renderers. The View loads this module on the page's first move, so
// a page that never moves the camera does not download it: what it needs at once is in
// `pageCameraCore.ts`.
import {
    boundingBox,
    type AreaformDocument,
    type Id,
    type Vec2,
    type Viewpoint,
} from '@areaform/core';
import type { Camera, Viewport } from '@areaform/render-2d';
import {
    ease,
    FOV,
    frame,
    type Camera3D,
    type Orbit,
    type Vec3,
    type ViewPreset,
} from '@areaform/render-3d';

export {
    type CameraTarget,
    type FlightResult,
    type FlyToOptions,
    type FrameOptions,
    type LookAtOptions,
} from './pageCameraCore.ts';
// The 3D view's own pose helpers, loaded with the rest of the page's camera.
export { cameraOfPose, DEFAULT_FLIGHT, poseAlong } from '@areaform/render-3d';

/**
 * How much of the view's shorter side a Zone takes after `lookAt`: a smaller one brings the
 * camera closer, a bigger one sends it back, and one in between leaves the distance alone.
 */
export const ZONE_SHARE = { min: 0.4, max: 0.8 } as const;

/**
 * Half the 3D view's vertical field of view, in radians. `pageCameraCore.ts` has its own: were it
 * imported from there, the build would make a chunk of their shared code, one more request for
 * every page.
 */
const HALF_FOV = ((FOV / 2) * Math.PI) / 180;

/** The Viewpoint with this id, and its Level. */
export function findViewpoint(
    doc: AreaformDocument,
    id: Id,
): { viewpoint: Viewpoint; levelId: Id } | null {
    for (const level of doc.levels) {
        const viewpoint = level.viewpoints?.find((v) => v.id === id);
        if (viewpoint) return { viewpoint, levelId: level.id };
    }
    return null;
}

/** The middle of the Zone with this id, how big it is, and its Level. */
export function findZone(
    doc: AreaformDocument,
    id: Id,
): { center: Vec2; size: Vec2; levelId: Id } | null {
    for (const level of doc.levels) {
        const zone = level.zones.find((z) => z.id === id);
        if (!zone) continue;
        const box = boundingBox(zone.shape.outer);
        return {
            center: [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2],
            size: [box.maxX - box.minX, box.maxY - box.minY],
            levelId: level.id,
        };
    }
    return null;
}

/**
 * The 2D plan's centre and zoom showing what a 3D camera does: the point it looks at in the
 * middle, and the plan as wide across as the camera sees at that distance.
 */
export function camera2dOf(
    camera: Pick<Camera3D, 'position' | 'target'>,
    viewportHeight: number,
): { center: Vec2; zoom: number } {
    const { target } = camera;
    return {
        center: [target[0], -target[2]],
        zoom: zoomAtDistance(cameraDistance(camera), viewportHeight),
    };
}

/** Metres from a camera to the point it looks at. */
export function cameraDistance({
    position,
    target,
}: Pick<Camera3D, 'position' | 'target'>): number {
    return Math.hypot(position[0] - target[0], position[1] - target[1], position[2] - target[2]);
}

/** The 2D zoom that shows as much of the plan as a 3D camera this far away sees. */
export function zoomAtDistance(distance: number, viewportHeight: number): number {
    const seen = 2 * Math.max(distance, 0.01) * Math.tan(HALF_FOV);
    return Math.max(viewportHeight, 1) / seen;
}

/**
 * The 2D camera `t` (0 to 1, eased) of the way from `from` to `to`: the centre along a line, the
 * zoom by ratio so it feels even, within the camera's zoom limits.
 */
export function camera2dAt(from: Camera, to: { center: Vec2; zoom: number }, t: number): Camera {
    const e = ease(t);
    const limit = (zoom: number) => Math.min(from.maxZoom, Math.max(from.minZoom, zoom));
    const end = limit(to.zoom);
    return {
        ...from,
        center: [
            from.center[0] + (to.center[0] - from.center[0]) * e,
            from.center[1] + (to.center[1] - from.center[1]) * e,
        ],
        zoom: from.zoom * (end / from.zoom) ** e,
    };
}

/** How many times the shorter side of the view a Zone `size` (metres) takes at `zoom`. */
function shareAt(size: Vec2, zoom: number, viewport: Viewport): number {
    const side = Math.max(1, Math.min(viewport.width, viewport.height));
    return (Math.max(size[0], size[1], 0.01) * zoom) / side;
}

/** How much the zoom changes for a Zone taking `share` of the view to take within `ZONE_SHARE`. */
function zoomFactorFor(share: number): number {
    return Math.min(Math.max(share, ZONE_SHARE.min), ZONE_SHARE.max) / share;
}

/**
 * The 2D zoom after `lookAt` a Zone `size` (metres): the zoom now, unless the Zone would take
 * less than `ZONE_SHARE.min` or more than `ZONE_SHARE.max` of the view's shorter side.
 */
export function zoomToShow(camera: Camera, size: Vec2): number {
    return camera.zoom * zoomFactorFor(shareAt(size, camera.zoom, camera.viewport));
}

/**
 * The 3D camera's distance after `lookAt` a Zone `size` (metres), from `current`, by the same
 * rule as `zoomToShow`, on a view `viewport` in size.
 */
export function distanceToShow(size: Vec2, current: number, viewport: Viewport): number {
    // The 3D view sees as much across its height as the 2D plan at the matching zoom.
    const zoom = zoomAtDistance(current, viewport.height);
    return current / zoomFactorFor(shareAt(size, zoom, viewport));
}

/** Where a camera at `position` ends up `distance` from `target`, along the line between them. */
export function positionAtDistance(position: Vec3, target: Vec3, distance: number): Vec3 {
    const back: Vec3 = [position[0] - target[0], position[1] - target[1], position[2] - target[2]];
    const length = Math.hypot(...back);
    // A camera on its target has no line: it goes straight up.
    if (length < 1e-9) return [target[0], target[1] + distance, target[2]];
    const k = Math.max(distance, 0.01) / length;
    return [target[0] + back[0] * k, target[1] + back[1] * k, target[2] + back[2] * k];
}

/** The named 3D angles, as render-3d's `VIEWS`: the Angled view's ¾ from the south, and Top. */
const ANGLES: Record<ViewPreset, Orbit> = {
    perspective: { azimuth: Math.PI / 8, polar: Math.PI / 4 },
    top: { azimuth: 0, polar: 1e-4 },
};

/** The direction a camera at `position` looks at `target` from. */
export function orbitOf(position: Vec3, target: Vec3): Orbit {
    const [dx, dy, dz] = [
        position[0] - target[0],
        position[1] - target[1],
        position[2] - target[2],
    ];
    const r = Math.hypot(dx, dy, dz);
    if (r === 0) return ANGLES.perspective;
    return { azimuth: Math.atan2(dx, dz), polar: Math.acos(Math.min(1, Math.max(-1, dy / r))) };
}

/** Where a camera `distance` from `target` is, looking from `angle`. */
export function positionFrom(target: Vec3, angle: ViewPreset, distance: number): Vec3 {
    const { azimuth, polar } = ANGLES[angle];
    return [
        target[0] + distance * Math.sin(polar) * Math.sin(azimuth),
        target[1] + distance * Math.cos(polar),
        target[2] + distance * Math.sin(polar) * Math.cos(azimuth),
    ];
}

/**
 * The 3D camera that shows all of `points` (plan metres) on a view `aspect` wide for its height,
 * from `angle`, or from the direction `current` looks from.
 */
export function camera3dToFrame(
    points: Vec2[],
    aspect: number,
    current: Pick<Camera3D, 'position' | 'target'>,
    angle?: ViewPreset,
): { position: Vec3; target: Vec3 } {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    // World z is the plan's −y.
    const bounds = {
        min: [Math.min(...xs), 0, -Math.max(...ys)] as Vec3,
        max: [Math.max(...xs), 0, -Math.min(...ys)] as Vec3,
    };
    const orbit = angle ? ANGLES[angle] : orbitOf(current.position, current.target);
    return frame(bounds, orbit, FOV, aspect);
}

/** The 2D pan and zoom that show all of `points` (plan metres), with a margin round them. */
export function camera2dToFrame(
    points: Vec2[],
    viewport: Viewport,
): { center: Vec2; zoom: number } {
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    const [minX, maxX, minY, maxY] = [
        Math.min(...xs),
        Math.max(...xs),
        Math.min(...ys),
        Math.max(...ys),
    ];
    // A point alone, or a line, still gets a few metres round it.
    const width = Math.max(maxX - minX, 4);
    const height = Math.max(maxY - minY, 4);
    return {
        center: [(minX + maxX) / 2, (minY + maxY) / 2],
        zoom: FRAME_SHARE * Math.min(viewport.width / width, viewport.height / height),
    };
}

/** How much of the view `camera2dToFrame` fills, so what it shows keeps a margin. */
const FRAME_SHARE = 0.85;
