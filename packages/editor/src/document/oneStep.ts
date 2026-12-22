import type { Command, Editor } from '@areaform/core';

/** Runs `commands` as one undo step; nothing when there are none. */
export function execInOneStep(editor: Editor, commands: readonly Command[]) {
    if (commands.length === 0) return;
    const tx = editor.begin();
    for (const command of commands) tx.exec(command);
    tx.commit();
}
