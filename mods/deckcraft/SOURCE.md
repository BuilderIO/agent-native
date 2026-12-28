# DeckCraft source

The DeckCraft web editor built by `mods/build.sh` is a modified build of the
open-source [DeckCraft](https://github.com/storytold/deckcraft) presentation
editor (`v0.20.0`, commit `99f845c691382f9d6e38d224cd19b617ac49096d`). It is
not an official ArtCraft product.

DeckCraft is dual-licensed under the MIT License or the Apache License, Version
2.0 (`MIT OR Apache-2.0`). The local patches in this folder are licensed under
`MIT OR Apache-2.0` as well, and `mods/build.sh` builds and distributes the
editor under the MIT License while retaining upstream `LICENSE-MIT`,
`LICENSE-APACHE`, `NOTICE`, `LICENSE-brand.txt`, `ATTRIBUTION.md`, and the
`craft-fonts` notices.

- Upstream app: https://github.com/storytold/deckcraft
- Pinned release: `v0.20.0`
- Pinned revision: `99f845c691382f9d6e38d224cd19b617ac49096d`
- Base patches:
  - `001-hidden-unsaved-presentation-notice.patch`
  - `002-confirm-desktop-presentation-saves.patch`

## What `001-hidden-unsaved-presentation-notice.patch` changes

- When opening or creating a presentation (Open, New, starter templates,
  dropped files, or keyboard shortcuts such as canvas-focused `Cmd+N` and the
  File tab shortcut) leaves an unsaved presentation open in the session behind
  the newly shown presentation, displays a persistent dismissible bar directly
  below the ribbon noting the hidden unsaved presentation (and any additional
  unsaved presentations behind it) with a **Show** button that switches back to
  it via `Session::set_active`.
- Reserves **Show** and **Dismiss** first in narrow panes so long presentation
  names shorten with `…` while keeping the suffix readable and showing the full
  sentence on hover.
- Adds a **Switch Windows** menu button next to **New Window** on the **View**
  ribbon tab so any open presentation (including one whose notice bar was
  dismissed) stays reachable with one click.
- Leaves untouched blank and clean presentations unchanged.
- Includes unit tests covering Open, New, templates, dropped files, real
  keyboard events (`Cmd+N` with the canvas focused and the File tab shortcut),
  multiple hidden unsaved presentations, long filenames at 420 px width
  (including clicking **Show**), untouched blank presentations, dismissal, and
  switching back to hidden presentations.

## What `002-confirm-desktop-presentation-saves.patch` changes

- In Desktop, Save and Save As wait for a matching completed download before
  clearing **Edited**. The saved version belongs to the presentation that
  produced the bytes, even if another presentation is now in front.
- Later edits stay unsaved. Undo back to the written version clears **Edited**.
  A newer successful save supersedes older replies for that presentation.
- Cancelled, failed and unanswered downloads leave the saved version alone.
  A save window can stay open without a time limit. Closing the presentation
  drops its pending requests. Exports, ordinary browser downloads and saves to
  a hosting page keep their existing behavior.
