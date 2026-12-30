# Paste table

Turn copied spreadsheet cells into an editable whiteboard table in one paste.

Copy a range from a spreadsheet, paste on the canvas and choose **Table**. Double-click a cell to select it, then press Enter to change its text. Move the grid as a group or ungroup it to rearrange cells. Undo removes the entire paste.

The first row gets a light fill. The chooser accepts tab-separated ranges and multiline CSV with equal column counts, up to 1,000 cells, 2,000 characters per cell and 100,000 characters in total. Use Paste as plaintext to skip the chooser.

## Check the integration

Apply `changes.patch` to the pinned Excalidraw revision. Run the table, clipboard and chart tests. Check a text-only roster and a numeric range. The numeric range should still offer charts. Removing the mod leaves existing rectangles and labels editable.
