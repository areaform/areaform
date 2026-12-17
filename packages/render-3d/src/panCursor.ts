// The hand over the 3D view (owner, 2026-12-17): OrbitControls moves the view sideways with the
// right button, or the left with Cmd, Ctrl or Shift held, but nothing said so. An open hand while
// one of those keys is held over the view, a closed one while it moves; a mouse only, never touch.

/** Whether a press starts moving the view sideways rather than turning it, as OrbitControls decides. */
export function pansOnPress(e: {
    button: number;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
}): boolean {
    return e.button === 2 || (e.button === 0 && (e.ctrlKey || e.metaKey || e.shiftKey));
}

/** Whether a key that turns a left drag into a pan is held. */
export function panKeyHeld(e: { ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) {
    return e.ctrlKey || e.metaKey || e.shiftKey;
}

/** The canvas's cursor: '' leaves it to the page. */
export function panCursor(state: { panning: boolean; keyHeld: boolean; over: boolean }): string {
    if (state.panning) return 'grabbing';
    return state.over && state.keyHeld ? 'grab' : '';
}
