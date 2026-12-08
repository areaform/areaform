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

/** `--af-accent`'s default, Areaform's blue `#2f6fdb`, as the browser resolves it. */
const DEFAULT_ACCENT = 'rgb(47, 111, 219)';

/**
 * Sets the plan's brand colour (the Document's `accent`) as `--af-accent` on the View's own
 * `element`, unless the page sets one itself: the page's CSS wins, then the plan's, then
 * Areaform's own (ADR-0033). Run again when the Document changes.
 */
export function applyPlanAccent(element: HTMLElement, accent: string | undefined): void {
    element.style.removeProperty('--af-accent');
    if (!accent) return;
    const page = pageColor(element, '--af-accent');
    // Not resolved (a test DOM): nothing tells what the page set, so the plan's colour applies.
    if (page && page !== DEFAULT_ACCENT) return;
    element.style.setProperty('--af-accent', accent);
}

/**
 * The brand colour in `element`'s place: `--af-accent` as the page or the plan set it (see
 * `applyPlanAccent`); null while it is Areaform's own blue, which never colours furniture.
 */
export function brandAccent(element: HTMLElement): string | null {
    const color = pageColor(element, '--af-accent');
    return color && color !== DEFAULT_ACCENT ? color : null;
}

/** A CSS variable's colour on the page, as `rgb(…)`; null when it does not resolve. */
export const pageColor = (element: HTMLElement, variable: string): string | null =>
    resolvedColor(element, `var(${variable})`);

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
