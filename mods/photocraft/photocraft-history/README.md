# History wipe

Pin a state in History, then drag the divider to compare it with your current image.

## Behavior and checks

Let me pin a History state or snapshot and drag a divider over the canvas to compare it with the live image. Align both sides through zoom and pan, including at 200%. Escape should exit comparison without changing history, layers, pixels or selection. Verify that Undo still reverses the last real edit.

## Source and adaptation

- `crates/ui-egui/src/canvas.rs`
- `crates/ui-egui/src/canvas/document_display.rs`
- `crates/ui-egui/src/canvas/history_wipe.rs`
- `crates/ui-egui/src/input/shortcuts.rs`
- `crates/ui-egui/src/panels/history.rs`
- `crates/ui-egui/src/state.rs`

Start with the pinned photocraft source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter. Check “Slide across your canvas to compare edits.” in the running app, reopen the document or workspace and verify neighboring controls still work. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
