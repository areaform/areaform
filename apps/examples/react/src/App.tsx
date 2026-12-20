// A plan from plan.json in 3D, a button for each item in it, and a card about the item shown.
// A button and a click on the plan do the same: the camera turns to the item, the card fills in.
import { fromJSON, type ElementRef } from '@areaform/core';
import { defaultTheme } from '@areaform/render-2d';
import { type View } from '@areaform/view';
import { AreaformView } from '@areaform/view/react';
import '@areaform/view/styles.css';
import { useRef, useState } from 'react';
import plan from './plan.json';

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

export function App() {
    const view = useRef<View>(null);
    // What is shown: 'overview', 'tour', an item's id, or null once the visitor moved the camera.
    const [pressed, setPressed] = useState<string | null>('overview');
    const item = items.find((z) => z.id === pressed);

    /** Turns the camera to an item and shows what its `data` says. */
    function show(id: string) {
        if (!items.some((z) => z.id === id)) return overview();
        view.current?.setMotion('none');
        void view.current?.lookAt(id, { angle: 'perspective' });
        setPressed(id);
    }

    /** Back to the whole room: the Viewpoint "overview" in plan.json. */
    function overview() {
        view.current?.setMotion('none');
        void view.current?.flyTo('overview');
        setPressed('overview');
    }

    /**
     * The camera flies through the plan's Viewpoints on its own, one after another, until the
     * visitor touches the plan or picks something here. While it runs, the plan's own controls
     * show Pause.
     */
    function tour() {
        view.current?.setMotion('tour');
        setPressed('tour');
    }

    // A drag or a scroll on the plan ends the tour: the camera is the visitor's now. The plan's
    // own buttons, such as Pause, are left to work.
    function planTouched(event: { target: EventTarget }) {
        if (pressed !== 'tour' || (event.target as Element).closest('button')) return;
        view.current?.setMotion('none');
        setPressed(null);
    }

    // Start at the overview, once the 3D view is ready: the ref is only filled after the first
    // render, too late for an effect here. `onReady3d` comes again on each switch back to 3D.
    const started = useRef(false);
    function ready3d() {
        if (started.current) return;
        started.current = true;
        void view.current?.flyTo('overview', { seconds: 0 });
    }

    const highlight: ElementRef[] = item ? [{ kind: 'zone', id: item.id, levelId: level.id }] : [];

    return (
        <main className="page">
            <div className="plan" onPointerDown={planTouched} onWheel={planTouched}>
                <AreaformView
                    ref={view}
                    doc={doc}
                    theme={theme}
                    defaultView="3d"
                    controls
                    highlight={highlight}
                    // The plan's own clicks: on an item, or on the floor around them.
                    onZoneClick={(e) => show(e.id)}
                    onBackgroundClick={overview}
                    onReady3d={ready3d}
                />
            </div>
            <aside className="side">
                <header>
                    <p className="eyebrow">Areaform · React</p>
                    <h1>Living room</h1>
                </header>
                <nav className="items" aria-label="Items">
                    <button type="button" aria-pressed={pressed === 'overview'} onClick={overview}>
                        <span>Overview</span>
                        <span className="tag">Whole room</span>
                    </button>
                    <button type="button" aria-pressed={pressed === 'tour'} onClick={tour}>
                        <span>Tour</span>
                        <span className="tag">{viewpoints.length} views</span>
                    </button>
                    {items.map((zone) => (
                        <button
                            key={zone.id}
                            type="button"
                            aria-pressed={pressed === zone.id}
                            onClick={() => show(zone.id)}
                        >
                            <span>{zone.label ?? zone.id}</span>
                            {zone.data?.price != null && (
                                <span className="tag">{String(zone.data.price)}</span>
                            )}
                        </button>
                    ))}
                </nav>
                {item ? (
                    <Card name={item.label ?? item.id} data={item.data!} />
                ) : (
                    <p className="hint">Pick an item, or click it on the plan</p>
                )}
            </aside>
        </main>
    );
}

/** The item's name and its `data`: any field besides `description` shows as a row. */
function Card({ name, data }: { name: string; data: Record<string, unknown> }) {
    const { description, ...facts } = data;
    return (
        <section className="card">
            <h2>{name}</h2>
            {typeof description === 'string' && <p>{description}</p>}
            <dl>
                {Object.entries(facts).map(([key, value]) => (
                    <div key={key}>
                        <dt>{key}</dt>
                        <dd>{String(value)}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}
