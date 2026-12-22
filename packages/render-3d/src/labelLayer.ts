// Thin Three.js adapter for floor labels (ADR-0010): bakes each label with the browser's canvas
// (names and icons as distance fields, host logos in their own colours) and uploads one texture
// and one mesh per atlas page. What to draw and where is decided in the tested pure layers
// (floorLabels.ts, atlas.ts, sdf.ts).
import { LABEL_FONT, LABEL_LINE_HEIGHT, loadSvgImage } from '@areaform/render-2d';
import type { Id } from '@areaform/core';
import {
    AlwaysStencilFunc,
    BufferAttribute,
    BufferGeometry,
    DataTexture,
    DoubleSide,
    EqualStencilFunc,
    GreaterDepth,
    Group,
    LinearFilter,
    LinearMipmapLinearFilter,
    Mesh,
    RedFormat,
    ReplaceStencilOp,
    RGBAFormat,
    ShaderMaterial,
    UnsignedByteType,
    Vector2,
    type ShaderMaterialParameters,
} from 'three';
import { packAtlas, type AtlasPlace } from './atlas.ts';
import {
    LOGO_PAD,
    labelBitmap,
    labelQuads,
    SDF_RADIUS,
    type FloorLabel,
    type LabelBitmap,
} from './floorLabels.ts';
import type { ColorParser } from './meshes.ts';
import { CUT_AMOUNT, CUT_DECLARATIONS, toKerb, type CutUniforms } from './cutaway.ts';
import { distanceField, SDF_EDGE } from './sdf.ts';

/** A field takes a fraction of a millisecond; a frame bakes this long, so big plans fill in, not freeze. */
const BAKE_BUDGET_MS = 6;
/** Bitmaps kept between builds and views, so reopening 3D or undoing an edit bakes little. */
const BAKED_LIMIT = 20_000;

/**
 * Close up, names fade by their letters' height on screen, CSS pixels: from `NEAR_START_PX`, down
 * to `NEAR_FLOOR` of their strength by `NEAR_FULL_PX` and closer (2026-12-14).
 */
const NEAR_START_PX = 20;
const NEAR_FULL_PX = 60;
const NEAR_FLOOR = 0.1;

const vertexShader = /* glsl */ `
    uniform float flip;
    uniform float halfHeight;
    uniform float minPx;
    uniform float fasciae;
    ${CUT_DECLARATIONS}
    attribute vec2 offset;
    attribute vec3 right;
    attribute vec4 labelColor;
    attribute vec4 haloColor;
    attribute float labelSize;
    attribute float fadeSize;
    varying vec2 vUv;
    varying vec4 vColor;
    varying vec4 vHalo;
    varying float vShown;

    void main() {
        // Hidden below the Theme's smallest label, measured on screen at the label's middle.
        vec4 middle = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        float px = middle.w > 0.0 ? labelSize * projectionMatrix[1][1] * halfHeight / middle.w : 0.0;
        vShown = clamp((px - minPx) / (minPx * 0.25), 0.0, 1.0);
        // Close up, a name bigger than anything else on screen fades, so the room shows; never
        // out, so it still says where you are. By its name's size, so an icon fades with it.
        float near = middle.w > 0.0 ? fadeSize * projectionMatrix[1][1] * halfHeight / middle.w : 0.0;
        vShown *= 1.0 - ${(1 - NEAR_FLOOR).toFixed(2)} * smoothstep(${NEAR_START_PX.toFixed(1)}, ${NEAR_FULL_PX.toFixed(1)}, near);
        vUv = uv;
        vColor = labelColor;
        vHalo = haloColor;
        vec3 corner;
        if (dot(right, right) > 0.0) {
            // On a fascia (ADR-0043): standing up, its text along right, at full strength close
            // up; seen from the front only and only in the names' own pass (not through what stands
            // before it, nor over furniture), and down with its side in the cutaway, fading.
            vec3 outward = vec3(-right.z, 0.0, right.x);
            float front = dot(cameraPosition - position, outward);
            ${CUT_AMOUNT}
            vShown = front > 0.0 && fasciae > 0.5 ? clamp((px - minPx) / (minPx * 0.25), 0.0, 1.0) * (1.0 - cut) : 0.0;
            corner = position + right * offset.x + vec3(0.0, offset.y, 0.0);
            ${toKerb('corner.y')}
        } else {
            // Turned half a circle about its middle when seen from the north, so it reads upright.
            vec2 o = flip > 0.5 ? -offset : offset;
            corner = position + vec3(o.x, 0.0, -o.y);
        }
        gl_Position = vShown > 0.0
            ? projectionMatrix * modelViewMatrix * vec4(corner, 1.0)
            : vec4(2.0, 2.0, 2.0, 1.0);
    }
`;

/**
 * Names and icons: a distance field, in the label's colour, over a halo `haloPx` screen pixels
 * wide in the Zone's colour (ADR-0010 update), as far as the field reaches.
 */
const fieldShader = /* glsl */ `
    uniform sampler2D atlas;
    uniform float haloPx;
    uniform float dim;
    varying vec2 vUv;
    varying vec4 vColor;
    varying vec4 vHalo;
    varying float vShown;

    void main() {
        float d = texture2D(atlas, vUv).r;
        float perPx = fwidth(d);
        float edge = perPx * 0.7;
        float text = smoothstep(${SDF_EDGE} - edge, ${SDF_EDGE} + edge, d) * vColor.a;
        float rim = ${SDF_EDGE} - haloPx * perPx;
        float halo = smoothstep(rim - edge, rim + edge, d) * vHalo.a;
        float alpha = text + halo * (1.0 - text);
        if (alpha * vShown * dim < 0.01) discard;
        vec3 colour = (vColor.rgb * text + vHalo.rgb * halo * (1.0 - text)) / alpha;
        gl_FragColor = vec4(colour, alpha * vShown * dim);
        #include <colorspace_fragment>
    }
`;

/** Logos: their own colours, as drawn by the browser (already in the screen's colour space). */
const colourShader = /* glsl */ `
    uniform sampler2D atlas;
    uniform float dim;
    varying vec2 vUv;
    varying float vShown;

    void main() {
        vec4 colour = texture2D(atlas, vUv);
        float alpha = colour.a * vShown * dim;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(colour.rgb, alpha);
    }
`;

/** The two kinds of atlas: one channel for distance fields, four for logos. */
const KINDS = {
    field: { pageSize: 2048, channels: 1, format: RedFormat, fragmentShader: fieldShader },
    colour: { pageSize: 1024, channels: 4, format: RGBAFormat, fragmentShader: colourShader },
} as const;
type Kind = keyof typeof KINDS;

export interface LabelLayer {
    /** A mesh per atlas page for these labels; give it back to `dispose` when replaced. */
    build(labels: FloorLabel[]): Group;
    dispose(group: Group): void;
    /** Bakes labels of the last build not yet drawn, for a few milliseconds; true when some were. */
    bake(): boolean;
    /**
     * Follows the camera: `lookingSouth` turns every label to read from the north, and
     * `heightPx` is the canvas height in CSS pixels, for the on-screen size check.
     */
    update(lookingSouth: boolean, heightPx: number): void;
    /**
     * Colours the halos of a built group: `haloOf` gives a Zone's colour as `[r, g, b]` (linear),
     * or nothing for no halo. Cheap: no label is baked again, so a restyle can call it.
     */
    setHalos(group: Group, haloOf: (id: Id) => [number, number, number] | undefined): void;
    /**
     * Shows the names on stands' fasciae as strong as `opacityOf` says for their Zone, 0–1, over
     * their own: as the booth is drawn, so a booth a host hides or fades takes its names with it.
     * Cheap, as `setHalos`.
     */
    setFasciaOpacity(group: Group, opacityOf: (id: Id) => number): void;
}

/**
 * The stencil value a name leaves where it is drawn in open view, halo included: after the
 * furniture, the name is drawn again there over it, as strong as the name itself, so a name at
 * full strength is never hidden by furniture and a faded one lets it show (ADR-0010 update).
 */
export const LABEL_STENCIL = 1;
/** The names' pass over furniture: after the Objects (3), before window panes (3.5). */
const OVER_ORDER = 3.2;

/**
 * How strong a name shows where a Wall or an Obstacle stands in front of it, by default: through
 * it, paler than the names in open view, so it is read and still seen to be behind (2026-12-14).
 */
export const NAMES_BEHIND = 0.45;

/** Baked bitmaps by kind, size and content, oldest first; shared by every 3D view on the page. */
const baked = new Map<string, Uint8Array>();

interface Page {
    data: Uint8Array;
    texture: DataTexture;
}

export function createLabelLayer(options: {
    maxTextureSize: number;
    minLabelPx: number;
    color: ColorParser;
    /** Halo width, screen pixels; 0 for none. */
    haloPx: number;
    /**
     * How strong names show where something stands in front of them, 0 to 1; 0 leaves them
     * hidden there, as depth has it. Default `NAMES_BEHIND`.
     */
    behind?: number;
    /** The cutaway's uniforms, shared with the Walls', for names on fasciae; none when absent. */
    cut?: CutUniforms;
}): LabelLayer {
    const behind = options.behind ?? NAMES_BEHIND;
    const sizeOf = (kind: Kind) => Math.min(KINDS[kind].pageSize, options.maxTextureSize);
    // Shared by every page's material, so one write moves them all.
    const uniforms = {
        flip: { value: 0 },
        halfHeight: { value: 1 },
        minPx: { value: options.minLabelPx },
        haloPx: { value: options.haloPx },
        ...(options.cut ?? {
            cutTarget: { value: new Vector2() },
            cutDirection: { value: new Vector2(0, -1) },
            cutAmount: { value: 0 },
        }),
    };
    const draw = createDrawer();
    /** Labels of the last build still to bake, and the pages they go on. */
    let queue: Job[] = [];
    let pages: Record<Kind, Page[]> = { field: [], colour: [] };

    const copy = (bits: Uint8Array, job: Pick<Job, 'kind' | 'bitmap' | 'place'>) => {
        const { kind, bitmap, place } = job;
        const { channels } = KINDS[kind];
        const pageSize = sizeOf(kind);
        const target = pages[kind][place.page]!.data;
        const row = bitmap.width * channels;
        for (let y = 0; y < bitmap.height; y++) {
            target.set(
                bits.subarray(y * row, (y + 1) * row),
                ((place.y + y) * pageSize + place.x) * channels,
            );
        }
    };

    /** The pages and meshes of one kind of atlas, queueing the bitmaps not baked yet. */
    const buildKind = (kind: Kind, labels: FloorLabel[], group: Group) => {
        if (labels.length === 0) return;
        const pageSize = sizeOf(kind);
        const bitmaps = labels.map((l) => labelBitmap(l, pageSize));
        const atlas = packAtlas(bitmaps, pageSize);
        pages[kind] = Array.from({ length: atlas.pages }, () => newPage(kind, pageSize));
        labels.forEach((label, i) => {
            const job = { kind, bitmap: bitmaps[i]!, place: atlas.places[i]! };
            const key =
                label.svg !== undefined
                    ? `${kind}:${job.bitmap.fontPx}:${label.svg}`
                    : `${job.bitmap.fontPx}:${job.bitmap.width}:${label.lines.join('\n')}`;
            const bits = baked.get(key);
            if (bits) copy(bits, job);
            else queue.push({ ...job, key, lines: label.lines, svg: label.svg });
        });
        const quads = labelQuads(
            labels,
            bitmaps,
            atlas.places,
            atlas.pages,
            pageSize,
            options.color,
        );
        quads.forEach((q, page) => {
            const geometry = new BufferGeometry();
            geometry.setAttribute('position', new BufferAttribute(q.positions, 3));
            geometry.setAttribute('offset', new BufferAttribute(q.offsets, 2));
            geometry.setAttribute('uv', new BufferAttribute(q.uvs, 2));
            geometry.setAttribute('labelColor', new BufferAttribute(q.colors, 4));
            geometry.setAttribute('haloColor', new BufferAttribute(q.halos, 4));
            geometry.setAttribute('labelSize', new BufferAttribute(q.sizes, 1));
            geometry.setAttribute('fadeSize', new BufferAttribute(q.fadeSizes, 1));
            geometry.setAttribute('right', new BufferAttribute(q.rights, 3));
            geometry.setAttribute('anchor', new BufferAttribute(q.anchors, 2));
            geometry.setIndex(new BufferAttribute(q.indices, 1));
            const atlas = { value: pages[kind][page]!.texture };
            /** A pass over these quads; every pass shares the geometry, atlas and depth bias. */
            /** `fasciae`: whether names on stands' fasciae show in this pass: only in their own. */
            const pass = (
                dim: number,
                order: number,
                look: ShaderMaterialParameters,
                fasciae = false,
            ) => {
                const mesh = new Mesh(
                    geometry,
                    new ShaderMaterial({
                        uniforms: {
                            ...uniforms,
                            atlas,
                            dim: { value: dim },
                            fasciae: { value: fasciae ? 1 : 0 },
                        },
                        vertexShader,
                        fragmentShader: KINDS[kind].fragmentShader,
                        transparent: true,
                        depthWrite: false,
                        side: DoubleSide,
                        // Lifted towards the camera, so a name beats the Zone under it at any
                        // distance; the copies too, or they would find the Zone "in front".
                        polygonOffset: true,
                        polygonOffsetFactor: -1,
                        polygonOffsetUnits: -4,
                        ...look,
                    }),
                );
                // Positions are label middles; the quads reach past them, so bounds would cut.
                mesh.frustumCulled = false;
                mesh.renderOrder = order;
                group.add(mesh);
                return mesh;
            };
            // The names in open view, leaving the stencil where they are drawn.
            const names = pass(
                1,
                2,
                {
                    stencilWrite: true,
                    stencilRef: LABEL_STENCIL,
                    stencilFunc: AlwaysStencilFunc,
                    stencilZPass: ReplaceStencilOp,
                },
                true,
            );
            names.userData.haloIds = q.haloIds;
            names.userData.uprightIds = q.uprightIds;
            // Each label's own strength (a host's `opacity`), for setFasciaOpacity to scale.
            names.userData.opacities = q.uprightIds.map((_, n) => q.colors[n * 16 + 3]!);
            if (behind > 0) {
                // Again, only where something nearer is drawn: paler, and leaving no stencil, so
                // furniture in front of a Wall keeps its whole shape.
                const through = pass(behind, 2, { depthFunc: GreaterDepth });
                through.userData.copy = true;
            }
            // Once more, after the furniture, where furniture now stands over a name drawn in
            // open view: the name and its halo over it, as strong as the name, so a faded name
            // close up lets the desk under it show as much as the floor.
            const over = pass(1, OVER_ORDER, {
                depthFunc: GreaterDepth,
                stencilWrite: true,
                stencilRef: LABEL_STENCIL,
                stencilFunc: EqualStencilFunc,
                stencilWriteMask: 0,
            });
            over.userData.copy = true;
        });
    };

    return {
        build(labels) {
            const group = new Group();
            queue = [];
            pages = { field: [], colour: [] };
            buildKind(
                'field',
                labels.filter((l) => !l.logo),
                group,
            );
            buildKind(
                'colour',
                labels.filter((l) => l.logo),
                group,
            );
            // Page by page, so a frame re-uploads one or two textures rather than all of them.
            queue.sort((a, b) => a.kind.localeCompare(b.kind) || a.place.page - b.place.page);
            return group;
        },
        setHalos(group, haloOf) {
            eachLabel(group, 'haloIds', (mesh, ids) => {
                const halos = mesh.geometry.getAttribute('haloColor') as BufferAttribute;
                const colors = mesh.geometry.getAttribute('labelColor') as BufferAttribute;
                const array = halos.array as Float32Array;
                ids.forEach((id, n) => {
                    // Width 0 is no halo at all, not one blended into the letters' edge.
                    const rgb = id === undefined || options.haloPx <= 0 ? undefined : haloOf(id);
                    for (let c = 0; c < 4; c++) {
                        const k = (n * 4 + c) * 4;
                        // The halo fades with its name.
                        if (rgb) array.set([...rgb, colors.array[k + 3]!], k);
                        else array.fill(0, k, k + 4);
                    }
                });
                halos.needsUpdate = true;
            });
        },
        setFasciaOpacity(group, opacityOf) {
            eachLabel(group, 'uprightIds', (mesh, ids) => {
                const colors = mesh.geometry.getAttribute('labelColor') as BufferAttribute;
                const array = colors.array as Float32Array;
                const own = mesh.userData.opacities as number[];
                ids.forEach((id, n) => {
                    if (id === undefined) return;
                    const alpha = own[n]! * Math.max(0, Math.min(1, opacityOf(id)));
                    for (let c = 0; c < 4; c++) array[(n * 4 + c) * 4 + 3] = alpha;
                });
                colors.needsUpdate = true;
            });
        },
        dispose(group) {
            queue = [];
            pages = { field: [], colour: [] };
            for (const child of group.children) {
                const mesh = child as Mesh<BufferGeometry, ShaderMaterial>;
                mesh.material.dispose();
                // A copy (behind a Wall, over furniture) shares its name mesh's geometry and atlas.
                if (mesh.userData.copy) continue;
                mesh.geometry.dispose();
                (mesh.material.uniforms.atlas!.value as DataTexture).dispose();
            }
        },
        bake() {
            if (queue.length === 0) return false;
            const start = performance.now();
            const touched = new Set<Page>();
            const waiting: Job[] = [];
            let next = 0;
            while (next < queue.length && performance.now() - start < BAKE_BUDGET_MS) {
                const job = queue[next++]!;
                let bits = baked.get(job.key);
                if (!bits) {
                    let image: HTMLImageElement | undefined;
                    if (job.svg !== undefined) {
                        const loaded = svgImage(job.svg, imageSize(job));
                        // An SVG that cannot load stays blank; one still loading waits a frame.
                        if (loaded === 'failed') continue;
                        if (loaded === 'loading') {
                            waiting.push(job);
                            continue;
                        }
                        image = loaded;
                    }
                    bits = draw(job, image);
                    baked.set(job.key, bits);
                    if (baked.size > BAKED_LIMIT) baked.delete(baked.keys().next().value!);
                }
                copy(bits, job);
                touched.add(pages[job.kind][job.place.page]!);
            }
            queue = [...waiting, ...queue.slice(next)];
            for (const page of touched) page.texture.needsUpdate = true;
            return touched.size > 0;
        },
        update(lookingSouth, heightPx) {
            uniforms.flip.value = lookingSouth ? 1 : 0;
            uniforms.halfHeight.value = heightPx / 2;
        },
    };
}

/** Each names mesh of a built group with the Zone ids it keeps under `key`, when it has any. */
function eachLabel(
    group: Group,
    key: 'haloIds' | 'uprightIds',
    visit: (mesh: Mesh<BufferGeometry, ShaderMaterial>, ids: (Id | undefined)[]) => void,
) {
    for (const child of group.children) {
        const mesh = child as Mesh<BufferGeometry, ShaderMaterial>;
        const ids = mesh.userData[key] as (Id | undefined)[] | undefined;
        if (ids?.some((id) => id !== undefined)) visit(mesh, ids);
    }
}

function newPage(kind: Kind, size: number): Page {
    const { channels, format } = KINDS[kind];
    const data = new Uint8Array(size * size * channels);
    const texture = new DataTexture(data, size, size, format, UnsignedByteType);
    texture.unpackAlignment = 1;
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return { data, texture };
}

/** A label still to bake, and where it goes. */
interface Job {
    kind: Kind;
    key: string;
    lines: string[];
    svg: string | undefined;
    bitmap: LabelBitmap;
    place: AtlasPlace;
}

/** The pixel size an SVG is loaded at: an icon's square, or a logo's longer side. */
function imageSize({ kind, bitmap }: Job): number {
    if (kind === 'field') return bitmap.fontPx;
    return Math.max(bitmap.width, bitmap.height) - 2 * LOGO_PAD;
}

/** SVGs as images by markup and size, as they load. */
const images = new Map<string, HTMLImageElement | 'loading' | 'failed'>();

/** The SVG as an image `size` pixels across, or how its loading stands; starts it on first ask. */
function svgImage(svg: string, size: number): HTMLImageElement | 'loading' | 'failed' {
    const key = `${size}:${svg}`;
    const known = images.get(key);
    if (known) return known;
    images.set(key, 'loading');
    loadSvgImage(svg, size).then(
        (image) => images.set(key, image),
        () => images.set(key, 'failed'),
    );
    return 'loading';
}

/**
 * Draws a label into its bitmap: lines of text or an icon as a distance field, or a logo in its
 * own colours (RGBA). As an SVG is drawn as an image rather than read, its scripts never run.
 */
function createDrawer() {
    let context: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null;
    return (job: Job, image?: HTMLImageElement): Uint8Array => {
        const { width, height, fontPx } = job.bitmap;
        if (!context) {
            context =
                typeof OffscreenCanvas !== 'undefined'
                    ? new OffscreenCanvas(width, height).getContext('2d', {
                          willReadFrequently: true,
                      })
                    : document
                          .createElement('canvas')
                          .getContext('2d', { willReadFrequently: true });
            if (!context) throw new Error('No 2D canvas to draw labels with.');
        }
        const canvas = context.canvas;
        if (canvas.width < width) canvas.width = width;
        if (canvas.height < height) canvas.height = height;
        context.clearRect(0, 0, width, height);
        if (job.kind === 'colour') {
            if (image)
                context.drawImage(
                    image,
                    LOGO_PAD,
                    LOGO_PAD,
                    width - 2 * LOGO_PAD,
                    height - 2 * LOGO_PAD,
                );
            return new Uint8Array(context.getImageData(0, 0, width, height).data);
        }
        context.font = `${fontPx}px ${LABEL_FONT}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillStyle = '#000';
        if (image) {
            // An icon: fitted whole into its square, keeping its proportions.
            const scale = Math.min(fontPx / image.naturalWidth, fontPx / image.naturalHeight) || 1;
            const w = image.naturalWidth * scale || fontPx;
            const h = image.naturalHeight * scale || fontPx;
            context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
        }
        job.lines.forEach((line, i) => {
            const y = height / 2 + (i - (job.lines.length - 1) / 2) * LABEL_LINE_HEIGHT * fontPx;
            context!.fillText(line, width / 2, y);
        });
        const rgba = context.getImageData(0, 0, width, height).data;
        const alpha = new Uint8Array(width * height);
        for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3]!;
        return distanceField(alpha, width, height, SDF_RADIUS);
    };
}
