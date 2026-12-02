// The sidebar's **This Space** section: the Space's name, in the language being filled in as a
// Zone's label is, its Space Kind (ADR-0034) and its own Zone Categories (ADR-0018). The name is the owner's: an editor invited to
// this Space alone sees it and cannot change it, as the server keeps it (ADR-0031).
import { presetFor, type AreaformDocument, type Editor, type Preset } from '@areaform/core';
import type { ReactNode } from 'react';
import { CategoriesPart } from './CategoriesPart.tsx';
import { KindPicker } from './KindPicker.tsx';
import { TranslatableField, translatableCaption } from './LanguagesPanel.tsx';
import { useI18n } from './i18n.ts';

export function SpacePanel({
    editor,
    doc,
    presets,
    filling,
    canRename,
    renaming,
    extra,
}: {
    editor: Editor;
    doc: AreaformDocument;
    presets: Record<string, Preset> | undefined;
    filling: string | undefined;
    canRename: boolean;
    /** The name selected as the section first shows, to type a better one at once. */
    renaming: boolean;
    /** The host's own at the end, such as **Make it a place**. */
    extra?: ReactNode;
}) {
    const i18n = useI18n();
    return (
        <div className="af-space-panel">
            <dl className="af-props">
                <dt>
                    {translatableCaption(doc, filling, i18n.t('props.name'), (language) =>
                        i18n.t('props.nameIn', { language }),
                    )}
                </dt>
                <dd>
                    <TranslatableField
                        editor={editor}
                        doc={doc}
                        target={{ kind: 'space' }}
                        text={doc.name}
                        translations={doc.names}
                        filling={filling}
                        aria-label={i18n.t('space.name')}
                        readOnly={!canRename}
                        autoSelect={renaming && canRename}
                        resetOnCommit
                        // A Space always has a name: an empty one keeps the old.
                        onDefault={(name) => {
                            const trimmed = name.trim();
                            if (trimmed && trimmed !== doc.name)
                                editor.exec({ type: 'space.update', changes: { name: trimmed } });
                        }}
                    />
                    {!canRename && <span className="af-muted">{i18n.t('space.ownerRenames')}</span>}
                </dd>
                <dt>{i18n.t('kind.label')}</dt>
                <dd className="af-kind">
                    <KindPicker
                        value={doc.kind}
                        presets={presets}
                        onChange={(kind) =>
                            editor.exec({ type: 'space.update', changes: { kind } })
                        }
                    />
                </dd>
            </dl>
            <CategoriesPart
                editor={editor}
                doc={doc}
                preset={presetFor(doc.kind, presets)}
                filling={filling}
            />
            {extra}
        </div>
    );
}
