# Review progress

Mark a file as reviewed to jump to the next unreviewed file. New edits clear its mark.

## Behavior and checks

In the review panel, let me mark each file the agent changed as reviewed. Show progress after the first mark, counting only files in the current list. Marking a file moves to the next unreviewed file. Keep my marks for each session across restarts, and clear a file's mark when the agent changes it again. Leave the diff, comments and file tree as they are.

## Source and adaptation

- `packages/gui-plugins/src/review/i18n/en.ts`
- `packages/gui-plugins/src/review/index.ts`
- `packages/gui-plugins/src/review/model.ts`
- `packages/gui-plugins/src/review/panel.tsx`
- `packages/gui-plugins/src/review/parts.tsx`
- `packages/gui-plugins/src/review/renderer.tsx`
- `packages/gui-plugins/src/review/reviewed.css`
- `packages/gui-plugins/src/review/reviewed.test.ts`
- `packages/gui-plugins/src/review/reviewed.ts`

Start with the pinned opencode source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter. Check “Mark a file reviewed and jump to the next diff.” in the running app, reopen the document or workspace and verify neighboring controls still work. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
