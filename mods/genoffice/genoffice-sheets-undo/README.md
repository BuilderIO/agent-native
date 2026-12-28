# Keep rows on Undo

In GenOffice Sheets 0.15.893, pressing Undo after pasting over part of a large
workbook can save blank cells and lost formulas in rows that were not loaded. This
mod restores them.

After you save (AutoSave included), a paste, delete or edit that touched rows that
were not loaded, or formula cells, can no longer be undone, and neither can
anything older. The data stays as saved. Edits that also insert, remove or move
rows or columns behave as before.

Checked on Linux and macOS (arm64) with a made-up 120,000-row workbook. Windows
was not checked.
