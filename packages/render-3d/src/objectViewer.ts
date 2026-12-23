// One Object Type in live 3D (ADR-0040, catalogue): turned by its rotation, orbited by a drag, on a
// 1 m grid beside a 1.75 m person for scale. The /docs/objects/ page shows the catalogue with it;
// the model check page will show a dropped model the same way.
import {
    Box3,
    CapsuleGeometry,
    DirectionalLight,
    Group,
    HemisphereLight,
    Mesh,
    MeshLambertMaterial,
    PerspectiveCamera,
    Scene,
    SphereGeometry,
    Vector3,
    WebGLRenderer,
    Color,
    BufferGeometry,
    Float32BufferAttribute,
    LineBasicMaterial,
    LineSegments,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createObjectModels, type ObjectModels } from './objectModels.ts';
import { pictureCamera, withInstanceColours } from './objectPictures.ts';
import { withTheme3D, type Theme3DOptions } from './theme3d.ts';

export interface ObjectViewerOptions {
    /** The 3D Theme, so the model looks as it does in a plan. */
    theme3d?: Theme3DOptions;
    /** The colour of the parts that take an Object's accent; the Theme's `objects.accent` when absent. */
    accent?: string;
    /** Where the models are, as for the 3D view; the `@areaform/objects` package's own when absent. */
    objectModels?: string | URL;
    /** The colour of the 1 m grid on the floor and of the person beside the model. */
    guides?: string;
}

export interface ObjectViewer {
    /** Shows a Type, framed from the front-left; resolves once its model is drawn. */
    show(typeId: string): Promise<void>;
    /** Turns it: degrees counter-clockwise seen from above, 0 = its front towards the camera's side. */
    setRotation(degrees: number): void;
    setAccent(color: string): void;
    dispose(): void;
}

/** A person for scale: 1.75 m tall. */
const PERSON_HEIGHT = 1.75;
const HEAD_RADIUS = 0.11;
/** Half the person's width at the shoulders, so the model keeps clear of the arms. */
const BODY_RADIUS = 0.28;
/** How far the grid reaches from the model before it has faded out, metres. */
const GRID_REACH = 5;
/** The gap between the model and the person, metres. */
const PERSON_GAP = 0.35;
const FOV = 30;

export function createObjectViewer(
    container: HTMLElement,
    options: ObjectViewerOptions = {},
): ObjectViewer {
    const theme3d = withTheme3D(options.theme3d);
    let accent = new Color(options.accent ?? theme3d.objects.accent);
    const guides = options.guides ?? '#b9b8b2';

    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';
    container.append(canvas);

    const scene = new Scene();
    scene.add(new HemisphereLight('#ffffff', '#8a8a84', 0.7 * Math.PI));
    const sun = new DirectionalLight('#ffffff', 0.35 * Math.PI);
    sun.position.set(-0.4, 1, 0.6);
    scene.add(sun);

    const grid = new LineSegments(
        fadingGrid(GRID_REACH, guides),
        new LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            depthWrite: false,
        }),
    );
    scene.add(grid);

    // A plain figure, legs, body, arms and head, so the size of a model reads at a glance.
    const personMaterial = new MeshLambertMaterial({ color: guides });
    const person = new Group();
    const part = (radius: number, length: number, x: number, y: number) => {
        const mesh = new Mesh(new CapsuleGeometry(radius, length, 6, 16), personMaterial);
        mesh.position.set(x, y, 0);
        person.add(mesh);
        return mesh;
    };
    // Each capsule spans its length plus its radius at both ends.
    part(0.075, 0.72, -0.09, 0.075 + 0.36);
    part(0.075, 0.72, 0.09, 0.075 + 0.36);
    part(0.16, 0.42, 0, 1.17).scale.set(1, 1, 0.65);
    part(0.05, 0.55, -0.22, 1.13);
    part(0.05, 0.55, 0.22, 1.13);
    const head = new Mesh(new SphereGeometry(HEAD_RADIUS, 20, 14), personMaterial);
    head.position.y = PERSON_HEIGHT - HEAD_RADIUS;
    person.add(head);
    scene.add(person);

    const camera = new PerspectiveCamera(FOV, 1, 0.01, 100);
    const controls = new OrbitControls(camera, canvas);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;

    const material = new MeshLambertMaterial({ vertexColors: true });
    const turned = new Group();
    scene.add(turned);
    let geometry: BufferGeometry | null = null;
    let painted: Mesh | null = null;
    let shown = '';
    let disposed = false;

    const render = () => {
        if (!disposed) renderer.render(scene, camera);
    };
    controls.addEventListener('change', render);
    controls.addEventListener('start', () => (canvas.style.cursor = 'grabbing'));
    controls.addEventListener('end', () => (canvas.style.cursor = 'grab'));

    const resize = () => {
        const { clientWidth: width, clientHeight: height } = container;
        if (width === 0 || height === 0) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        render();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    const paint = () => {
        if (painted) {
            turned.remove(painted);
            painted.geometry.dispose();
            painted = null;
        }
        if (!geometry) return;
        painted = new Mesh(withInstanceColours(geometry, accent), material);
        turned.add(painted);
    };

    /** Frames the model as it stands unturned, with the person, from the front-left and above. */
    const frame = () => {
        if (!geometry) return;
        geometry.computeBoundingBox();
        const box = geometry.boundingBox!.clone();
        // The person stands to the model's left, as seen from the front, however it is turned.
        const reach = Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
        person.position.set(-(reach + PERSON_GAP + BODY_RADIUS), 0, 0);
        const all = new Box3().copy(box).union(new Box3().setFromObject(person));
        const { clientWidth: width, clientHeight: height } = container;
        const { position, target } = pictureCamera(
            [all.min.x, all.min.y, all.min.z],
            [all.max.x, all.max.y, all.max.z],
            width && height ? width / height : 1.5,
            FOV,
        );
        camera.position.set(...position);
        controls.target.copy(new Vector3(...target));
        controls.update();
    };

    let models: ObjectModels | null = null;
    const waiting = new Map<string, () => void>();
    const ready = (typeId: string) => {
        const loaded = models?.get(typeId);
        if (!loaded || typeId !== shown) return;
        geometry = loaded;
        paint();
        frame();
        render();
    };

    resize();
    return {
        show(typeId) {
            shown = typeId;
            models ??= createObjectModels(
                theme3d,
                (loaded) => {
                    ready(loaded);
                    waiting.get(loaded)?.();
                    waiting.delete(loaded);
                },
                options.objectModels,
            );
            if (models.get(typeId)) {
                ready(typeId);
                return Promise.resolve();
            }
            return new Promise((resolve) => waiting.set(typeId, resolve));
        },
        setRotation(degrees) {
            turned.rotation.y = (degrees * Math.PI) / 180;
            render();
        },
        setAccent(color) {
            accent = new Color(color);
            paint();
            render();
        },
        dispose() {
            disposed = true;
            observer.disconnect();
            controls.dispose();
            painted?.geometry.dispose();
            models?.dispose();
            material.dispose();
            personMaterial.dispose();
            person.traverse((node) => {
                if (node instanceof Mesh) node.geometry.dispose();
            });
            grid.geometry.dispose();
            (grid.material as LineBasicMaterial).dispose();
            renderer.dispose();
            renderer.forceContextLoss();
            canvas.remove();
            waiting.clear();
        },
    };
}

/**
 * A 1 m grid on the floor round the origin, in short pieces that fade from `color` at the centre
 * to nothing at `reach`, so it has no edge.
 */
function fadingGrid(reach: number, color: string): BufferGeometry {
    const piece = 0.25;
    const { r, g, b } = new Color(color);
    const positions: number[] = [];
    const colors: number[] = [];
    const alpha = (x: number, z: number) => Math.max(0, 1 - Math.hypot(x, z) / reach) ** 1.5 * 0.7;
    for (let line = -reach; line <= reach; line++) {
        for (let at = -reach; at < reach; at += piece) {
            for (const [x0, z0, x1, z1] of [
                [line, at, line, at + piece],
                [at, line, at + piece, line],
            ] as const) {
                positions.push(x0, 0, z0, x1, 0, z1);
                colors.push(r, g, b, alpha(x0, z0), r, g, b, alpha(x1, z1));
            }
        }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 4));
    return geometry;
}
