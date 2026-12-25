# GridCraft source

The GridCraft web editor built by `mods/build.sh` is a modified build of the
open-source [GridCraft](https://github.com/storytold/gridcraft) spreadsheet
(`v0.20.0`, commit `fc9fd456b70041e7beced6d295085b83349c3ea3`). It is not an
official ArtCraft product.

GridCraft is dual-licensed under the MIT License or the Apache License, Version
2.0 (`MIT OR Apache-2.0`). The local patches in this folder are licensed under
`MIT OR Apache-2.0` as well, and `mods/build.sh` builds and distributes the
editor under the MIT License while retaining upstream `LICENSE-MIT`,
`LICENSE-APACHE`, `NOTICE`, `LICENSE-brand.txt`, `ATTRIBUTION.md`, and the
`craft-fonts` notices.

- Upstream app: https://github.com/storytold/gridcraft
- Pinned release: `v0.20.0`
- Pinned revision: `fc9fd456b70041e7beced6d295085b83349c3ea3`
- Base patches:
  - `001-total-row-refuse-occupied.patch`
  - `002-hidden-unsaved-workbook-notice.patch`

## What `001-total-row-refuse-occupied.patch` changes

- Refuses **Table Design > Total Row** when the row directly below the table
  contains data, a formula, a spill range, another table, or merged cells,
  instead of overwriting or hiding cells there. Adapted from upstream pull
  request [storytold/gridcraft#1118](https://github.com/storytold/gridcraft/pull/1118)
  (commit `1a6147e9020e499f31922f4e8175a02cb2e13302` by `MarekSpodBiedry`,
  fixing [storytold/gridcraft#1029](https://github.com/storytold/gridcraft/issues/1029)),
  with an additional check for merged cells below the table.
- Keeps existing cell formatting (such as fill color) on an empty row below the
  table when Total Row is turned on, instead of removing empty formatted cells
  in columns without a label or subtotal.
- When a table with a total row is resized, moves its total row with the table
  (updating column references if a header is renamed and keeping the total row
  visible under active filters) and refuses without changes if the destination
  row is occupied.
- Updates the About dialog description line so the modified build says it is
  based on the open-source GridCraft project rather than "Part of ArtCraft",
  while keeping the makers' names, licenses, and links.
- Includes unit and integration tests for refusal cases, table resize with a
  total row, merged cells, preserved fill formatting, and Undo behavior.

## What `002-hidden-unsaved-workbook-notice.patch` changes

- In single-window views such as the web build, opening or creating a workbook
  (Open, New, templates, or dropped files) keeps any previous unsaved workbook
  open in the session behind the newly shown workbook. This patch shows a
  persistent, dismissible message bar under the ribbon noting the hidden
  unsaved workbook (and any additional unsaved workbooks behind it) with a
  **Show** button that switches directly back to it.
- Keeps open-time file warnings (such as VBA macro notices) in their own bar so
  neither bar erases the other.
- Leaves untouched blank workbooks, clean workbooks, and native multi-window
  desktop builds unchanged.
- Dismissing the bar leaves the hidden workbook open in **View > Switch
  Windows** and still counted by unsaved-changes quit checks.
- Includes unit tests covering Open, New, templates, dropped files, multiple
  hidden unsaved workbooks (singular and plural sentences), untouched blank
  workbooks, coexistence with open-time warnings, dismissal, and quit checks.
