// The place card a tap on a Zone opens, and the buttons other Plugins put on it (Inner Space,
// CONTEXT.md). The card is Wayfinding's, with **Directions**; another Plugin adds its own beside
// it, as the Inner Space Plugin adds **See inside** to a unit that has a shop's plan. One Plugin
// shows the card, the host; the others only say what goes on it, and that it changed. Any Plugin
// that draws a card draws it with `fillPlaceCard`, so they all look and close alike.
import type { Id, Vec2, Zone } from '@areaform/core';
import { zonePoint } from './plugins/wayfindingModel.ts';

/** A Zone on its Level, as a place card shows it. */
export interface PlaceZone {
    id: Id;
    levelId: Id;
}

/** A button on the place card: its text, and what a press does once the card closes. */
export interface PlaceButton {
    label: string;
    run(): void;
}

/** What a Plugin puts on the card of `zone`: one button, or none. */
export type PlaceAction = (zone: PlaceZone) => PlaceButton | null;

export interface PlaceCard {
    /** Adds a button to the cards it names; returns how to take it away. */
    add(action: PlaceAction): () => void;
    /** The other Plugins' buttons for `zone`'s card, in the order they were added. */
    buttons(zone: PlaceZone): PlaceButton[];
    /** Tells the host what a button says may have changed, e.g. once a plan has loaded. */
    changed(): void;
    /**
     * The Plugin that shows the card says so, to draw it again on `changed`; returns its end.
     * `showing` says whether it shows one on the plan shown now, e.g. not in a Space without
     * Directions.
     */
    host(redraw: () => void, showing?: () => boolean): () => void;
    /** Whether a Plugin shows the card: without one, a Plugin needing it shows one of its own. */
    hosted(): boolean;
}

export function createPlaceCard(): PlaceCard {
    const actions = new Set<PlaceAction>();
    const hosts = new Map<() => void, () => boolean>();
    /** Has each host draw its card again. */
    const notify = () => {
        for (const redraw of hosts.keys()) redraw();
    };
    return {
        add(action) {
            actions.add(action);
            notify();
            return () => {
                actions.delete(action);
                notify();
            };
        },
        buttons: (zone) =>
            [...actions].flatMap((action) => {
                const button = action(zone);
                return button ? [button] : [];
            }),
        changed: notify,
        host(redraw, showing = () => true) {
            // Each call's own entry, so the same function given twice is two hosts.
            const entry = () => redraw();
            hosts.set(entry, showing);
            return () => hosts.delete(entry);
        },
        hosted: () => [...hosts.values()].some((showing) => showing()),
    };
}

/** A button on a card or panel over the plan: the press stays with it, not the plan under it. */
export function cardButton(text: string, onClick: () => void, className = ''): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.textContent = text;
    b.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
    });
    return b;
}

/** Fills a place card: the place's name, what goes under it, and × to close it. */
export function fillPlaceCard(
    card: HTMLElement,
    content: { title: string; body: Node[]; closeLabel: string; onClose: () => void },
): void {
    const title = document.createElement('strong');
    title.textContent = content.title;
    const close = cardButton('×', content.onClose, 'af-close');
    close.setAttribute('aria-label', content.closeLabel);
    card.replaceChildren(title, ...content.body, close);
}

/** How far above its name a card over a tall Zone stands, px: clear of a name of two lines. */
const CARD_LIFT = 56;
/** Space kept between a card and a bar along the top of the plan, px. */
const TOP_CLEARANCE = 8;

/**
 * The room a card needs above the spot it points at, px from the top of the overlay: its height,
 * its gap (`--af-card-gap`, as its CSS sets it) and, when a bar holds the top of the plan, such
 * as the breadcrumb of an Inner Space (marked `data-af-top`), that bar too. Measure a shown card.
 */
export function cardRoom(card: HTMLElement): number {
    const gap = parseFloat(getComputedStyle(card).getPropertyValue('--af-card-gap')) || 0;
    const overlay = card.parentElement;
    let top = 0;
    if (overlay) {
        const from = overlay.getBoundingClientRect().top;
        for (const bar of overlay.querySelectorAll<HTMLElement>(':scope > [data-af-top]')) {
            if (bar.hidden) continue;
            top = Math.max(top, bar.getBoundingClientRect().bottom - from + TOP_CLEARANCE);
        }
    }
    return top + card.offsetHeight + gap;
}

/**
 * Where a place card over `zone` points, on screen: at the Zone's top edge, so the card leaves the
 * Zone and its name in sight, as on a shallow box on a shelf; just above the name in a tall Zone;
 * lower when the top of the plan leaves less `room` (`cardRoom`) than the card needs, never below
 * the name. `null` off screen.
 */
export function cardAnchor(
    zone: Zone,
    toScreen: (point: Vec2) => Vec2 | null,
    room: number,
): Vec2 | null {
    const at = toScreen(zonePoint(zone));
    if (!at) return null;
    const ys = zone.shape.outer.flatMap((p) => toScreen(p)?.[1] ?? []);
    if (ys.length === 0) return at;
    const y = Math.max(Math.min(...ys), at[1] - CARD_LIFT, room);
    return [at[0], Math.min(y, at[1])];
}
