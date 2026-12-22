import { createEditor, createSpace } from '@areaform/core';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AreaformEditor, type PropertiesContext } from './index.ts';
import { PropertiesPanel } from './PropertiesPanel.tsx';

describe('AreaformEditor renderProperties', () => {
    it("shows the host's fields in the sidebar, with the Level shown and the selection", () => {
        const editor = createEditor(
            createSpace({ name: 'Hall', kind: 'exhibition', size: [20, 10] }),
        );
        const seen: PropertiesContext[] = [];

        const html = renderToStaticMarkup(
            createElement(AreaformEditor, {
                editor,
                renderProperties: (context) => {
                    seen.push(context);
                    return createElement('p', null, `Price for ${context.level.name}`);
                },
            }),
        );

        expect(html).toContain('<div class="af-host-properties"><p>Price for Level 1</p></div>');
        expect(seen[0]).toMatchObject({ selection: [], doc: editor.getDocument(), editor });
    });
});

describe('The Stand panel (ADR-0043)', () => {
    const booth = (stand?: { style: 'shell'; fascia?: string }) => {
        const editor = createEditor(
            createSpace({ name: 'Hall', kind: 'exhibition', size: [20, 10] }),
        );
        const levelId = editor.getDocument().levels[0]!.id;
        editor.exec({
            type: 'zone.add',
            levelId,
            zone: {
                id: 'A',
                category: 'booth',
                label: 'Acme',
                shape: {
                    outer: [
                        [2, 4],
                        [5, 4],
                        [5, 7],
                        [2, 7],
                    ],
                },
                ...(stand && { stand }),
            },
        });
        const doc = editor.getDocument();
        return renderToStaticMarkup(
            createElement(PropertiesPanel, {
                editor,
                controller: null,
                doc,
                level: doc.levels[0]!,
                selection: [{ kind: 'zone', id: 'A', levelId }],
            }),
        );
    };

    it('offers a stand on a booth without one', () => {
        expect(booth()).toContain('Add a stand');
    });

    it('shows a stand’s fascia text, height and Remove', () => {
        const html = booth({ style: 'shell', fascia: 'ACME Ltd' });
        expect(html).toContain('value="ACME Ltd"');
        expect(html).toContain('Remove stand');
        expect(html).not.toContain('Add a stand');
    });
});
