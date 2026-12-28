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
  - `003-vector-pdf-export.patch`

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

## What `003-vector-pdf-export.patch` changes

- Draws PDF slide pages natively as vector paths, gradients, strokes, tables, charts, ink, and real embedded-font text (`crates/render/src/canvas.rs`, `crates/pdf/src/vector.rs`) instead of rasterizing two 200-DPI full-slide RGBA bitmaps and DEFLATE-compressing them on every page.
- Embeds a picture directly only when it is a plain, unmasked, uncropped, unadjusted rectangle that lies fully on the slide, and deduplicates reused media (such as master logos and repeated photos) once per presentation. Direct embeds never pass original container bytes through: every embedded image is encoded from DeckCraft's own decoded RGB/RGBA pixels (`encode_clean` in `crates/render/src/images.rs`: high-quality baseline JPEG for opaque images, lossless RGBA when transparent), stripping EXIF, GPS, embedded thumbnails, and comments while matching DeckCraft's raster color path for ICC and CMYK inputs.
- Falls back to tight local bitmaps with all active ancestor clips, shape masks, and the slide edge already applied for any masked, cropped, tiled, adjusted, group-filled, or partially off-slide picture, so hidden pixels never enter the PDF. Damaged or missing images fall back to the properly transformed missing-image placeholder.
- Renders local bitmaps for pixel-only elements (outer/inner shadows, glows, soft edges, reflections, 3-D shading/extrusions/contours with projected depth bounds, fill overlays, pattern fills anchored to the slide grid, rectangle/shape path gradients, color emoji, WordArt warps, masked/cropped/off-slide/adjusted pictures, and text shadows/glows) at the requested export DPI (default 200 DPI), clamped to `vello_cpu`'s per-bitmap `MAX_SIDE` dimension limit when an oversized element would exceed it. Local effect bounds include exact skewed/scaled outer shadow, glow, reflection, group shadow, and 3-D contour/extrusion extents.
- Renders visible text runs without source text (bullets, automatic numbering, and bulleted table cells) via vector glyph outlines, applies the correct upward-positive Krilla vertical glyph offset (`y0 - g.2`) for combining marks across Arabic, Devanagari, Hebrew, Thai, and Latin scripts, applies synthetic italic shear per glyph around `(gx, gy)` when vertical offsets are present so combining marks match the bitmap path, and gates text-character collection on vector targets so pixel rendering does no extra allocation.
- Skips redundant HarfRust text layout when collecting slide hyperlinks for shapes without text links (`place_links_with`), preserves `textLayer: false` (vector glyph outlines with zero `/Font` entries), preserves `vector: false` for explicit whole-slide raster export, and keeps Notes pages, Handouts (1/2/3/4/6/9), bookmarks, and unembeddable-font error reporting intact.
- Adds unit and rendered-PDF pixel-comparison and PDF XObject byte/pixel inspection tests in `crates/pdf/src/tests.rs` (using native-only `hayro` dev-dependency) covering native vector pages, clean image re-encoding and deduplication, tight local effect rasters, list markers, combining marks, cropped/masked/group-fill/off-slide picture redaction and parity, JPEG EXIF/GPS/thumbnail stripping, ICC color parity, skewed/scaled shadows and 3-D extrusions, synthetic italic combining marks, and damaged/missing image placeholders.
