import type { AreaformDocument, Editor } from '@areaform/core';
import { elementName } from '../document/problems.ts';
import { clearFlag, type ToCheck } from '../document/toCheck.ts';
import { useI18n } from './i18n.ts';

/**
 * What an AI assistant flagged for the person to check: each its Element's name and the reason,
 * a button that shows the Element, and **Done**, which clears the flag.
 */
export function ToCheckPanel({
    doc,
    editor,
    items,
    onShow,
}: {
    doc: AreaformDocument;
    editor: Editor;
    items: ToCheck[];
    onShow: (item: ToCheck) => void;
}) {
    const i18n = useI18n();
    const levels = doc.levels.length > 1;
    return (
        <ul className="af-problems af-to-check">
            {items.map((item, i) => {
                const levelId = 'levelId' in item.ref ? item.ref.levelId : item.ref.id;
                const level = levels && doc.levels.find((l) => l.id === levelId);
                const name = elementName(doc, item.ref, i18n);
                return (
                    <li key={`${item.ref.id}:${item.reason}:${i}`}>
                        <button type="button" onClick={() => onShow(item)}>
                            <span>
                                <strong>{name}</strong>: {item.reason}
                            </span>
                            {level && <span className="af-muted">{level.name}</span>}
                        </button>
                        <button
                            type="button"
                            className="af-button"
                            aria-label={i18n.t('toCheck.doneLabel', { name })}
                            onClick={() => {
                                const command = clearFlag(editor.getDocument(), item);
                                if (command) editor.exec(command);
                            }}
                        >
                            {i18n.t('toCheck.done')}
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}
