// The Inner Space Plugin (Inner Space, CONTEXT.md): a Zone that names another Space, such as a
// shop's own plan in a shopping centre's unit or a room in a flat, gets **See inside** on its place
// card. Going in, the camera turns to the Zone (in 2D, pans and zooms to it), the plan fades, and
// the Inner Space comes in on that spot, laid in by the Zone's `fit` (else on its own, framed
// whole); the Level switcher shows its Levels, and a button at the top, named after the level
// above, goes back out. An Inner Space may have Inner Spaces of its own (ADR-0034): from two
// levels down a breadcrumb goes straight back to any level, and going into a plan already shown
// goes back to it. A visitor's next move, or the View's `reset`, ends a move in or out where it
// is. The host loads each plan (`loadInnerSpace`), so a developer wires it to their own files and
// `embed.js` to hosted Spaces.
import { textIn, type AreaformDocument, type InnerSpaceRef } from '@areaform/core';
import { cardAnchor, cardButton, cardRoom, fillPlaceCard, type PlaceZone } from '../placeCard.ts';
import type { ViewPlugin } from '../plugins.ts';
import { tooltipText } from './tooltip.ts';
import { crumbs, goneInto, MAX_DEPTH, shownAt, type Inside } from './innerSpaceModel.ts';
import { zonePoint } from './wayfindingModel.ts';

export interface InnerSpaceOptions {
    /**
     * The plan of the Space a unit names, or null when there is none to show: unpublished,
     * deleted, or not allowed here. Asked once per Space, when its unit's card first opens.
     */
    loadInnerSpace(ref: InnerSpaceRef, unit: PlaceZone): Promise<AreaformDocument | null>;
    /** A visitor went into the unit's Inner Space, e.g. to count it for the centre. */
    onEnter?(unit: PlaceZone): void;
}

/** The Inner Space Plugin, with a handle for the host page. Give each View its own. */
export interface InnerSpacePlugin extends ViewPlugin {
    /**
     * Goes into the Inner Space of the Zone `zoneId` on the plan shown now, as **See inside**
     * does, e.g. for a link inside (`?inside=`). False when it has none to show.
     */
    enter(zoneId: string): Promise<boolean>;
    /** Up one level, as **← back** does; at the top already, nothing. */
    leave(): Promise<void>;
}

/** Milliseconds the plan takes to fade out, and in again. */
const FADE_MS = 250;
/** Seconds the camera takes to turn to the unit before going in. */
const TURN_SECONDS = 0.8;

/** The Zone `zoneId` names on the plan, with its Level, and its Inner Space. */
function unitOf(doc: AreaformDocument, zoneId: string) {
    for (const level of doc.levels) {
        const zone = level.zones.find((z) => z.id === zoneId);
        if (zone?.innerSpace) return { zone, levelId: level.id, ref: zone.innerSpace };
    }
    return null;
}

export function innerSpace(options: InnerSpaceOptions): InnerSpacePlugin {
    let running: { enter(id: string): Promise<boolean>; leave(): Promise<void> } | null = null;
    const plugin: ViewPlugin = ({ view, overlay }) => {
        const t = () => view.getTranslator();
        /** Each Space's plan as it loads, by its id: null when it cannot be shown. */
        const plans = new Map<string, Promise<AreaformDocument | null>>();
        const loaded = new Map<string, AreaformDocument | null>();
        const load = (ref: InnerSpaceRef, unit: PlaceZone) => {
            let plan = plans.get(ref.space);
            if (!plan) {
                plan = options.loadInnerSpace(ref, unit).catch((error: unknown) => {
                    console.error('[Areaform]', error);
                    return null;
                });
                plans.set(ref.space, plan);
                void plan.then((doc) => {
                    loaded.set(ref.space, doc);
                    view.placeCard.changed();
                    if (ownFor) drawOwnCard(ownFor);
                });
            }
            return plan;
        };
        /** The unit whose own card is open, while it is (see `drawOwnCard`). */
        let ownFor: PlaceZone | null = null;
        /** The levels gone into, the last one shown; empty on the host's own plan. */
        let stack: Inside[] = [];
        /** The plan the visitor is on: the last level gone into, or the host's own. */
        const shownPlan = () => stack.at(-1)?.doc ?? view.getHomeDocument();
        const nameOf = (doc: AreaformDocument) =>
            textIn(doc.name, doc.names, doc.languages, view.getContentLanguage()) ?? doc.name;
        let destroyed = false;
        /**
         * Counts moves in and out: each waits on the camera and the fade, and a later one, a
         * `reset` or the end of the Plugin, makes it stop where it is.
         */
        let moves = 0;
        const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
        const fade = (out: boolean) =>
            new Promise<void>((resolve) => {
                view.element.classList.toggle('af-inner-fade', out);
                if (reduced()) resolve();
                else setTimeout(resolve, FADE_MS);
            });

        // --- Elements --------------------------------------------------------------------------

        // **← back** and, from two levels down, the breadcrumb, at the top in the middle.
        const bar = document.createElement('nav');
        bar.className = 'af-inner-bar';
        bar.hidden = true;
        // It holds the top of the plan: a place card stays below it (`cardRoom`).
        bar.dataset.afTop = '';
        const back = document.createElement('button');
        back.type = 'button';
        back.className = 'af-inner-back';
        back.addEventListener('click', (e) => {
            e.stopPropagation();
            void leave();
        });
        const trail = document.createElement('ol');
        trail.className = 'af-inner-crumbs';
        bar.append(back, trail);
        // The unit's outline, kept over the shop's plan so the visitor sees where they went in.
        const svgNs = 'http://www.w3.org/2000/svg';
        const outline = document.createElementNS(svgNs, 'svg');
        outline.setAttribute('class', 'af-inner-unit');
        const outlinePath = document.createElementNS(svgNs, 'path');
        outline.append(outlinePath);
        outline.style.display = 'none';
        /** The card shown when no other Plugin shows one, e.g. without Directions. */
        const ownCard = document.createElement('div');
        ownCard.className = 'af-place-card';
        ownCard.hidden = true;
        // The own card joins the overlay only when it is first shown, so a plan with Wayfinding has one.
        overlay.append(outline, bar);

        const drawBack = () => {
            bar.hidden = stack.length === 0;
            if (stack.length === 0) return;
            const above = nameOf(stack.at(-2)?.doc ?? view.getHomeDocument());
            back.textContent = t().t('innerSpace.back', { name: above });
            back.setAttribute('aria-label', t().t('innerSpace.backLabel', { name: above }));
            bar.setAttribute('aria-label', t().t('innerSpace.where'));
            // Named as they are drawn, so in the Content Language shown now.
            const names = crumbs(view.getHomeDocument(), stack, nameOf);
            trail.hidden = names.length === 0;
            trail.replaceChildren(
                ...names.map((name, i) => {
                    const item = document.createElement('li');
                    if (i === names.length - 1) {
                        item.textContent = name;
                        item.setAttribute('aria-current', 'location');
                    } else item.append(cardButton(name, () => void goTo(i - 1)));
                    return item;
                }),
            );
        };
        const drawOutline = () => {
            // Only a fitted plan lies on its Zone; one on its own is elsewhere in its own plan.
            const inside = stack.at(-1);
            const ring = inside?.zone.innerSpace?.fit ? inside.zone.shape.outer : null;
            const points = ring?.map((p) => view.toScreen(p));
            if (!points || points.some((p) => p === null)) {
                outline.style.display = 'none';
                return;
            }
            outline.style.display = '';
            outlinePath.setAttribute(
                'd',
                `M${(points as [number, number][]).map(([x, y]) => `${x},${y}`).join('L')}Z`,
            );
        };

        // --- Going in and out ------------------------------------------------------------------

        /**
         * The Zone gone into, for Wayfinding's Through route (ADR-0031). From two levels down, the
         * Zones gone through joined by `/`, the plans on the way and which are fitted, so one route
         * goes in through each entrance as far as it can (ADR-0034).
         */
        const throughUnit = () => {
            const top = stack[0];
            if (!top) return undefined;
            const fitted = stack.every((inside) => inside.zone.innerSpace?.fit !== undefined);
            if (stack.length === 1) return { zoneId: top.zone.id, levelId: top.levelId, fitted };
            // Wayfinding goes in as far as the levels are fitted, and ends at the next Zone.
            return {
                zoneId: stack.map((inside) => inside.zone.id).join('/'),
                levelId: top.levelId,
                fitted,
                via: stack.slice(0, -1).map((inside) => inside.doc),
                fits: stack.map((inside) => inside.zone.innerSpace?.fit !== undefined),
            };
        };

        const enter = async (zoneId: string): Promise<boolean> => {
            if (destroyed) return false;
            const from = shownPlan();
            const above = stack.at(-1);
            if (view.getDocument() !== from) return false;
            const unit = unitOf(from, zoneId);
            if (!unit) return false;
            const move = ++moves;
            /** Whether this move still stands: nothing came after it, on the same plan. */
            const current = () =>
                move === moves &&
                !destroyed &&
                view.getDocument() === from &&
                stack.at(-1) === above;
            const plan = await load(unit.ref, { id: unit.zone.id, levelId: unit.levelId });
            if (!plan || !current()) return false;
            // A plan already shown above: going into it goes back there (ADR-0034).
            const shown = shownAt(view.getHomeDocument(), stack, plan.id);
            if (shown !== null) {
                await goTo(shown);
                return true;
            }
            if (stack.length >= MAX_DEPTH) return false;
            drawOwnCard(null);
            if (!reduced()) await view.lookAt(zoneId, { seconds: TURN_SECONDS });
            if (!current()) return false;
            await fade(true);
            if (!current()) {
                view.element.classList.remove('af-inner-fade');
                return false;
            }
            const inside = goneInto(above, unit.zone, unit.levelId, plan);
            stack = [...stack, inside];
            const fitted = unit.ref.fit !== undefined;
            view.showSpace(inside.doc, undefined, throughUnit());
            options.onEnter?.({ id: unit.zone.id, levelId: unit.levelId });
            // Laid into the Zone, the camera is already on it; on its own, it is framed whole.
            if (!fitted) view.fit();
            view.holdMotion('innerSpace', true);
            drawBack();
            drawOutline();
            await fade(false);
            return true;
        };

        /** Back to the level `index` of the stack, -1 for the host's own plan, by **← back** or a crumb. */
        const goTo = async (index: number) => {
            if (index >= stack.length - 1) return;
            // The Zone the visitor went in by, on the level gone back to, to show it there.
            const wentInBy = stack[index + 1]!;
            const move = ++moves;
            await fade(true);
            // A later move owns the fade now; a `reset` has already cleared it.
            if (move !== moves || destroyed || stack[index + 1] !== wentInBy) return;
            stack = stack.slice(0, index + 1);
            const to = stack.at(-1);
            // Back home, `spaceChange` clears what was inside.
            if (!to) view.showSpace(null, wentInBy.levelId);
            else view.showSpace(to.doc, wentInBy.levelId, throughUnit());
            await view.lookAt(wentInBy.zone.id, { seconds: 0 });
            drawBack();
            drawOutline();
            await fade(false);
        };
        const leave = () => goTo(stack.length - 2);

        // --- The place card --------------------------------------------------------------------

        const button = (zone: PlaceZone) => {
            if (view.getDocument() !== shownPlan()) return null;
            const unit = unitOf(view.getDocument(), zone.id);
            if (!unit) return null;
            // Asked for when the card first opens; the button comes once the plan is there.
            if (!loaded.has(unit.ref.space)) {
                void load(unit.ref, zone);
                return null;
            }
            return loaded.get(unit.ref.space)
                ? { label: t().t('innerSpace.seeInside'), run: () => void enter(zone.id) }
                : null;
        };

        /** Without a Plugin showing the place card, a Zone with an Inner Space shows its own. */
        const drawOwnCard = (zone: PlaceZone | null) => {
            ownFor = zone;
            const found = zone && button(zone);
            if (!zone || !found) {
                ownCard.hidden = true;
                ownCard.replaceChildren();
                ownCard.remove();
                return;
            }
            if (!ownCard.isConnected) overlay.append(ownCard);
            const unit = unitOf(view.getDocument(), zone.id)!;
            const title = tooltipText(
                view.getDocument(),
                { kind: 'zone', ...zone },
                t(),
                view.getContentLanguage(),
            )?.title;
            fillPlaceCard(ownCard, {
                title: title ?? '',
                body: [cardButton(found.label, found.run, 'af-primary')],
                closeLabel: t().t('placeCard.close'),
                onClose: () => drawOwnCard(null),
            });
            // Shown before it is measured: a hidden card is 0 px tall.
            ownCard.hidden = false;
            const screen =
                view.getView() === '2d'
                    ? cardAnchor(unit.zone, (p) => view.toScreen(p), cardRoom(ownCard))
                    : view.toScreen(zonePoint(unit.zone));
            ownCard.hidden = screen === null;
            if (screen) ownCard.style.transform = `translate(${screen[0]}px, ${screen[1]}px)`;
        };
        /** What is drawn over the plan moves with it. */
        const follow = () => {
            drawOutline();
            if (ownFor) drawOwnCard(ownFor);
        };

        const offs = [
            view.placeCard.add(button),
            view.on('zoneClick', ({ id, levelId }) => {
                if (!view.placeCard.hosted()) drawOwnCard({ id, levelId });
            }),
            view.on('backgroundClick', () => drawOwnCard(null)),
            view.on('levelChange', () => drawOwnCard(null)),
            view.on('camera2dChange', follow),
            view.on('camera3dChange', follow),
            view.on('viewChange', drawOutline),
            // A reset while the camera still turns to the unit, before any Space changed.
            view.on('reset', () => {
                moves += 1;
                view.element.classList.remove('af-inner-fade');
            }),
            view.on('spaceChange', ({ inner }) => {
                if (inner) return;
                // Back on the host's own plan, by **← back** or the View's `reset`, which also ends
                // a move in or out still on its way.
                stack = [];
                moves += 1;
                view.element.classList.remove('af-inner-fade');
                view.holdMotion('innerSpace', false);
                drawBack();
                drawOutline();
            }),
        ];
        running = { enter, leave };
        return () => {
            destroyed = true;
            moves += 1;
            running = null;
            for (const off of offs) off();
            view.holdMotion('innerSpace', false);
            view.element.classList.remove('af-inner-fade');
            if (stack[0]) view.showSpace(null, stack[0].levelId);
            outline.remove();
            bar.remove();
            ownCard.remove();
        };
    };
    return Object.assign(plugin, {
        enter: (zoneId: string) => running?.enter(zoneId) ?? Promise.resolve(false),
        leave: () => running?.leave() ?? Promise.resolve(),
    });
}
