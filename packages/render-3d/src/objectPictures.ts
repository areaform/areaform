// Pictures of Object Types (ADR-0040 update: catalogue cards): each drawn once, by one hidden
// renderer, from the same model and colours the 3D view uses, for the Editor's catalogue and
// Properties. Later, a customer's imported models go through it too.
import {
    BufferAttribute,
    Color,
    DirectionalLight,
    HemisphereLight,
    Mesh,
    MeshLambertMaterial,
    PerspectiveCamera,
    Scene,
    WebGLRenderer,
    type BufferGeometry,
} from 'three';
import { createObjectModels, type ObjectModels } from './objectModels.ts';
import { goodsColour } from './objects.ts';
import { withTheme3D, type Theme3DOptions } from './theme3d.ts';

export interface ObjectPictureOptions {
    /** The 3D Theme the 3D view uses, so the pictures match it. */
    theme3d?: Theme3DOptions;
    /** The colour of the parts that take an Object's accent; the Theme's `objects.accent` when absent. */
    accent?: string;
    /** Where the models are, as for the 3D view; the `@areaform/objects` package's own when absent. */
    objectModels?: string | URL;
    /** Width and height of a picture, device pixels (default 480 × 360). */
    size?: [number, number];
}

export interface ObjectPictures {
    /**
     * The picture of a Type as a PNG data URL, with a transparent background, drawn once its model
     * has loaded and kept; an unknown Type is a plain box.
     */
    get(typeId: string): Promise<string>;
    dispose(): void;
}

/** Seen from the front-left (the front faces +Z), looking down this much: degrees. */
const AZIMUTH = 35;
const ELEVATION = 30;
const PICTURE_FOV = 30;

/**
 * Where the camera stands to show a model whose box is `min`–`max` (glTF axes, Y up, front +Z)
 * from the front-left and above, the whole of it inside a picture of `aspect` (width / height),
 * with a little room round it.
 */
export function pictureCamera(
    min: [number, number, number],
    max: [number, number, number],
    aspect: number,
    fov = PICTURE_FOV,
): { position: [number, number, number]; target: [number, number, number] } {
    const target: [number, number, number] = [
        (min[0] + max[0]) / 2,
        (min[1] + max[1]) / 2,
        (min[2] + max[2]) / 2,
    ];
    const radius = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
    const half = (fov * Math.PI) / 360;
    // Fit the sphere round it into the narrower of the two directions.
    const fit = Math.min(Math.tan(half), Math.tan(half) * aspect);
    const distance = (radius / Math.sin(Math.atan(fit))) * 1.04;
    const [a, e] = [(AZIMUTH * Math.PI) / 180, (ELEVATION * Math.PI) / 180];
    const direction = [-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    return {
        position: [
            target[0] + direction[0]! * distance,
            target[1] + direction[1]! * distance,
            target[2] + direction[2]! * distance,
        ],
        target,
    };
}

/**
 * A copy of a model's geometry with its accent parts in `accent` and its goods in that colour
 * deepened, as each instance's colours paint them in the 3D view: for one model drawn on its own (a picture, the catalogue's viewer).
 */
export function withInstanceColours(geometry: BufferGeometry, accent: Color): BufferGeometry {
    const painted = geometry.clone();
    const colors = painted.getAttribute('color') as BufferAttribute;
    const lay = (mark: string, colour: Color) => {
        const marked = painted.getAttribute(mark) as BufferAttribute | undefined;
        if (!marked) return;
        for (let i = 0; i < colors.count; i++) {
            if (marked.getX(i) < 0.5) continue;
            colors.setXYZ(
                i,
                colors.getX(i) * colour.r,
                colors.getY(i) * colour.g,
                colors.getZ(i) * colour.b,
            );
        }
    };
    lay('objectAccent', accent);
    lay('objectGoods', new Color().setRGB(...goodsColour([accent.r, accent.g, accent.b])));
    return painted;
}

/**
 * A picture maker. Nothing is loaded or drawn until the first `get`; then models load one by one
 * as asked for, and each picture is drawn the moment its model arrives.
 */
export function createObjectPictures(options: ObjectPictureOptions = {}): ObjectPictures {
    const theme3d = withTheme3D(options.theme3d);
    const accent = new Color(options.accent ?? theme3d.objects.accent);
    const [width, height] = options.size ?? [480, 360];
    const done = new Map<string, Promise<string>>();
    const waiting = new Map<string, (geometry: BufferGeometry) => void>();
    let models: ObjectModels | null = null;
    let renderer: WebGLRenderer | null = null;
    let disposed = false;

    const scene = new Scene();
    scene.add(new HemisphereLight('#ffffff', '#8a8a84', 0.7 * Math.PI));
    const sun = new DirectionalLight('#ffffff', 0.35 * Math.PI);
    sun.position.set(-0.4, 1, 0.6);
    scene.add(sun);
    const camera = new PerspectiveCamera(PICTURE_FOV, width / height, 0.01, 100);
    const material = new MeshLambertMaterial({ vertexColors: true });

    const draw = (geometry: BufferGeometry): string => {
        renderer ??= (() => {
            const r = new WebGLRenderer({
                antialias: true,
                alpha: true,
                preserveDrawingBuffer: true,
            });
            r.setPixelRatio(1);
            r.setSize(width, height, false);
            r.setClearColor(0x000000, 0);
            return r;
        })();
        const painted = withInstanceColours(geometry, accent);
        painted.computeBoundingBox();
        const box = painted.boundingBox!;
        const { position, target } = pictureCamera(
            [box.min.x, box.min.y, box.min.z],
            [box.max.x, box.max.y, box.max.z],
            width / height,
        );
        camera.position.set(...position);
        camera.lookAt(...target);
        const mesh = new Mesh(painted, material);
        scene.add(mesh);
        renderer.render(scene, camera);
        const url = renderer.domElement.toDataURL('image/png');
        scene.remove(mesh);
        painted.dispose();
        return url;
    };

    return {
        get(typeId) {
            const known = done.get(typeId);
            if (known) return known;
            models ??= createObjectModels(
                theme3d,
                (loaded) => {
                    const geometry = models?.get(loaded);
                    const resolve = waiting.get(loaded);
                    if (geometry && resolve) {
                        waiting.delete(loaded);
                        resolve(geometry);
                    }
                },
                options.objectModels,
            );
            const picture = new Promise<BufferGeometry>((resolve) => {
                const ready = models!.get(typeId);
                if (ready) resolve(ready);
                else waiting.set(typeId, resolve);
            }).then((geometry) => {
                if (disposed) throw new Error('The picture maker was disposed');
                return draw(geometry);
            });
            done.set(typeId, picture);
            return picture;
        },
        dispose() {
            disposed = true;
            models?.dispose();
            material.dispose();
            renderer?.dispose();
            renderer?.forceContextLoss();
            done.clear();
            waiting.clear();
        },
    };
}
