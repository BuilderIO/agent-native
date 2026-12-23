# Find duplicate pages

Choose **Edit → Pages → Find duplicate pages** or right-click a page thumbnail. PDFCraft compares pages locally and selects later copies. The Pages panel lists up to three examples with their original page numbers. Cancel stops the scan without applying a partial selection.

Review the selection before deleting. **Done** closes the review and leaves the copies selected. Command-click (Ctrl-click on Windows) to keep intentional repeats. **Delete pages** asks for confirmation, and Undo restores the group. Disabling the mod removes the command without editing any file.

The check compares equal-size pages rendered at 1,024 pixels on the long side. Hidden text and fine details can differ even when pages look alike. Separate scans usually differ. Pages with links, comments, form widgets or rendering problems are skipped.

## Verification

Apply changes.patch at the revision in mod.json. Run `cargo test -p pdfcraft-ui-egui --lib duplicates::tests`. Try a merged packet with a repeated invoice, another invoice differing by one digit and a copy with a comment. Verify the plain repeat is selected, the other two are spared and cancel leaves the selection intact.
