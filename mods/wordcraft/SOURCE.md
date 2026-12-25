# WordCraft source

The WordCraft web editor built by `mods/build.sh` is a modified build of the
open-source [WordCraft](https://github.com/storytold/wordcraft) word processor
(`v0.21.0`, commit `261c6192c03d90fe6de6ca2ccd4beae37f865159`, with
`storytold/craft-libs` at `21804e1e7e523b7d17d6ad6b80d401eee3e14320`). It is
not an official ArtCraft product.

WordCraft, `craft-libs`, and `craft-i18n` are dual-licensed under the MIT
License or the Apache License, Version 2.0 (`MIT OR Apache-2.0`). The local
patch in this folder is licensed under `MIT OR Apache-2.0` as well, and
`mods/build.sh` builds and distributes the editor under the MIT License while
retaining upstream `LICENSE-MIT`, `LICENSE-APACHE`, `NOTICE`,
`LICENSE-brand.txt`, `ATTRIBUTION.md`, the `craft-fonts` notices, and the
`craft-i18n` notices.

- Upstream app: https://github.com/storytold/wordcraft
- Pinned release: `v0.21.0`
- Pinned revision: `261c6192c03d90fe6de6ca2ccd4beae37f865159`
- Pinned `craft-fonts` revision: `b076417b5880bd4154bd22f00695b1d28c6bea83`
- Pinned `craft-i18n` revision: `02f5956811881daad9ea25c87501671b1e140a97`
- Base patch: `001-web-save-and-export.patch`

## What `001-web-save-and-export.patch` changes

- Routes every web save/export action through WordCraft's existing
  `browser_saves()` / `Files::save` path instead of calling
  `ask_file(PickRequest::save(...))` (which `BrowserFiles::pick` rejects with
  `Picked::Unavailable` on the web):
  - **File > Export** (all 13 formats, including PDF and PNG) and
    **File > Print > Or save a copy in another format**, avoiding name
    collisions with the open document when exporting a copy in the same format.
  - **File > Print > Save these pages as PDF…** (`print_pdf_dialog`) and the
    `file.printPdf` command on the web, reading the active Print page settings
    (`self.print.settings`) rather than the stale `self.ui.print` default.
  - **File > Save As > Browse…** (`save_as`), **File > Save As > Save as Word
    Template…** (`save_as_template_dialog`, saved as a `.dotx` copy so the open
    document keeps its unsaved mark, name, and path, with a web-accurate
    tooltip), plus direct `file.saveTemplate` on the web.
- Applies pending **View > Markdown Source** edits before web saves/exports,
  before Print preview layout (`print_page::show`), before ordinary Print
  (`printing::submit`), and before settling in-flight saves. Exposes and reuses
  `md_source::text_to_save` for Markdown saves and copies so exact source syntax
  (comments, list markers, blank lines) is preserved character-for-character,
  and aborts saving or printing with a visible error (keeping the document
  unsaved) if `apply` leaves pending text.
- Records confirmed browser save state `(rev, password)` only when the settled
  save matches the document's exact current state with no pending Markdown text,
  so late confirmations of older saves never overwrite newer ones. Restricts
  failure rollback to the failing save's own state, restores save stamps and
  dirty state for inactive documents too, omits document-derived file names from
  save-picker logs, and never lets a failed copy or lossy format (`.txt`, `.md`,
  `.pdf`, `.dotx`) clear or restore the unsaved mark.
- Surfaces save and export failures (both synchronous errors and asynchronous
  `Picked::Failed` / `Picked::Unavailable` answers) as a visible notice on the
  active Backstage page for the document that started the save (Save As, Export,
  or right below **Save these pages as PDF…** on Print) instead of only in the
  status bar hidden behind Backstage.
- Updates the About dialog description line so the modified build says it is
  based on the open-source WordCraft project rather than "Part of the Crafting
  Apps from the ArtCraft team.", while keeping the makers' names, licenses, and
  links.
- Adds unit and Backstage UI tests covering all web save/export paths, exact
  Markdown Save/copy preservation and pending-apply abort, ordinary Print and
  Print preview right after a Markdown edit, Japanese IME input during a held
  Save As, template copy preservation, overlapping/late-confirmation/inactive
  save state transitions, native Print PDF settings, and on-page error notices.
