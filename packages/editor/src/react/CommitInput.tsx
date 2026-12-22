import { useEffect, useRef, useState } from 'react';

/**
 * A text field that commits on blur or Enter, so typing a label is one undo step, not one per
 * keystroke. Escape reverts. Numbers are text with `inputMode="decimal"` rather than
 * `type="number"`, which the browser would show in its own language, not the interface's.
 */
export function CommitInput(props: {
    value: string;
    onCommit: (value: string) => void;
    /** A number: a keyboard with digits and the decimal separator on touch screens. */
    inputMode?: 'decimal';
    /** The id of a `<datalist>` of suggestions. */
    list?: string;
    placeholder?: string;
    'aria-label'?: string;
    readOnly?: boolean;
    /** Focused with its text selected as it appears, to type over it or keep it with Enter. */
    autoSelect?: boolean;
    /**
     * Shows `value` again once committed, so a value the host refused (an empty name) goes back
     * to what it was. Off by default: a field such as a pasted link keeps what was typed.
     */
    resetOnCommit?: boolean;
    /**
     * A number's ↑ and ↓: the text one step up (1) or down (-1), or undefined to leave it. Only
     * the draft changes, so many steps commit as one undo step, on blur or Enter.
     */
    step?: (text: string, direction: 1 | -1) => string | undefined;
}) {
    const { value, onCommit, autoSelect, resetOnCommit, step, ...rest } = props;
    const [draft, setDraft] = useState(value);
    useEffect(() => setDraft(value), [value]);
    const field = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (!autoSelect) return;
        field.current?.focus();
        field.current?.select();
    }, [autoSelect]);
    const commit = () => {
        if (draft === value) return;
        onCommit(draft);
        // Taken, the new value comes back through `value`; refused, the field shows the old one.
        if (resetOnCommit) setDraft(value);
    };
    return (
        <input
            ref={field}
            className="af-input"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
                if (e.key === 'Enter') commit();
                if (e.key === 'Escape') setDraft(value);
                if (step && !rest.readOnly && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
                    // Else the caret jumps to the start or the end of the text.
                    e.preventDefault();
                    const next = step(draft, e.key === 'ArrowUp' ? 1 : -1);
                    if (next !== undefined) setDraft(next);
                }
            }}
            {...rest}
        />
    );
}
