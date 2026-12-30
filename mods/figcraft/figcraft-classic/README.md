# Classic UI

Find Classic UI under View → Panels. Tools dock across the top, with Layers on the left and Design on the right.

## Behavior and checks

Dock the tools in a full-width top bar, with layers docked on the left and properties on the right, like classic Figma. Reuse the existing tool actions and flyouts and keep every control reachable. Preserve keyboard shortcuts and allow narrow windows without clipping. Check the dark top bar, the main menu at its left, the active tool's blue tile as tall and wide as the bar with its caret inside, the outlined Move pointer in the bar and its menu, the people menu beside Share, Present and zoom at the right, and the Layers and Assets tabs atop the left panel with no icon rail beside it. Verify that drawing a shape and undoing it still works.

## Source and adaptation

- `apps/figcraft-web/src/kept.rs`
- `apps/figcraft-web/src/web.rs`
- `crates/engine/src/catalog.rs`
- `crates/engine/src/cmd/view.rs`
- `crates/engine/src/prefs.rs`
- `crates/ui-egui/src/app.rs`
- `crates/ui-egui/src/app/control.rs`
- `crates/ui-egui/src/classic_ui_tests.rs`
- `crates/ui-egui/src/icons.rs`
- `crates/ui-egui/src/icons/draw.rs`
- `crates/ui-egui/src/lib.rs`
- `crates/ui-egui/src/live.rs`
- `crates/ui-egui/src/menus/palette.rs`
- `crates/ui-egui/src/panels/layers.rs`
- `crates/ui-egui/src/panels/right.rs`
- `crates/ui-egui/src/tabs.rs`
- `crates/ui-egui/src/theme.rs`
- `crates/ui-egui/src/toolbar.rs`
- `crates/ui-egui/src/widgets/board_picker.rs`

Start with the pinned figcraft source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter. Check “Dock the tools in a top bar, like classic Figma.” in the running app, reopen the document or workspace and verify neighboring controls still work. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
