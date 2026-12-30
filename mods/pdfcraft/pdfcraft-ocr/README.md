# Compare scanned text

Check what changed and replace only the words you choose.

## Behavior and checks

In OCR Verify, let me compare a scan’s embedded text with fresh local OCR. Highlight each mismatch without covering the scan. Show one selectable before/after row per change with a zoomed change inspector and native checkbox to keep or replace each region. Apply the selected replacements in one undoable edit with a single apply count. On a synthetic scan, keep one region, replace another, then save and reopen. Check that the image stays intact and search finds each word only once.

## Source and adaptation

- `crates/edit/src/lib.rs`
- `crates/edit/src/text.rs`
- `crates/edit/src/text/rewrite.rs`
- `crates/engine/src/edit.rs`
- `crates/engine/src/edit/labels.rs`
- `crates/engine/src/edit/run.rs`
- `crates/engine/src/history.rs`
- `crates/engine/src/ocr.rs`
- `crates/ocr/src/ocrs.rs`
- `crates/ui-egui/src/workflows/ocr_ui.rs`
- `crates/ui-egui/src/workflows/ocr_verify.rs`
- `crates/ui-egui/src/workflows/ocr_verify/panes.rs`
- `crates/ui-egui/src/workflows/ocr_verify/screen.rs`
- `crates/ui-egui/src/workflows/ocr_verify/source.rs`

Start with the pinned pdfcraft source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter. Check “Check what changed and replace only the words you choose.” in the running app, reopen the document or workspace and verify neighboring controls still work. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
