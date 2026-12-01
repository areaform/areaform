// The plan's background from the page's `--af-bg` (ADR-0026): the hosted snippet's owners match
// the plan to their page with one variable, and the canvases cannot read CSS themselves.
import type { ViewMode } from './controls.ts';

/** The 2D canvas's background when the page says nothing: `--af-bg`'s default. */
const DEFAULT_2D = 'rgb(255, 255, 255)';
/** The 3D view's own background (`defaultTheme3D` in `@areaform/render-3d`), kept unless the page sets `--af-bg`. */
const DEFAULT_3D = '#f1f1ed';

/**
 * The background the plan has in `view` inside `element`, from `--af-bg` as the browser resolves
 * it there. In 3D the default white keeps the 3D view's own grey; a page that sets `--af-bg` gets
 * it in both. Read when called: a page that changes `--af-bg` later sees it on the next mount.
 */
export function planBackground(element: HTMLElement, view: ViewMode): string {
    const color = resolvedColor(element, 'var(--af-bg)');
    if (view === '2d') return color ?? DEFAULT_2D;
    return color && color !== DEFAULT_2D ? color : DEFAULT_3D;
}

/**
 * A CSS colour as `rgb(…)`, resolved in `element`'s place on the page; null when the browser does
 * not resolve it (an element not on the page yet, a test DOM without CSS variables).
 */
function resolvedColor(element: HTMLElement, value: string): string | null {
    const before = element.style.color;
    element.style.color = value;
    const color = getComputedStyle(element).color;
    element.style.color = before;
    return /^rgba?\(/.test(color) ? color : null;
}
