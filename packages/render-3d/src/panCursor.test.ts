import { describe, expect, it } from 'vitest';
import { panCursor, pansOnPress } from './panCursor.ts';

const keys = { ctrlKey: false, metaKey: false, shiftKey: false };

describe('the hand over the 3D view', () => {
    it('pans on a right press, or a left press with Cmd, Ctrl or Shift, as OrbitControls does', () => {
        expect(pansOnPress({ ...keys, button: 2 })).toBe(true);
        expect(pansOnPress({ ...keys, button: 0, metaKey: true })).toBe(true);
        expect(pansOnPress({ ...keys, button: 0, ctrlKey: true })).toBe(true);
        expect(pansOnPress({ ...keys, button: 0, shiftKey: true })).toBe(true);
        expect(pansOnPress({ ...keys, button: 0 })).toBe(false);
        expect(pansOnPress({ ...keys, button: 1, metaKey: true })).toBe(false);
    });

    it('opens the hand while the key is held over the view, and closes it while moving', () => {
        expect(panCursor({ panning: false, keyHeld: true, over: true })).toBe('grab');
        expect(panCursor({ panning: false, keyHeld: true, over: false })).toBe('');
        expect(panCursor({ panning: false, keyHeld: false, over: true })).toBe('');
        expect(panCursor({ panning: true, keyHeld: false, over: false })).toBe('grabbing');
    });
});
