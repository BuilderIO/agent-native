# PdfCraft

This unofficial web build uses [PdfCraft](https://github.com/storytold/pdfcraft/tree/v0.23.2) from `v0.23.2`, revision `1955e5635f37405e001a086eb00f06762d3296a7`. PdfCraft and these changes are distributed under the [MIT License](https://github.com/storytold/pdfcraft/blob/v0.23.2/LICENSE-MIT). The upstream project does not maintain this edition.

## Base patch: `001-web-save-and-export.patch`

Fixes saves and exports of the web build that lost files without a message.

- **Several files arrive as one ZIP** (`crates/export/src/bundle.rs`, `crates/ui-egui/src/workflows/{downloads,files,create_multiple_ui}.rs`): Chromium drops downloads past about ten a second from one page and reports nothing. Export to Image, Export All Images, Split, Extract as separate files and Create separate PDFs started one download per file. They now hand over one file as it is and more as one archive, written piece by piece into blobs so the pages are not all in memory.
- **Image export shows progress and can stop** (`crates/ui-egui/src/workflows/export_ui.rs`): pages are drawn one at a time between frames. The notice counts them and has Cancel. A page that can't be drawn is left out and named at the end.
- **Save selected pages** (`crates/ui-egui/src/canvas/organize.rs`, `crates/ui-egui/src/workflows/files.rs`): Organize pages only had Save pages, which saves the whole document and is off until it is edited, so selecting pages and clicking it did nothing. With pages selected there is now a button that saves them as a new PDF, with a notice while it works and a message when it is done or fails.
- **Exports that ask for a name first** (`crates/ui-egui/src/app/picks.rs`): a browser has no Save picker for these, so Export to Word, PowerPoint, HTML and RTF ended with an error. They now download under the suggested name.
- **Tests** are in the same files and in `crates/ui-egui/src/editing/tests.rs`.
