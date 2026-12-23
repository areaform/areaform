// Reading what the catalogue needs from a model file: the size of each part, by material slot.
// glTF is Y-up: a model's width is along X, its depth along Z (Blender's Y, negated), its height Y.

/** One part of a model: its material slot and the box round it, glTF axes. */
export interface ModelPart {
    slot: string;
    min: [number, number, number];
    max: [number, number, number];
}

interface GltfJson {
    meshes?: {
        primitives: { attributes: { POSITION: number }; indices?: number; material?: number }[];
    }[];
    accessors: { min?: number[]; max?: number[]; count: number }[];
    materials?: { name?: string }[];
    nodes?: {
        name?: string;
        mesh?: number;
        camera?: number;
        extensions?: Record<string, unknown>;
    }[];
    images?: unknown[];
    textures?: unknown[];
    cameras?: unknown[];
    animations?: unknown[];
}

/** The JSON chunk of a `.glb` file. */
function glbJson(bytes: Uint8Array): GltfJson {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (bytes.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67)
        throw new Error('Not a glTF binary (.glb) file');
    const length = view.getUint32(12, true);
    if (view.getUint32(16, true) !== 0x4e4f534a) throw new Error('The first chunk is not JSON');
    return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length))) as GltfJson;
}

/** The name of a stretching model's repeated part in its `.glb` (ADR-0044): exactly this. */
export const REPEAT_NODE = 'repeat';

/** Whether a `.glb` model has a repeated part. */
export function glbHasRepeat(bytes: Uint8Array): boolean {
    return (glbJson(bytes).nodes ?? []).some((node) => node.name === REPEAT_NODE);
}

/** The parts of a `.glb` model, from its JSON chunk; no geometry is decoded. */
export function glbParts(bytes: Uint8Array): ModelPart[] {
    return partsOf(glbJson(bytes));
}

function partsOf(json: GltfJson): ModelPart[] {
    const parts: ModelPart[] = [];
    for (const mesh of json.meshes ?? [])
        for (const primitive of mesh.primitives) {
            const accessor = json.accessors[primitive.attributes.POSITION]!;
            const slot = json.materials?.[primitive.material ?? -1]?.name ?? '';
            parts.push({
                slot,
                min: accessor.min as [number, number, number],
                max: accessor.max as [number, number, number],
            });
        }
    return parts;
}

/** A model's footprint (width, depth) and height, metres; a plant's footprint is its pot. */
export function modelSize(parts: ModelPart[], plant = false) {
    const all = (pick: ModelPart[]) => ({
        min: [0, 1, 2].map((i) => Math.min(...pick.map((p) => p.min[i]!))),
        max: [0, 1, 2].map((i) => Math.max(...pick.map((p) => p.max[i]!))),
    });
    const whole = all(parts);
    const floor = plant ? all(parts.filter((p) => p.slot === 'dark')) : whole;
    const cm = (n: number) => Math.round(n * 100) / 100;
    return {
        footprint: [cm(floor.max[0]! - floor.min[0]!), cm(floor.max[2]! - floor.min[2]!)] as [
            number,
            number,
        ],
        height: cm(whole.max[1]!),
    };
}

/** The most triangles a model may have; plants may have more (docs/notes/object-models.md). */
export const MAX_TRIANGLES = 300;
export const MAX_PLANT_TRIANGLES = 500;
/** Shelving with goods on it may have more too. */
export const MAX_GOODS_TRIANGLES = 400;
/** The slots of the goods on a shelf, in three shades (docs/notes/object-models.md). */
export const GOODS_SLOTS = ['goods', 'goods-light', 'goods-dark'] as const;
export type GoodsSlot = (typeof GOODS_SLOTS)[number];
const GOODS: ReadonlySet<string> = new Set(GOODS_SLOTS);
const SLOTS: ReadonlySet<string> = new Set(['base', 'dark', 'accent', 'cardboard', ...GOODS_SLOTS]);

/**
 * What in a `.glb` breaks the model standard (docs/notes/object-models.md), in plain words; empty
 * when it meets it. The model check page and the catalogue's tests both use it.
 */
export function checkModel(bytes: Uint8Array, plant = false): string[] {
    let json: GltfJson;
    try {
        json = glbJson(bytes);
    } catch (error) {
        return [(error as Error).message];
    }
    const problems: string[] = [];
    const meshes = json.meshes ?? [];
    // One mesh, and at most one more: the repeated part of a Type that stretches (ADR-0044).
    const repeats = new Set(
        (json.nodes ?? [])
            .filter((node) => node.name === REPEAT_NODE && node.mesh !== undefined)
            .map((node) => node.mesh!),
    );
    const own = meshes.length - repeats.size;
    if (own !== 1) problems.push(`It has ${own} meshes; join them into one.`);
    if (repeats.size > 1)
        problems.push(`It has ${repeats.size} repeated parts; join them into one.`);
    const parts = partsOf(json);
    if (parts.length > 0) {
        const min = [0, 1, 2].map((i) => Math.min(...parts.map((p) => p.min[i]!)));
        const max = [0, 1, 2].map((i) => Math.max(...parts.map((p) => p.max[i]!)));
        if (Math.abs(min[1]!) > 0.01)
            problems.push(`Its base is at ${min[1]!.toFixed(3)} m, not on the floor (z = 0).`);
        const off = [(min[0]! + max[0]!) / 2, (min[2]! + max[2]!) / 2];
        if (Math.hypot(off[0]!, off[1]!) > 0.01)
            problems.push(
                `Its base is ${Math.hypot(off[0]!, off[1]!).toFixed(3)} m off the pivot; centre it.`,
            );
        const longest = Math.max(max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!);
        if (longest < 0.05 || longest > 12)
            problems.push(
                `It is ${longest.toFixed(3)} m across: was it made in centimetres or millimetres?`,
            );
    }
    const triangles = meshes
        .flatMap((mesh) => mesh.primitives)
        .reduce(
            (sum, p) => sum + (json.accessors[p.indices ?? p.attributes.POSITION]?.count ?? 0) / 3,
            0,
        );
    const stocked = parts.some((p) => GOODS.has(p.slot));
    const limit = plant ? MAX_PLANT_TRIANGLES : stocked ? MAX_GOODS_TRIANGLES : MAX_TRIANGLES;
    if (triangles > limit * 1.1)
        problems.push(`It has ${triangles} triangles; keep it to about ${limit}.`);
    for (const material of json.materials ?? [])
        if (!SLOTS.has(material.name ?? ''))
            problems.push(
                `Material "${material.name ?? ''}" is not one of ${[...SLOTS].join(', ')}.`,
            );
    if (plant && parts.some((p) => p.slot === 'accent')) problems.push('A plant has no accent.');
    if (json.images?.length || json.textures?.length)
        problems.push('It has textures; models have none.');
    if (json.cameras?.length) problems.push('It has cameras; export the mesh only.');
    if (json.animations?.length) problems.push('It has animations; export the mesh only.');
    if (json.nodes?.some((n) => n.extensions?.['KHR_lights_punctual']))
        problems.push('It has lights; export the mesh only.');
    return problems;
}
