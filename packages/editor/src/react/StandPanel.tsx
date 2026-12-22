import { useState } from 'react';
import { STAND_HEIGHT, type Editor, type Level, type Zone, type ZoneStand } from '@areaform/core';
import { execInOneStep } from '../document/oneStep.ts';
import {
    addStandCommands,
    boothsWithoutStand,
    offersStand,
    standCommands,
    withFascia,
    withHeight,
} from '../document/stands.ts';
import type { EditorController } from '../interaction/controller.ts';
import { CommitInput } from './CommitInput.tsx';
import { useControllerState } from './hooks.ts';
import { useI18n } from './i18n.ts';
import { LengthCaption, LengthInput } from './LengthInput.tsx';

/** "On all booths of this level": a stand on every booth of `level` without one, one step. */
function AddAll({ editor, level, furnish }: { editor: Editor; level: Level; furnish: boolean }) {
    const i18n = useI18n();
    const without = boothsWithoutStand(level);
    if (without.length === 0) return null;
    return (
        <div className="af-buttons">
            <button
                type="button"
                className="af-button"
                title={i18n.t('stand.addAllHint')}
                onClick={() => add(editor, level.id, without, furnish)}
            >
                {i18n.t('stand.addAll')}
            </button>
        </div>
    );
}

/** Stands added to `zones`, furnished for them when `furnish`, as one undo step. */
const add = (editor: Editor, levelId: string, zones: Zone[], furnish: boolean) =>
    execInOneStep(editor, addStandCommands(editor.getDocument(), levelId, zones, { furnish }));

/** "With furniture" for adding stands (ADR-0043); its caller keeps it, on by default. */
function WithFurniture({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
    const i18n = useI18n();
    return (
        <label className="af-buttons" title={i18n.t('stand.withFurnitureHint')}>
            <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
            {i18n.t('stand.withFurniture')}
        </label>
    );
}

/**
 * A Zone's stand in its Properties (ADR-0043): Add a stand, or its style, fascia text, height,
 * the sides opened or closed on the plan, and Remove. Shown on booths and sponsors' spaces, and on
 * any Zone that has a stand; "On all booths of this level" adds one wherever they have none.
 */
export function StandPanel({
    editor,
    controller,
    level,
    zone,
}: {
    editor: Editor;
    controller: EditorController | null;
    level: Level;
    zone: Zone;
}) {
    const i18n = useI18n();
    const state = useControllerState(controller);
    const [furnish, setFurnish] = useState(true);
    if (!offersStand(zone)) return null;
    const withFurniture = <WithFurniture on={furnish} onChange={setFurnish} />;
    const stand = zone.stand;
    const set = (next: ZoneStand | undefined) =>
        editor.exec({
            type: 'zone.update',
            levelId: level.id,
            zoneId: zone.id,
            changes: { stand: next },
        });
    // Only for other booths: this one has its own Add a stand.
    const otherBoothsWithout = boothsWithoutStand(level).some((z) => z.id !== zone.id);
    if (!stand)
        return (
            <>
                <dt title={i18n.t('stand.hint')}>{i18n.t('stand.title')}</dt>
                <dd className="af-furnish">
                    <div className="af-buttons">
                        <button
                            type="button"
                            className="af-button"
                            onClick={() => add(editor, level.id, [zone], furnish)}
                        >
                            {i18n.t('stand.add')}
                        </button>
                    </div>
                    {otherBoothsWithout && (
                        <AddAll editor={editor} level={level} furnish={furnish} />
                    )}
                    {withFurniture}
                </dd>
            </>
        );
    const height = i18n.t('stand.height');
    return (
        <>
            <dt title={i18n.t('stand.hint')}>{i18n.t('stand.title')}</dt>
            <dd className="af-furnish">
                <p className="af-muted">{i18n.t('stand.shell')}</p>
                <div className="af-buttons">
                    {state?.view === '2d' && (
                        <button
                            type="button"
                            className="af-button"
                            aria-pressed={state.tool === 'stand-side'}
                            onClick={() => controller?.pickStandSides(zone.id)}
                        >
                            {i18n.t('stand.sides')}
                        </button>
                    )}
                    <button type="button" className="af-button" onClick={() => set(undefined)}>
                        {i18n.t('stand.remove')}
                    </button>
                </div>
                {otherBoothsWithout && (
                    <>
                        <AddAll editor={editor} level={level} furnish={furnish} />
                        {withFurniture}
                    </>
                )}
            </dd>
            <dt>{i18n.t('stand.fascia')}</dt>
            <dd>
                <CommitInput
                    value={stand.fascia ?? ''}
                    placeholder={zone.label ?? ''}
                    aria-label={i18n.t('stand.fascia')}
                    onCommit={(text) => set(withFascia(stand, text))}
                />
            </dd>
            <LengthCaption name={height} />
            <dd>
                <LengthInput
                    metres={stand.height ?? STAND_HEIGHT}
                    label={height}
                    onCommit={(metres) => set(withHeight(stand, metres))}
                />
            </dd>
        </>
    );
}

/**
 * Add or remove stands on several selected booths at once, one undo step; and on all booths of
 * the Level.
 */
export function StandsForSelection({
    editor,
    level,
    zones,
}: {
    editor: Editor;
    level: Level;
    zones: Zone[];
}) {
    const i18n = useI18n();
    const [furnish, setFurnish] = useState(true);
    const booths = zones.filter(offersStand);
    if (booths.length === 0) return null;
    const without = booths.filter((z) => !z.stand).length;
    return (
        <dl className="af-props">
            <dt title={i18n.t('stand.hint')}>{i18n.t('stand.title')}</dt>
            <dd className="af-furnish">
                <div className="af-buttons">
                    {without > 0 && (
                        <button
                            type="button"
                            className="af-button"
                            onClick={() => add(editor, level.id, booths, furnish)}
                        >
                            {i18n.t('stand.add')}
                        </button>
                    )}
                    {without < booths.length && (
                        <button
                            type="button"
                            className="af-button"
                            onClick={() =>
                                execInOneStep(editor, standCommands(level.id, booths, false))
                            }
                        >
                            {i18n.t('stand.remove')}
                        </button>
                    )}
                </div>
                <AddAll editor={editor} level={level} furnish={furnish} />
                {(without > 0 || boothsWithoutStand(level).length > 0) && (
                    <WithFurniture on={furnish} onChange={setFurnish} />
                )}
            </dd>
        </dl>
    );
}
