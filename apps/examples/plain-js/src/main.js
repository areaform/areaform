// A plan from plan.json in 3D, a button for each item in it, and a card about the item shown.
// A button and a click on the plan do the same: the camera turns to the item, the card fills in.
import { fromJSON } from '@areaform/core';
import { defaultTheme } from '@areaform/render-2d';
import { createView } from '@areaform/view';
import '@areaform/view/styles.css';
import plan from './plan.json';
import './style.css';

const loaded = fromJSON(plan);
if (!loaded.ok) throw new Error(`plan.json: ${JSON.stringify(loaded.errors)}`);
const doc = loaded.doc;
const level = doc.levels[0];

// The items to show: every Zone with `data`. Add a Zone with `data` to plan.json, and it gets a
// button too.
const items = level.zones.filter((zone) => zone.data);

// The Viewpoints the Tour flies through, in their order in plan.json.
const viewpoints = level.viewpoints ?? [];

// The plan's look: the item shown is outlined in the page's blue, not the default orange.
const theme = { ...defaultTheme, highlight: { stroke: '#1f2de6', strokeWidth: 3 } };

const planElement = document.getElementById('plan');
const view = createView(planElement, {
    doc,
    theme,
    view: '3d',
    controls: true,
});

const card = document.getElementById('card');
const hint = document.getElementById('hint');
const buttons = document.getElementById('items');
/** What is shown: 'overview', 'tour', an item's id, or null once the visitor moved the camera. */
let pressed = null;

/** Turns the camera to an item and shows what its `data` says. */
function show(id) {
    const zone = items.find((z) => z.id === id);
    if (!zone) return overview();
    view.setMotion('none');
    view.lookAt(id, { angle: 'perspective' });
    view.highlight([{ kind: 'zone', id, levelId: level.id }]);
    const { description, ...facts } = zone.data;
    card.replaceChildren(
        el('h2', zone.label ?? zone.id),
        ...(description ? [el('p', description)] : []),
        // Any other field in `data` shows as a row: add "colour" or "link" and it is here.
        el(
            'dl',
            ...Object.entries(facts).flatMap(([key, value]) => [el('dt', key), el('dd', value)]),
        ),
    );
    card.hidden = false;
    hint.hidden = true;
    mark(id);
}

/** Back to the whole room: the Viewpoint "overview" in plan.json. */
function overview() {
    view.setMotion('none');
    view.flyTo('overview');
    view.highlight([]);
    card.hidden = true;
    hint.hidden = false;
    mark('overview');
}

/**
 * The camera flies through the plan's Viewpoints on its own, one after another, until the visitor
 * touches the plan or picks something here. While it runs, the plan's own controls show Pause.
 */
function tour() {
    view.setMotion('tour');
    view.highlight([]);
    card.hidden = true;
    hint.hidden = false;
    mark('tour');
}

// The plan's own clicks: on an item, or on the floor around them.
view.on('zoneClick', (e) => show(e.id));
view.on('backgroundClick', overview);

// A drag or a scroll on the plan ends the tour: the camera is the visitor's now. The plan's own
// buttons, such as Pause, are left to work.
for (const type of ['pointerdown', 'wheel']) planElement.addEventListener(type, planTouched);
function planTouched(event) {
    if (pressed !== 'tour' || event.target.closest('button')) return;
    view.setMotion('none');
    mark(null);
}

buttons.append(
    button('overview', 'Overview', 'Whole room', overview),
    button('tour', 'Tour', `${viewpoints.length} views`, tour),
    ...items.map((zone) =>
        button(zone.id, zone.label ?? zone.id, zone.data.price, () => show(zone.id)),
    ),
);
view.flyTo('overview', { seconds: 0 });
mark('overview');

/** A row of the list: the item's name, and its price on the right. */
function button(id, text, tag, onClick) {
    const b = el('button', el('span', text));
    if (tag) b.append(Object.assign(el('span', tag), { className: 'tag' }));
    b.type = 'button';
    b.dataset.id = id;
    b.addEventListener('click', onClick);
    return b;
}

/** Marks the button of what is shown. */
function mark(id) {
    pressed = id;
    for (const b of buttons.children) b.setAttribute('aria-pressed', String(b.dataset.id === id));
}

function el(tag, ...children) {
    const node = document.createElement(tag);
    node.append(...children);
    return node;
}
