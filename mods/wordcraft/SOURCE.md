# WordCraft source

The WordCraft web editor built by `mods/build.sh` is a modified build of the
open-source [WordCraft](https://github.com/storytold/wordcraft) word processor
(`v0.21.0`, commit `261c6192c03d90fe6de6ca2ccd4beae37f865159`, with
`storytold/craft-libs` at `21804e1e7e523b7d17d6ad6b80d401eee3e14320`). It is
not an official ArtCraft product.

WordCraft, `craft-libs`, and `craft-i18n` are dual-licensed under the MIT
License or the Apache License, Version 2.0 (`MIT OR Apache-2.0`). The local
patches in this folder are licensed under `MIT OR Apache-2.0` as well, and
`mods/build.sh` builds and distributes the editor under the MIT License while
retaining upstream `LICENSE-MIT`, `LICENSE-APACHE`, `NOTICE`,
`LICENSE-brand.txt`, `ATTRIBUTION.md`, the `craft-fonts` notices, and the
`craft-i18n` notices.

- Upstream app: https://github.com/storytold/wordcraft
- Pinned release: `v0.21.0`
- Pinned revision: `261c6192c03d90fe6de6ca2ccd4beae37f865159`
- Pinned `craft-fonts` revision: `b076417b5880bd4154bd22f00695b1d28c6bea83`
- Pinned `craft-i18n` revision: `02f5956811881daad9ea25c87501671b1e140a97`
- Base patches: `001-web-save-and-export.patch`, `002-hidden-unsaved-document-bar.patch`, `003-desktop-save-receipt.patch`, `004-web-paste.patch`, `005-web-table-clipboard.patch`

## What `001-web-save-and-export.patch` changes

1. Routes web **File > Save As**, **Save as Word Template** (`.dotx` copy), **Export** (all 13 formats), and **Print > Save these pages as PDF** (reading active `print.settings`) through `browser_saves()` / `Files::save` instead of `ask_file(PickRequest::save(...))`.
2. Allows one browser save at a time across all documents. WordCraft checks for an open save before posting comment drafts. If it refuses another save, copy or export, the revision, reply text and unsaved state stay unchanged. The app checks for an answer before timing out an unanswered save after 15 minutes. Late answers after a timeout are ignored, as are answers for a document closed with **Don't Save**.
3. Marks a document saved only after a successful, full-fidelity save of the same revision, password and Markdown Source. If you rename a document while a browser save is open, WordCraft keeps the new name and marks the document unsaved until you save under that name. Other open documents with the same browser filename are marked unsaved. Close and Quit wait for an open save, and Quit checks all documents again after each answer.
4. Applies pending **View > Markdown Source** edits before saving, previewing, printing and processing save results. Preserves the exact Markdown text and clears stale previews when edits cannot be applied. Shows errors on the active File page and logs only fixed categories, including for field updates before printing.
5. Updates the About dialog description for the modified build per `docs/brand/LICENSE-brand.txt` and adds unit, UI and generated save-sequence tests.

## What `002-hidden-unsaved-document-bar.patch` changes

1. In single-window mode, including the web editor, a bar under the ribbon names the unsaved document hidden by creating, opening, dropping or recovering another document. It counts any other hidden documents with unsaved changes. **Show** returns to the named document. Dismissal applies only to the current group of hidden documents. They remain available in **View > Switch Windows**. Quit checks all open documents for unsaved work, even after dismissal. The standalone web editor uses the same check when you reload or close the tab.
2. After a switch, save or close, the bar names the most recently opened hidden document with unsaved work. It disappears when none remain. Long filenames are shortened to keep the controls visible. The canvas keeps its widget ID so you can type immediately after opening a new document.
3. Adds translations for all 29 non-English languages and tests for keyboard shortcuts, focus, narrow windows, multiple documents and localization.

## What `003-desktop-save-receipt.patch` changes

In Desktop, WordCraft waits for the matching `agentNative.download` result before
marking a revision saved. A successful save supplies the name chosen in the native
dialog. Cancelling, losing the reply, or receiving a reply for an older download
cannot confirm the current save. The name is for display and does not grant
access to the destination. Ordinary browsers and embedding pages retain their
existing file delivery mechanisms.

## What `004-web-paste.patch` changes

1. In v0.21.0, pasting text into a document or equation on the web inserts nothing. The browser only shares the clipboard during its paste event, and WordCraft tried to read it again afterwards. The editor now uses the text from the event. This is adapted from the upstream changes released in WordCraft `v0.22.0`, including [`f2361a5`](https://github.com/storytold/wordcraft/commit/f2361a522ce5da2eef6a16e329f7035935a8fd62). Drop those parts when the pin moves to `v0.22.0` or later.
2. A paste that reaches WordCraft while its page area is not the active control also keeps its text. This part is local.
3. **Paste** in the ribbon and in the right-click menu cannot read the browser's clipboard. They now say to press Cmd+V or Ctrl+V. This part is local.
4. Cmd+Shift+V or Ctrl+Shift+V pastes the browser's text without formatting instead of nothing or an older copy. If formatting was copied, it still applies that formatting instead. This part is local.
5. The framework joins several pastes that arrive in one frame, as on a slow page, into the last one's text. WordCraft now passes on one paste per frame, so each keeps its own text. This part is local.
6. The framework cuts a paste after 1,048,576 characters. WordCraft now says so for 20 seconds once such text is pasted into the document. This part is local.
7. Adds tests for blank documents, one paste per key press, several pastes in one frame, older copies, equations, the menu message, pasting without formatting, the length warning and native pasting.

Native builds still read the live clipboard with its formats.

Still limited on the web, as in upstream v0.21.0:

- Formatted text from other programs pastes as plain text.
- A picture is refused, because the browser offers a PNG and WordCraft only reads raw pixels.
- **Keep Text Only** in the right-click menu inserts WordCraft's own last copy, even if something newer was copied elsewhere.
- A paste is ignored, without a message, while nothing inside WordCraft has the browser's focus. Clicking the page fixes that.

## What `005-web-table-clipboard.patch` changes

WordCraft already exports a selection as both HTML and plain text. The web
adapter sent only text, so other editors received the cell values without
the table. During a browser Copy or Cut event, write the table HTML alongside
the plain text. This does not grant access to read the system clipboard.
Keyboard shortcuts wait for the browser event so a repaint cannot cut the
selection early. The ribbon still uses the existing text path outside a clipboard event.

To check it, insert a two-by-two table with distinct values below a paragraph.
Select the document and copy it into a rich text editor. Verify the paragraph
and all four cells, then paste into a plain text editor and check the values.
Repeat with Cut and use Undo to restore the original table. Repeat across
frames, including after switching apps, and check that a single Undo
restores the entire selection each time.

Click the upper-left table handle to select just the table. The page regains
keyboard focus after the click. Copy and Cut should replace the previous
clipboard contents with the four cells alone. Undo should restore the cut
table between the original paragraphs. Drag the handle separately to verify
that moving a table still works.
