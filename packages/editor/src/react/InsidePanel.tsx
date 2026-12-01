// A Zone's **Inside** (Inner Space, CONTEXT.md): another Space shown inside it, such as a shop's
// own plan in a shopping centre's unit or a room in a flat (ADR-0034). The owner pastes its link,
// chooses one of their own Spaces, or makes one for the Zone, which then opens to be drawn; a
// pasted or chosen one is fitted into the Zone: **Fit to the zone** turns and centres it, and the
// numbers correct it. Which Spaces there are, and their plans, are the host's to say.
import {
    boundingBox,
    fitToUnit,
    presetFor,
    type AreaformDocument,
    type Editor,
    type InnerSpaceFit,
    type InnerSpaceRef,
    type Preset,
    type Zone,
} from '@areaform/core';
import { useEffect, useState } from 'react';
import { innerKind, innerName, type InnerSpaceSource } from '../document/innerSpaces.ts';
import { CommitInput } from './CommitInput.tsx';
import { useI18n } from './i18n.ts';
import { LengthInput, useUnits } from './LengthInput.tsx';
import { MIN_INNER_SIDE, stepForZone, stepLabel } from '../interaction/gridSteps.ts';
import { formatLength } from '../interaction/units.ts';

/** The Inner Space's plan as last loaded: undefined while loading, null when it cannot be shown. */
export function useInnerPlan(source: InnerSpaceSource | undefined, space: string | undefined) {
    const [plan, setPlan] = useState<{ space: string; doc: AreaformDocument | null } | null>(null);
    useEffect(() => {
        if (!source || !space) return;
        let current = true;
        source.load(space).then(
            (doc) => current && setPlan({ space, doc }),
            () => current && setPlan({ space, doc: null }),
        );
        return () => {
            current = false;
        };
    }, [source, space]);
    return plan && plan.space === space ? plan.doc : undefined;
}

const DEGREES = 180 / Math.PI;

export function InsidePanel({
    editor,
    levelId,
    zone,
    preset,
    presets,
    source,
}: {
    editor: Editor;
    levelId: string;
    zone: Zone;
    /** The Space's Preset, for the name of a Zone Category a new Space takes. */
    preset: Preset;
    /** The host's Presets, for the grid of a Space of another Kind made inside. */
    presets: Record<string, Preset> | undefined;
    source: InnerSpaceSource | undefined;
}) {
    const i18n = useI18n();
    const inner = zone.innerSpace;
    const plan = useInnerPlan(source, inner?.space);
    const [opened, setOpened] = useState<{ count: number; days: number } | null>(null);
    useEffect(() => {
        if (!inner || !source?.opens) return;
        let current = true;
        void source.opens().then(
            ({ days, counts }) => current && setOpened({ count: counts[zone.id] ?? 0, days }),
            () => current && setOpened(null),
        );
        return () => {
            current = false;
        };
    }, [inner, source, zone.id]);
    const [choices, setChoices] = useState<{ space: string; name: string }[]>([]);
    const [making, setMaking] = useState(false);
    const make = source?.makeForZone ?? source?.makeForUnit;
    const units = useUnits();
    const box = boundingBox(zone.shape.outer);
    /** The Zone's shorter side: under `MIN_INNER_SIDE` it is too small for a plan of its own. */
    const shortSide = Math.min(box.maxX - box.minX, box.maxY - box.minY);
    const tooSmall = shortSide < MIN_INNER_SIDE;
    const least =
        units === 'metric'
            ? stepLabel(MIN_INNER_SIDE, units, i18n)
            : formatLength(MIN_INNER_SIDE, units, i18n);
    const tooSmallText = i18n.t('inside.tooSmall', { size: least });
    /** Why **Make a plan for this zone** made none: the host's sentence, e.g. a plan's limit. */
    const [refused, setRefused] = useState<string | null>(null);
    // The Organisation's own Spaces: to choose one, and to know which named one **Open** opens.
    useEffect(() => {
        if (!source?.choices) return;
        let current = true;
        source.choices().then(
            (list) => current && setChoices(list),
            () => current && setChoices([]),
        );
        return () => {
            current = false;
        };
    }, [source]);
    /** Whether **Open** opens the named Space: one the person may edit, as the host says. */
    const [openable, setOpenable] = useState(false);
    useEffect(() => {
        setOpenable(false);
        if (!inner || !source?.open || !source.canOpen) return;
        let current = true;
        source.canOpen(inner.space).then(
            (can) => current && setOpenable(can),
            () => current && setOpenable(false),
        );
        return () => {
            current = false;
        };
    }, [inner, source]);

    const set = (innerSpace: InnerSpaceRef | undefined) =>
        editor.exec({ type: 'zone.update', levelId, zoneId: zone.id, changes: { innerSpace } });
    /** Names a Space, fitted into the unit at once when its plan can be read. */
    const choose = async (space: string) => {
        set({ space });
        const doc = await source?.load(space).catch(() => null);
        if (doc) set({ space, fit: fitToUnit(zone.shape, doc) });
    };
    const setFit = (fit: Partial<InnerSpaceFit>) =>
        inner?.fit && set({ ...inner, fit: { ...inner.fit, ...fit } });

    if (!inner)
        return (
            <>
                <dt title={i18n.t('inside.hint')}>{i18n.t('inside.title')}</dt>
                <dd className="af-inside">
                    <CommitInput
                        value=""
                        placeholder={i18n.t('inside.paste')}
                        aria-label={i18n.t('inside.paste')}
                        onCommit={(text) => {
                            const space = source?.parse ? source.parse(text) : text.trim() || null;
                            if (space) void choose(space);
                        }}
                    />
                    {choices.length > 0 && (
                        <select
                            aria-label={i18n.t('inside.choose')}
                            value=""
                            onChange={(e) => e.target.value && void choose(e.target.value)}
                        >
                            <option value="">{i18n.t('inside.choose')}</option>
                            {choices.map((c) => (
                                <option key={c.space} value={c.space}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    )}
                    {make && (
                        <button
                            type="button"
                            className="af-button"
                            disabled={making || tooSmall}
                            title={tooSmall ? tooSmallText : undefined}
                            onClick={() => {
                                setMaking(true);
                                setRefused(null);
                                const doc = editor.getDocument();
                                const kind = innerKind(doc.kind);
                                // Fine enough for the Zone's size: a shelf is not drawn on a 1 m grid.
                                const own = kind === doc.kind ? preset : presetFor(kind, presets);
                                make({
                                    zone,
                                    levelId,
                                    kind,
                                    name: innerName(doc, zone, preset, i18n),
                                    gridStep: stepForZone(shortSide, own.gridStep, units),
                                })
                                    .then((ref) => {
                                        set(ref);
                                        source?.open?.(ref.space, { made: true });
                                    })
                                    .catch((error: unknown) =>
                                        setRefused(
                                            error instanceof Error && error.message
                                                ? error.message
                                                : i18n.t('inside.makeFailed'),
                                        ),
                                    )
                                    .finally(() => setMaking(false));
                            }}
                        >
                            {i18n.t(making ? 'inside.making' : 'inside.make')}
                        </button>
                    )}
                    {make && tooSmall && <span className="af-muted">{tooSmallText}</span>}
                    {refused && (
                        <span className="af-muted" role="alert">
                            {refused}
                        </span>
                    )}
                </dd>
            </>
        );

    return (
        <>
            <dt title={i18n.t('inside.hint')}>{i18n.t('inside.title')}</dt>
            <dd className="af-inside">
                <span>{plan?.name ?? inner.space}</span>
                {plan === null && source && (
                    <span className="af-muted">{i18n.t('inside.unpublished')}</span>
                )}
                {opened && <span className="af-muted">{i18n.t('inside.opened', opened)}</span>}
                {openable && source?.open && (
                    <button
                        type="button"
                        className="af-button"
                        onClick={() => source.open!(inner.space)}
                    >
                        {i18n.t('inside.open')}
                    </button>
                )}
                <button
                    type="button"
                    className="af-button"
                    disabled={!plan}
                    onClick={() => plan && set({ ...inner, fit: fitToUnit(zone.shape, plan) })}
                >
                    {i18n.t('inside.fit')}
                </button>
                {inner.fit && (
                    <button
                        type="button"
                        className="af-button"
                        onClick={() => set({ space: inner.space })}
                    >
                        {i18n.t('inside.onItsOwn')}
                    </button>
                )}
                <button type="button" className="af-button" onClick={() => set(undefined)}>
                    {i18n.t('inside.remove')}
                </button>
            </dd>
            {inner.fit && (
                <>
                    <dt>{i18n.t('inside.x')}</dt>
                    <dd>
                        <LengthInput
                            metres={inner.fit.x}
                            label={i18n.t('inside.x')}
                            allowZeroOrLess
                            onCommit={(x) => setFit({ x })}
                        />
                    </dd>
                    <dt>{i18n.t('inside.y')}</dt>
                    <dd>
                        <LengthInput
                            metres={inner.fit.y}
                            label={i18n.t('inside.y')}
                            allowZeroOrLess
                            onCommit={(y) => setFit({ y })}
                        />
                    </dd>
                    <dt>{i18n.t('inside.turn')}</dt>
                    <dd>
                        <CommitInput
                            value={String(Math.round(inner.fit.rotation * DEGREES * 10) / 10)}
                            aria-label={i18n.t('inside.turn')}
                            onCommit={(text) => {
                                const degrees = Number(text.replace(',', '.'));
                                if (Number.isFinite(degrees))
                                    setFit({ rotation: degrees / DEGREES });
                            }}
                        />
                    </dd>
                </>
            )}
        </>
    );
}
