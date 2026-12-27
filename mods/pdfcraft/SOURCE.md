# PdfCraft

This unofficial web build uses [PdfCraft](https://github.com/storytold/pdfcraft/tree/v0.23.2) from `v0.23.2`, revision `1955e5635f37405e001a086eb00f06762d3296a7`. PdfCraft and these changes are distributed under the [MIT License](https://github.com/storytold/pdfcraft/blob/v0.23.2/LICENSE-MIT). The upstream project does not maintain this edition.

## Base patch: `001-web-save-and-export.patch`

Fixes saves and exports of the web build that lost files without a message.

- **Several files arrive as one ZIP** (`crates/export/src/bundle.rs`, `crates/ui-egui/src/workflows/{downloads,files,create_multiple_ui}.rs`): Chromium drops downloads past about ten a second from one page and reports nothing. Export to Image, Export All Images, Split, Extract as separate files and Create separate PDFs started one download per file. They now hand over one file as it is and more as one archive, written piece by piece into blobs so the pages are not all in memory. If a piece of the archive is lost, the whole download stops with an error. A damaged archive is never delivered.
- **Image export shows progress and can stop** (`crates/ui-egui/src/workflows/export_ui.rs`): pages are drawn one at a time between frames. The notice counts them and has Cancel, and closing the document stops its export. A page that can't be drawn is left out and named at the end.
- **Save selected pages** (`crates/ui-egui/src/canvas/organize.rs`, `crates/ui-egui/src/workflows/files.rs`): Organize pages only had Save pages, which saves the whole document and is off until it is edited, so selecting pages and clicking it did nothing. With pages selected there is now a button that saves them as a new PDF, with a notice while it works. If the document changes before the work starts, nothing is saved and a message says so. A second click in that time is answered with a message too.
- **Extracted pages stay until they are saved** (`crates/ui-egui/src/workflows/files.rs`): Extract as separate files with Delete pages after extracting deleted the pages as soon as the download started. The browser doesn't tell the app whether the download was saved or cancelled, so the pages now stay and a message says why.
- **Exports that ask for a name first** (`crates/ui-egui/src/app/picks.rs`): a browser has no Save picker for these, so Export to Word, PowerPoint, HTML and RTF ended with an error. They now download under the suggested name.
- **Messages and names**: these downloads say that they started, not that they were saved. Page numbers in file names are padded (`page_001`), so the files sort in page order. New messages are in English, as PdfCraft's own rules ask of a change like this; its translations live in `craft-i18n`.
- **Tests** are in the same files and in `crates/ui-egui/src/editing/tests.rs`.
