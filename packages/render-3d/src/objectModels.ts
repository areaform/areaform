// Loading Object models for 3D (ADR-0040): each Type's .glb, once, as one geometry whose vertex
// colours are its slots' colours and whose `objectAccent` and `objectGoods` mark the parts that take
// the instance's accent and goods colours. The glTF loader is fetched only when a plan has Objects.
import { modelUrl, objectType, REPEAT_NODE, UNKNOWN_SIZE } from '@areaform/objects';
import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Mesh, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { isGoods, slotColor, slotOf, type Slot } from './objects.ts';
import type { Theme3D } from './theme3d.ts';

export interface ObjectModels {
    /** The Type's geometry once loaded, or undefined while it loads; starts loading it. */
    get(typeId: string): BufferGeometry | undefined;
    /**
     * The Type's repeated part (ADR-0044), once `get` has loaded the model, if it has one: drawn
     * only as copies along a long Object, never in the model at its own length.
     */
    repeatOf(typeId: string): BufferGeometry | undefined;
    dispose(): void;
}

/**
 * The parts of a model, each with the slot its material names; `repeat` marks the parts of its
 * repeated part, the .glb's object named `repeat`.
 */
type ModelParts = { geometry: BufferGeometry; slot: Slot; repeat?: boolean }[];

/**
 * Models from `base` (the `@areaform/objects` package's own folder when absent), told by
 * `onLoad` as each arrives. A Type the catalogue does not know, or whose model fails to load, is a
 * plain box. `load` fetches a model's parts; tests give their own.
 */
export function createObjectModels(
    theme3d: Pick<Theme3D, 'objects'>,
    onLoad: (typeId: string) => void,
    base?: string | URL,
    load: (url: string) => Promise<ModelParts> = loadModel,
): ObjectModels {
    const loaded = new Map<string, BufferGeometry>();
    const repeats = new Map<string, BufferGeometry>();
    const loading = new Set<string>();
    let disposed = false;
    /** The parts as one geometry, each painted in its slot's colour for this Type. */
    const assemble = (typeId: string, parts: ModelParts): BufferGeometry => {
        const plant = objectType(typeId)?.plant === true;
        const painted = parts.map(({ geometry, slot }) =>
            paint(geometry, slotColor(slot, typeId, theme3d), {
                objectAccent: slot === 'accent' && !plant,
                objectGoods: isGoods(slot),
            }),
        );
        if (painted.length === 1) return painted[0]!;
        const merged = mergeGeometries(painted);
        for (const part of painted) part.dispose();
        if (!merged) throw new Error(`${typeId}: parts do not merge`);
        return merged;
    };
    const box = (typeId: string) => {
        const [w, d] = UNKNOWN_SIZE.footprint;
        const geometry = new BoxGeometry(w, UNKNOWN_SIZE.height, d).toNonIndexed();
        geometry.translate(0, UNKNOWN_SIZE.height / 2, 0);
        return assemble(typeId, [{ geometry, slot: 'base' }]);
    };
    const settle = (typeId: string, geometry: BufferGeometry, repeat?: BufferGeometry) => {
        if (disposed) {
            repeat?.dispose();
            return geometry.dispose();
        }
        loaded.set(typeId, geometry);
        if (repeat) repeats.set(typeId, repeat);
        loading.delete(typeId);
        onLoad(typeId);
    };
    return {
        repeatOf: (typeId) => repeats.get(typeId),
        get(typeId) {
            const ready = loaded.get(typeId);
            if (ready || loading.has(typeId)) return ready;
            if (!objectType(typeId)) {
                const geometry = box(typeId);
                loaded.set(typeId, geometry);
                return geometry;
            }
            loading.add(typeId);
            load(modelUrl(typeId, base))
                .then((parts) => {
                    const model = parts.filter((part) => !part.repeat);
                    const repeat = parts.filter((part) => part.repeat);
                    if (model.length === 0) throw new Error(`${typeId}: no geometry`);
                    return [
                        assemble(typeId, model),
                        repeat.length > 0 ? assemble(typeId, repeat) : undefined,
                    ] as const;
                })
                .then(
                    ([geometry, repeat]) => settle(typeId, geometry, repeat),
                    () => settle(typeId, box(typeId)),
                );
            return undefined;
        },
        dispose() {
            disposed = true;
            for (const geometry of loaded.values()) geometry.dispose();
            for (const geometry of repeats.values()) geometry.dispose();
            loaded.clear();
            repeats.clear();
        },
    };
}

let loader: Promise<{
    parseAsync(data: ArrayBuffer, path: string): Promise<{ scene: Object3D }>;
}> | null = null;
const gltfLoader = () =>
    (loader ??= import('three/addons/loaders/GLTFLoader.js').then(
        ({ GLTFLoader }) => new GLTFLoader(),
    ));

/** The .glb at `url` as its meshes' parts, in place, with only positions and normals. */
async function loadModel(url: string): Promise<ModelParts> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    const gltf = await (await gltfLoader()).parseAsync(await response.arrayBuffer(), '');
    gltf.scene.updateMatrixWorld(true);
    const parts: ModelParts = [];
    gltf.scene.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        const source = (node.geometry as BufferGeometry).clone().applyMatrix4(node.matrixWorld);
        const geometry = source.index ? source.toNonIndexed() : source;
        for (const name of Object.keys(geometry.attributes))
            if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name);
        if (!geometry.attributes['normal']) geometry.computeVertexNormals();
        parts.push({
            geometry,
            slot: slotOf(materials[0]?.name as string | undefined),
            ...(isRepeat(node) && { repeat: true }),
        });
    });
    return parts;
}

/** A node of the .glb's repeated part, or a mesh under it (a part of several materials). */
const isRepeat = (node: Object3D): boolean =>
    node.name === REPEAT_NODE || (node.parent !== null && isRepeat(node.parent));

/** The geometry with every vertex in `css`, and each of `marks` as an attribute of 0 or 1. */
function paint(
    geometry: BufferGeometry,
    css: string,
    marks: Record<'objectAccent' | 'objectGoods', boolean>,
): BufferGeometry {
    const count = geometry.attributes['position']!.count;
    const color = new Color(css);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([color.r, color.g, color.b], i * 3);
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    for (const [name, on] of Object.entries(marks))
        geometry.setAttribute(
            name,
            new BufferAttribute(new Float32Array(count).fill(on ? 1 : 0), 1),
        );
    return geometry;
}
