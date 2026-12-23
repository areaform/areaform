import type { AreaformDocument, Zone } from '@areaform/core';
import { furnishRule } from '@areaform/objects';
import type { EditorController } from '../interaction/controller.ts';
import { useControllerState } from './hooks.ts';
import { useI18n } from './i18n.ts';

/**
 * Furnish in a Zone's Properties (ADR-0040 update: Furnish): a button that shows a proposal on the
 * plan, then the side its rows run along, Shuffle, Apply and Cancel. On the 2D plan only.
 */
export function FurnishPanel({
    controller,
    doc,
    zone,
}: {
    controller: EditorController | null;
    doc: AreaformDocument;
    zone: Zone;
}) {
    const i18n = useI18n();
    const state = useControllerState(controller);
    if (!controller || !state || state.view !== '2d') return null;
    const rule = !zone.restricted && furnishRule(doc.kind, zone.category, doc.categories);
    const furnish = state.furnish?.zoneId === zone.id ? state.furnish : null;
    return (
        <>
            <dt title={i18n.t('furnish.hint')}>{i18n.t('furnish.title')}</dt>
            {!furnish ? (
                <dd className="af-buttons">
                    <button
                        type="button"
                        className="af-button"
                        disabled={!rule}
                        title={rule ? i18n.t('furnish.hint') : i18n.t('furnish.none')}
                        onClick={() => controller.startFurnish(zone.id)}
                    >
                        {i18n.t('furnish.start')}
                    </button>
                </dd>
            ) : (
                <dd className="af-furnish">
                    <p className="af-muted" aria-live="polite">
                        {furnish.objects > 0
                            ? i18n.t('furnish.proposed', {
                                  objects: i18n.t('count.object', { count: furnish.objects }),
                              })
                            : i18n.t('furnish.empty')}
                    </p>
                    <div className="af-buttons">
                        <span className="af-muted">{i18n.t('furnish.along')}</span>
                    </div>
                    <div className="af-buttons">
                        <span className="af-segmented">
                            <button
                                type="button"
                                className="af-button"
                                aria-pressed={furnish.side === null}
                                onClick={() => controller.setFurnishSide(null)}
                            >
                                {i18n.t('furnish.automatic')}
                            </button>
                            <button
                                type="button"
                                className="af-button"
                                aria-pressed={
                                    furnish.side !== null || state.tool === 'furnish-side'
                                }
                                onClick={() => controller.pickFurnishSide()}
                            >
                                {furnish.side !== null
                                    ? i18n.t('furnish.pickedSide')
                                    : i18n.t('furnish.pick')}
                            </button>
                        </span>
                    </div>
                    <div className="af-buttons">
                        <button
                            type="button"
                            className="af-button"
                            title={i18n.t('furnish.shuffleTitle')}
                            onClick={() => controller.shuffleFurnish()}
                        >
                            {i18n.t('furnish.shuffle')}
                        </button>
                        <button
                            type="button"
                            className="af-button af-primary"
                            disabled={furnish.objects === 0 && furnish.replaces === 0}
                            onClick={() => controller.applyFurnish()}
                        >
                            {i18n.t('furnish.apply')}
                        </button>
                        <button
                            type="button"
                            className="af-button"
                            onClick={() => controller.cancelFurnish()}
                        >
                            {i18n.t('common.cancel')}
                        </button>
                    </div>
                </dd>
            )}
        </>
    );
}
