// The line under the plan saying what the tool in hand does (owner, 2026-12-17): the Editor's
// tools had only their icons and the shortcuts window. One line that follows the tool and its mode,
// not a popup on every click. One-job tools (calibrate, here, place, furnish-side) and a message
// from a tool keep their own prompts, so this says nothing then.
import type { ControllerState } from './controller.ts';
import type { PlainMessageKey } from '../i18n/translator.ts';

type HintState = Pick<
    ControllerState,
    'tool' | 'shapeMode' | 'outlineMode' | 'objectType' | 'selection' | 'view' | 'message'
>;

/** The message key for the line under the plan, or null for none. */
export function toolHint(state: HintState): PlainMessageKey | null {
    if (state.view !== '2d' || state.message) return null;
    const shape = state.shapeMode === 'rectangle' ? 'Rectangle' : 'Polygon';
    switch (state.tool) {
        case 'select':
            return state.selection.length > 0 ? 'hint.selected' : 'hint.select';
        case 'wall':
            return 'hint.wall';
        case 'zone':
        case 'obstacle':
        case 'connection':
            return `hint.shape${shape}`;
        case 'door':
            return 'hint.door';
        case 'outline':
            return state.outlineMode === 'hole' ? 'hint.outlineHole' : 'hint.outline';
        case 'ruler':
            return 'hint.ruler';
        case 'object':
            return state.objectType ? 'hint.objectPlacing' : 'hint.object';
        default:
            return null;
    }
}
