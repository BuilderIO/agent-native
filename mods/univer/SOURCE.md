# Univer Sheets source

Univer Sheets in the Store is an unofficial local build of the open-source
[Univer](https://github.com/dream-num/univer) spreadsheet. It is not made, endorsed
or supported by DreamNum or the Univer maintainers. "Univer" is the name of that
project and is used here only to identify the software.

Univer is licensed under the Apache License 2.0 (the `LICENSE` file in this folder).
The base patch and reviewed mods in this folder are licensed under the Apache License
2.0 as well. They change files under `examples/` only.

- Upstream app: https://github.com/dream-num/univer
- Pinned release: `v1.6.3`
- Pinned revision: `fbd23961232b6704a14c4ff91ab567f20d89023e`
- Base patch: `001-local.patch`
- Reviewed mods (under `reviewed/`):
  - `Ask about selection` (`fbd23961232b6704a14c4ff91ab567f20d89023e.patch`): adds an
    Ask button that shows the exact selected cells before anything is sent, then asks
    one of your local agents about only those cells.
  - `Formula Helper` (`bcce61c65082b90a82d7eea6c2844767278bd030ef92e71f87acb27e55992086.patch`):
    adds a searchable list of everyday formulas that fills in your selected cells and
    adds the formula below them on request. It only checks whether the one cell it
    would write to is empty and never overwrites anything.
- [Agent mentions](univer-agent-mentions/README.md) brings local agents into cell comment threads.
- [Audit formulas](univer-formula-auditor/README.md)
  ships as a source package. It uses Univer’s local calculation engine and temporary
  selection highlights to trace a formula without editing the workbook.
- [Unpivot columns](univer-unpivot-columns/README.md) ships as a source package. It adds
  `Unpivot columns` to the range and column-header context menus, keeping identifier
  columns attached while melting selected header and value columns onto a new sheet in a
  single undoable step without modifying the source sheet.
- [Match names](univer-match-names/README.md) ships as a source package. It adds
  `Match names` to the range context menu with Univer’s native cross-sheet range picker,
  normalizes punctuation and corporate suffixes to pair fuzzy name matches onto a new
  `Matched Names` sheet, flags ties for review, and undoes in one step.
- [Compare sheets](univer-compare-sheets/README.md) ships as a source package. It compares
  two sheets by a chosen column or row number and lists changes on a new sheet.
- [Quick pivot](univer-quick-pivot/README.md) summarizes a selected table on a new sheet by region and month.
- [Keep latest](univer-keep-latest/README.md) keeps the newest record per exact ID and copies ambiguous and older rows onto separate sheets.
- [Highlight duplicates](univer-highlight-duplicates/README.md) finds repeated values or rows and copies cleaned data to a new sheet.
- [Split rows](univer-split-rows/README.md) ships as a source package. It expands lists
  separated by commas, semicolons or line breaks and copies sibling values to each new row.

Agent-Native does not redistribute a prebuilt Univer. Get fetches the pinned upstream
revision, applies `001-local.patch`, builds the sheet on your computer and keeps the
editable source on disk so you can add, remove or roll back mods without losing your
sheet.

Univer's separate paid products and servers (spreadsheet import and export, live
collaboration, charts and other Pro features) are not included and are never contacted.

## What `001-local.patch` changes

- Starts the Sheets workbench alone, without the Docs workbench, its header or its
  development settings, in your language and light or dark appearance.
- Saves the sheet in this window's local storage a moment after each finished edit and
  at once when the window hides, restores it on the next open, and shows "Saved on this
  Mac". A failed save keeps the edits marked unsaved and is tried again. If the saved copy
  cannot be read or is damaged, nothing is opened or overwritten and a recovery message
  says which.
- Leaves a small bar below the sheet, clear of the tabs and zoom, where mods can add controls, and loads any file placed in
  `examples/src/mods/` when the sheet is ready.
