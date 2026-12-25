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
  - `003-web-save-clear-dirty-and-title.patch`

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
  in columns without a label or subtotal. Turning Total Row off and setting a
  column's total to `none` clear total-row cells just like upstream (recoverable
  in one Undo step).
- Refuses **Table Design > Resize Table** (`table.resize`) without mutating when
  a table has a Total Row and the resize would change its bottom row ("Turn off
  the total row first, then resize the table."). Same-row horizontal resizes
  leave existing non-header cells untouched inside and outside the table (header
  cells still follow upstream rules: duplicate names get suffixes like `Cost2`,
  and formulas or numbers in headers become plain text), start newly added
  columns with no total settings, and rewrite structured references in cell
  formulas across the workbook when a kept column is renamed (defined names are
  not rewritten, matching upstream).
- Updates the About dialog description line so the modified build says it is
  based on the open-source GridCraft project rather than "Part of ArtCraft",
  while keeping the makers' names, licenses, and links.
- Includes upstream's four refusal tests plus tests for merged cells, preserved
  fill formatting, table resize refusals and same-row renames, escaped column
  names, narrow/re-widen cycles, Undo/Redo, and XLSX save/reopen.

## What `002-hidden-unsaved-workbook-notice.patch` changes

- In single-window views such as the web build, opening or creating a workbook
  (Open, New, templates, or dropped files) keeps any previous unsaved workbook
  open in the session behind the newly shown workbook. This patch shows a
  persistent, dismissible message bar under the ribbon noting the hidden
  unsaved workbook (and any additional unsaved workbooks behind it) with a
  **Show** button that switches directly back to it.
- Keeps **Show** and **Dismiss** visible in narrow panes by shortening long
  workbook names with `…` while showing the full sentence on hover.
- Keeps open-time file warnings (such as VBA macro notices) in their own bar so
  neither bar erases the other.
- Leaves untouched blank workbooks, clean workbooks, and native multi-window
  desktop builds unchanged.
- Dismissing the bar leaves the hidden workbook open in **View > Switch
  Windows** and still counted by unsaved-changes quit checks.
- Includes unit tests covering Open, New, templates, dropped files, multiple
  hidden unsaved workbooks (singular and plural sentences), long filenames in
  narrow panes, untouched blank workbooks, coexistence with open-time warnings,
  dismissal, and quit checks.

## What `003-web-save-clear-dirty-and-title.patch` changes

- Updates the saved baseline (`doc.saved`) and displayed title in the web build
  only after a Save or Save As actually completes (reported by Desktop's
  `agentNative.download` completion event or by `showSaveFilePicker`). On
  completion, unconditionally records the exact `Arc<Workbook>` snapshot that
  was written to disk as `doc.saved` without modifying `doc.wb`, so `is_dirty()`
  is `false` only when the current screen matches what was written (including
  when the user edits or undoes before completion arrives).
- Keeps at most one web Save / Save As dialog open at a time so out-of-order
  completions cannot race; a second Save while one is open shows
  `"Finish the open save first."` until the active save completes or aborts.
- Uses the same full-fidelity format rule as native `file.save`
  (`FileKind::Xlsx | FileKind::Json`): exports and copies (`CSV`, `HTML`,
  `PDF`) never clear the dirty flag or change the title.
- Ignores cancelled or interrupted downloads (releasing the in-flight save lock
  without changing `doc.saved` or `doc.title`) and rejects any saved name
  containing path separators or control characters. When an older host reports
  completion without a file name, records the saved baseline while keeping the
  existing title.
- Keeps the grid widget's focus ID stable per viewport when top notice bars
  appear or disappear so the next keyboard shortcut after `Cmd+N` / `Cmd+O` is
  never dropped.
- Leaves host mode (`?host=parent` / `data-host="page"`) unchanged.
- Includes unit tests covering completed saves with and without a chosen file
  name, Save -> Edit -> Save -> Undo-before-complete -> Redo/branching Undo,
  single-open-save refusal and recovery after cancel, exports, rejected
  path-like names, saves completing after switching workbooks, `DownloadBridge`
  URL/state matching, 60 generated 10-step edit/save/complete/cancel/undo/redo/
  switch/export sequences verifying `is_dirty() == (screen != disk)`, and real
  `Cmd+N`, `Cmd+O`, and File-tab keytip (`F10, F, N`) keyboard events.
