# PdfCraft

This unofficial web build uses [PdfCraft](https://github.com/storytold/pdfcraft/tree/v0.23.2) from `v0.23.2`, revision `1955e5635f37405e001a086eb00f06762d3296a7`. PdfCraft and these changes are distributed under the [MIT License](https://github.com/storytold/pdfcraft/blob/v0.23.2/LICENSE-MIT). The upstream project does not maintain this edition.

## Base patch: `001-web-save-and-export.patch`

Fixes saves and exports of the web build that lost files without a message.

- **Several files arrive as one ZIP** (`crates/export/src/bundle.rs`, `crates/ui-egui/src/workflows/{downloads,files,create_multiple_ui}.rs`): Chromium drops downloads past about ten a second from one page and reports nothing. Export to Image, Export All Images, Split, Extract as separate files and Create separate PDFs started one download per file. They now hand over one file as it is and more as one archive, written piece by piece into blobs so the pages are not all in memory. If a piece can't be added, the download stops with an error and no archive is delivered. When memory really runs out, the browser can end the app before any error appears.
- **Image export shows progress and can stop** (`crates/ui-egui/src/workflows/export_ui.rs`): pages are drawn one at a time between frames. The notice counts them and has Cancel, and closing the document stops its export. A page that can't be drawn is left out and named at the end.
- **Save selected pages** (`crates/ui-egui/src/canvas/organize.rs`, `crates/ui-egui/src/workflows/files.rs`): Organize pages only had Save pages, which saves the whole document and is off until it is edited, so selecting pages and clicking it did nothing. With pages selected there is now a button that saves them as a new PDF, with a notice while it works. If the document changes before the work starts, nothing is saved and a message says so. A second click in that time is answered with a message too.
- **Extracted pages stay until they are saved** (`crates/ui-egui/src/workflows/files.rs`): with Delete pages after extracting, the pages left the document as soon as the download started, or as soon as the extracted PDF opened in an unsaved tab. The browser doesn't tell the app whether anything was saved, so there the pages now stay and a message says why. Nothing is deleted anywhere when the extracted PDF doesn't open.
- **A started download is not a save** (`crates/ui-egui/src/editing/save.rs`, `apps/pdfcraft-web/src/desktop_save.rs`): Save marked the document saved and let Close go on as soon as the download started, so cancelling the Save window lost the changes. In Desktop, Save now waits for the `agentNative.download` answer about its own file, as WordCraft's patch does: a completed save closes the document, a cancelled or failed one keeps it open and unsaved. In a browser without a Save picker no answer comes, so the document stays unsaved and a message says so. Don't save closes it. The web build keeps no recovery copy, so nothing could bring the changes back. Changes made while the Save window is open are kept too, and so is an Undo. When Desktop doesn't say which name was chosen, the document keeps its own name.
- **Exports that ask for a name first** (`crates/ui-egui/src/app/picks.rs`): a browser has no Save picker for these, so Export to Word, PowerPoint, HTML and RTF ended with an error. They now download under the suggested name.
- **Messages and names**: these downloads say that they started, not that they were saved. Page numbers in file names are padded (`page_001`), so the files sort in page order. New messages are in English, as PdfCraft's own rules ask of a change like this; its translations live in `craft-i18n`.
- **Tests** are in the same files and in `crates/ui-egui/src/editing/tests.rs`.

## Redactions and scanned pages in the web build

`002-redaction-guard.patch` puts **Apply** before the mark count. A mark is only an annotation. Saving with marks asks whether to apply them and save a redacted copy. Cancel keeps the marks. If the document changes while the question is open, check it and try again. For Print or export, review the result and repeat the command after applying the marks.

**Check the entire document before sharing.** A mark that touches a picture can remove the whole picture. Applying marks is different from sanitizing hidden information. It cannot recall previously saved copies.

While marks are pending, the page API can continue marking and offer Apply. It cannot read the document, answer the confirmation, clear marks, copy, print or export. For example, `pdfcraft.execute("redact.search", {pattern: "phone"})` uses the built-in phone pattern locally without returning any matches. Review the marks yourself because pattern matching can miss numbers. The Agent mentions mod also keeps tagged comments in that document local while marks are pending. Previously installed versions of the mod need to be updated.

Entering Edit on a scanned page no longer adds invisible text to the PDF. To make a scan searchable, choose **Scan & OCR** and **Recognize Text**.

### Regression checks

- Mark one word between two other lines. At a pane width of 555 pixels, check that Apply is visible. Try Save, Save As and Print, then cancel each time. No download or print job should start.
- With the mark still present, try a command to copy or export through the page API. It should refuse. It must also refuse an automated answer to the confirmation.
- Choose Apply and save. In a separate PDF reader, extract the text and annotations from the saved file. Check that the word and mark are gone and that both neighboring lines remain. Repeat with the panel's Apply button followed by Save.
- Open a two-page PDF with an image on the first page and text on the second. Enter Edit and change a word on page two. Save and reopen. The first page should still have no text layer, and the second should show the edit.
