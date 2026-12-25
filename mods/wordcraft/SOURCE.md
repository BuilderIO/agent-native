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

1. Routes web **File > Save As**, **Save as Word Template** (`.dotx` copy), **Export** (all 13 formats), and **Print > Save these pages as PDF** (reading active `print.settings`) through `browser_saves()` / `Files::save` instead of `ask_file(PickRequest::save(...))`.
2. Allows at most one open browser save app-wide (rejecting overlapping saves/copies/exports with `"Finish the open save first."` and no state change, expiring unanswered saves after 15 minutes, and ignoring late answers after timeout or Don't Save close).
3. Marks a document saved only on a completed non-copy `keeps_everything` save whose `(rev, password)` and pending Markdown Source are unchanged (taking its path and `FileText::record_saved`), marks any other open document sharing that `browser_save_name` unsaved, and makes Close/Quit wait for the open save with Quit re-scanning all open documents after every answer.
4. Applies pending **View > Markdown Source** edits before saving, Print preview, ordinary Print, and save settlement (preserving exact Markdown via `md_source::text_to_save`, clearing stale Print preview and showing a plain error if `apply` leaves pending text), surfaces save/export/print errors on the active Backstage page, and logs fixed categories only.
5. Updates the About dialog description for the modified build per `docs/brand/LICENSE-brand.txt` and adds unit, UI, fault-sequence, and 5+-step generated state-machine tests.
