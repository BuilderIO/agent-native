# Pinned Swatches

Right-click a swatch to pin or unpin it. Pinned colors come first in every file.

## Behavior and checks

Pinned colors lead the grid, followed by the current color, page colors and recent colors. Click to apply, Shift+click a pin to move it first, or right-click for Pin swatch or Unpin swatch. Swatches deduplicate by 8-bit RGBA, cap at 24 entries, and persist in `localStorage` under `figcraft.pinnedSwatches` across reloads and files.

## Source and adaptation

- `apps/figcraft-web/src/web.rs`
- `crates/ui-egui/src/services.rs`
- `crates/ui-egui/src/widgets.rs`
- `crates/ui-egui/src/widgets/colorpicker.rs`
- `crates/ui-egui/src/widgets/pinned_swatches.rs`

Start with the pinned figcraft source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing other installed mods and local edits. Keep unrelated changes intact.

## Verify and undo

Build with the host adapter, open the Fill color picker, pin and unpin colors, reload the page to verify local storage persistence, and apply pinned swatches to another layer. Use Undo to restore the previous edition cleanly.
