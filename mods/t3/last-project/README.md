# New Chat in Last Project

Press ⌘N to start a chat in your current or last project. If no project is available, choose one.

## Behavior and checks

Press ⌘N to start a chat in your current or last project. If no project is available, choose one.

## Source and adaptation

- `apps/web/src/shortcuts/chatRouteCommands.ts`

Start with the pinned t3 source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter. Check “Press ⌘N to start a chat in your current or last project. If no project is available, choose one.” in the running app, reopen the document or workspace and verify neighboring controls still work. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
