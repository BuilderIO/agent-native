# GenOffice source

GenOffice in the Store is an unofficial local build of the open-source
[GenOffice](https://github.com/genspark-ai/genoffice) office apps. It is not made,
endorsed or supported by its maker. "GenOffice" and "Genspark" are their names and
trademarks, used here only to identify the software.

GenOffice is licensed under the Apache License 2.0 outside its `ee/` directory
(see `LICENSE` and `NOTICE` in this folder). The mods in this folder change no file
under `ee/` and are licensed under the Apache License 2.0 as well.

- Upstream app: https://github.com/genspark-ai/genoffice
- Pinned release: `v0.15.893`
- Pinned revision: `2fe04a9e3ec7568f3bf1e4a31a35702b47e47e02`
- Mods:
  - `Keep rows on Undo` (`genoffice-sheets-undo/changes.patch`) stops Undo in Sheets
    from blanking rows of a large workbook that were not loaded. Sent upstream as
    https://github.com/genspark-ai/genoffice/pull/3469. Retire this mod once a
    release carries the fix.

Agent-Native does not redistribute a prebuilt GenOffice binary. The app is built on
your computer from the pinned revision, as a separate copy with its own name and
data, with the vendor updater off. An installed vendor copy is not changed.
