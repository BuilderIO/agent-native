# GridCraft source

The GridCraft web editor built by `mods/build.sh` is a modified build of the
open-source [GridCraft](https://github.com/storytold/gridcraft) spreadsheet
(`v0.20.0`, commit `fc9fd456b70041e7beced6d295085b83349c3ea3`). It is not an
official ArtCraft product.

GridCraft is dual-licensed under the MIT License or the Apache License, Version
2.0 (`MIT OR Apache-2.0`). The local patch in this folder is licensed under
`MIT OR Apache-2.0` as well, and `mods/build.sh` builds and distributes the
editor under the MIT License while retaining upstream `LICENSE-MIT`,
`LICENSE-APACHE`, `NOTICE`, `LICENSE-brand.txt`, `ATTRIBUTION.md`, and the
`craft-fonts` notices.

- Upstream app: https://github.com/storytold/gridcraft
- Pinned release: `v0.20.0`
- Pinned revision: `fc9fd456b70041e7beced6d295085b83349c3ea3`
- Base patch: `001-total-row-refuse-occupied.patch`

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
- When turning Total Row off, removes cells that match the labels or `SUBTOTAL`
  formulas the table itself writes, leaving other user-typed values or formulas
  in place below the smaller table (a user-typed cell whose text or formula
  matches the table's own generated total is removed too, and Undo restores it
  in one step). Changing one column's total function only touches that column's
  cell. Resizing a table with a Total Row moves its own total cells to the new
  bottom row when the total row is untouched and the destination row is visible
  and empty, rewrites structured references across the workbook when a resize
  renames a kept column without copying totals onto newly added columns, and
  refuses without mutating if the destination row is hidden, occupied, or
  merged, or if the total row has custom typed/edited content.
- Updates the About dialog description line so the modified build says it is
  based on the open-source GridCraft project rather than "Part of ArtCraft",
  while keeping the makers' names, licenses, and links.
- Includes upstream's four refusal tests plus tests for merged cells, preserved
  fill formatting, turning Total Row off / changing a single column's total
  while keeping user-typed content, and Undo behavior.
