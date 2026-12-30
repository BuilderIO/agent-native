# Export sets

Add 1x, 2x and 3x PNG exports together, or choose SVG or WebP.

## Using export sets

Select a layer or frame and click + beside Export to add the first setting. Open Presets to add the missing PNG scales together or toggle a single format and scale. A check marks each active preset. Choose it again to remove it, or use Undo to reverse the whole change.

The summary follows edits to the export rows. Use the existing fields to change sizes, suffixes and advanced options. Removing the last setting hides Presets.

## Source and adaptation

Apply `changes.patch` to the pinned FigCraft source. The Export section in `crates/ui-egui/src/panels/export_panel.rs` calls `export_presets.rs` beside it. Keep the existing header, mixed selection handling, setting rows and live preview intact.

## Verify and undo

Start with 1x PNG, add the three PNG scales and check that 1x appears only once. Add SVG, remove the PNG set and verify that SVG remains. Undo once to restore all three PNG rows.
