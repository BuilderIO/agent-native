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
  - `004-warn-before-saving-without-macros.patch`
  - `005-report-unsaved-macro-drafts.patch`
  - `006-paste-every-row.patch`
  - `007-web-paste-guidance.patch`
  - `008-paste-widen-columns.patch`
  - `009-status-bar-large-dates.patch`
  - `010-leave-warning.patch`
  - `011-keep-unsaved.patch`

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
- Tracks the single open web save by request ID, document UID, written
  snapshot, and monotonic start time (`OpenWebSave`). A second Save while one
  is open shows `"Finish the open save first."` until the open save finishes,
  aborts, or expires after 15 minutes (`"The save didn't finish in time, so the
workbook is still unsaved."`). Outcomes only apply when their request ID
  matches the open save; late or old-ID answers are ignored. If the
  `agentNative.download` listener cannot be installed, no lock is taken and
  saving falls back to an ordinary browser download.
- Prevents `file.close`, `window.close`, and app Quit (`close_decision` /
  `request_quit`) from treating a workbook with an open web save as clean
  (including Save -> Edit -> Save -> Undo before completion): waits with
  `"Waiting for the save to finish…"` and re-checks all workbooks once the save
  settles before closing or asking. Choosing **Don't Save** drops the open save
  record immediately.
- When a hidden workbook's save completes while other hidden workbooks are
  still unsaved, rebuilds the hidden-unsaved bar for the next unsaved workbook
  instead of clearing it.
- Uses the same full-fidelity format rule as native `file.save`
  (`FileKind::Xlsx | FileKind::Json`): exports and copies (`CSV`, `HTML`,
  `PDF`) never clear the dirty flag or change the title.
- Ignores cancelled or interrupted downloads and rejects any saved name
  containing path separators or control characters. When an older host reports
  completion without a file name, records the saved baseline while keeping the
  existing title.
- Keeps the grid widget's focus ID stable per viewport when top notice bars
  appear or disappear so the next keyboard shortcut after `Cmd+N` / `Cmd+O` is
  never dropped.
- Leaves host mode (`?host=parent` / `data-host="page"`) unchanged.
- Includes unit tests covering completed saves with and without a chosen file
  name, Save -> Edit -> Save -> Undo-before-complete -> Redo/branching Undo,
  15-minute timeout + late/old-ID rejection, missing-listener plain download,
  Close/Quit waiting and re-checking during an open save + Don't Save dropping
  the open record, moving the hidden-unsaved bar to the next unsaved workbook,
  single-open-save refusal and cancel recovery, exports, rejected path-like
  names, `DownloadBridge` URL/state matching, 80 generated 12-step sequences
  (with time passage, timeout, late answers, and Close/Quit) verifying
  `is_dirty() == (screen != disk)`, and real `Cmd+N`, `Cmd+O`, and File-tab
  keytip (`F10, F, N`) keyboard events.

## What `004-warn-before-saving-without-macros.patch` changes

- Before web Save or Save As creates an `.xlsx` copy, asks whether to continue
  if the workbook contains a VBA project. The `.xlsm` extension alone does
  not trigger the warning.
- Cancel leaves edits unsaved and opens no file picker. Continue uses the
  existing save flow for this copy only. The original workbook stays intact.

## What `005-report-unsaved-macro-drafts.patch` changes

- `window.list` reports an unsaved macro draft as an edit in every window of
  the workbook that owns it, including hidden windows. Desktop can then ask
  before quitting even when another workbook is in front.
- Discarding the draft clears its warning. Applying it leaves the workbook
  marked as edited until the workbook is saved.

## What `006-paste-every-row.patch` changes

- Cmd/Ctrl+V pastes the whole clipboard text. The shared UI runtime cuts every
  paste event to 1,048,576 characters before the grid reads it, so larger
  pastes lost their last rows with no message, and the last row that did arrive
  could be cut mid-cell. The app now keeps the whole text from the frame's raw
  input. Copying a large range in GridCraft and pressing Cmd/Ctrl+V keeps its
  formulas and formatting again.
- Extra windows in the native app do not pass that input step. There, GridCraft
  refuses a paste that long, changes nothing and points to Paste on the Home
  tab, which reads the whole clipboard.
- Refuses pasted text that would run past the last row or column, with the
  message used for copied cells, instead of dropping what does not fit.
- One Undo takes the whole paste back. Text fields and the cell editor keep the
  runtime's limit.

## What `008-paste-widen-columns.patch` changes

- Paste widens a column nobody sized by hand so pasted dates, times and other
  formatted numbers are readable instead of `####`. This covers copied cells,
  formula results and clipboard text, by the rules the number format commands
  already use. A width set by hand and a protected sheet that does not allow
  formatting columns keep their widths. One Undo takes back the paste and the
  widths.

## What `009-status-bar-large-dates.patch` changes

- The status bar shows a sum, minimum or other statistic as a plain number when
  it is outside the dates a spreadsheet can show, instead of `########`. How the
  statistics are calculated, and results that are still dates, stay the same.

## What `010-leave-warning.patch` changes

- Closing or reloading the tab with unsaved changes asks first, with the
  browser's own prompt. A cell being typed in and a macro draft count too.
- In a browser without a save window (Safari and Firefox), a started Save
  download now counts as saved, so the question stops after saving. Desktop
  still waits for the file.
- Desktop, and a page that hosts the editor, keep their own question, as before.

## What `011-keep-unsaved.patch` changes

- Unsaved changes are kept in the browser's own storage while you work, a second
  after you pause and at least every five seconds (a big file less often), and
  come back after a reload, crash, force-quit or power cut. Undo history
  doesn't.
- Saving or closing a workbook drops its copy. Two open windows keep separate
  copies and never bring back each other's work.
- It comes back as an unsaved workbook of its own, with "(Recovered)" in its name,
  so saving it doesn't replace the file it came from.
- A big workbook is copied a few milliseconds at a time, so typing and scrolling
  stay smooth.
- The leave-page question now appears only while a change isn't stored yet. When a
  copy can't be stored (storage is blocked or full, or the copy is over 256 MB), a
  message says so and the question stays.
- The page that hosts the editor can say that the person chose to leave without
  saving (the `agentNative.discard` event). That drops the copies.
- Work that was brought back three times without the page staying open for ten
  seconds is left out of the next start, so one bad file can't stop the
  editor from starting. The start after that offers it again.
- Copies also hold the parts of an Excel file that GridCraft only carries through.
- A cell still being typed in isn't kept; the leave-page question covers it.
- A workbook opened with a password is never copied, since the copy would be
  readable without it. The editor says so once.
- Includes tests of when copies are written and of what a copy holds.

## What `012-keep-every-key.patch` changes

- Every character typed into a cell arrives, also when the page is busy for a
  moment. Two keys handled in one screen update used to lose the second one, so
  typing 1.1 could leave 11 in the cell.
- Enter, Tab, Esc and the arrow keys keep their place among fast typing, so the
  next value goes into the next cell.
- Text typed just before a keyboard shortcut is no longer taken for part of it.
- Includes tests that send several keys in one update.
