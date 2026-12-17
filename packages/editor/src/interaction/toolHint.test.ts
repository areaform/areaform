import { describe, expect, it } from 'vitest';
import { toolHint } from './toolHint.ts';

const base: Parameters<typeof toolHint>[0] = {
    tool: 'select',
    shapeMode: 'rectangle',
    outlineMode: 'edit',
    objectType: null,
    selection: [],
    view: '2d',
    message: null,
};

describe('the line under the plan', () => {
    it('follows the tool and its mode', () => {
        expect(toolHint(base)).toBe('hint.select');
        expect(toolHint({ ...base, selection: [{ kind: 'zone', id: 'z1', levelId: 'l1' }] })).toBe(
            'hint.selected',
        );
        expect(toolHint({ ...base, tool: 'wall' })).toBe('hint.wall');
        expect(toolHint({ ...base, tool: 'zone' })).toBe('hint.shapeRectangle');
        expect(toolHint({ ...base, tool: 'obstacle', shapeMode: 'polygon' })).toBe(
            'hint.shapePolygon',
        );
        expect(toolHint({ ...base, tool: 'outline', outlineMode: 'hole' })).toBe(
            'hint.outlineHole',
        );
        expect(toolHint({ ...base, tool: 'object', objectType: 'desk' })).toBe(
            'hint.objectPlacing',
        );
    });

    it('says nothing in 3D, over a tool message, or in a one-job tool with its own prompt', () => {
        expect(toolHint({ ...base, view: '3d' })).toBeNull();
        expect(toolHint({ ...base, message: 'Cannot paste here.' })).toBeNull();
        expect(toolHint({ ...base, tool: 'calibrate' })).toBeNull();
        expect(toolHint({ ...base, tool: 'here' })).toBeNull();
    });
});
