# Find blanks

Choose **Edit > Pages > Find blank pages** or use the menu in the Pages panel. PDFCraft checks every page locally, including scans with speckles or faint folds. The selection is a best guess. Check light writing and small marks before deleting.

Ctrl-click (Command-click on Mac) thumbnails to keep individual pages. Choose **Delete pages** and confirm once. Undo restores the whole group. A document must keep at least one page.

## Source and verification

Apply the patch to the PDFCraft revision in `mod.json`. Open a duplex scan with printed fronts, a speckled back and a clean back. Check the selection, cancel deletion, then delete and undo. Repeat with a fully printed document and check that the selection stays unchanged. Disabling the mod removes the command without editing the document.
