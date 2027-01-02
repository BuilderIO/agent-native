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
  - `004-web-paste-guidance.patch`
  - `005-one-screen-slide-show.patch`
  - `006-leave-warning.patch`
  - `006-slide-thumbnail-edge-autoscroll.patch`
  - `007-keep-unsaved.patch`
  - `008-scroll-while-dragging-slides.patch`
  - `009-paste-all-keeps-style.patch`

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
- Embeds a raster picture directly only when it is a plain, unmasked, uncropped, unadjusted rectangle that lies fully on the slide, and deduplicates reused media (such as master logos and repeated photos) once per presentation. Direct embeds never pass original container bytes through: every embedded image is encoded from DeckCraft's own decoded RGB/RGBA pixels (`encode_clean` in `crates/render/src/images.rs`), using clean quality-92 baseline JPEG only when the source is a JPEG, lossless RGB for opaque non-JPEG sources (PNG, GIF, BMP, WebP, TIFF), and lossless straight RGB plus alpha with RGB zeroed wherever alpha is 0 for transparent images, stripping EXIF, GPS, embedded thumbnails, comments, and hidden transparent RGB while matching DeckCraft's raster color path for ICC and CMYK inputs. A picture covered by another shape remains extractable from the PDF.
- Falls back to tight local bitmaps with all active ancestor clips, shape masks, and the slide edge already applied for any masked, cropped, tiled, adjusted, group-filled, or partially off-slide picture, as well as EMF and WMF metafiles (so hidden pixels never enter the PDF and metafiles render at their placement size and export DPI rather than a fixed 1,024-pixel cap). Damaged or missing images fall back to the properly transformed missing-image placeholder.
- Renders local bitmaps for pixel-only elements (outer/inner shadows, glows, soft edges, reflections, 3-D shading/extrusions/contours with projected depth bounds, fill overlays, pattern fills anchored to the slide grid, rectangle/shape path gradients, color emoji, WordArt warps, metafiles, masked/cropped/off-slide/adjusted pictures, and text shadows/glows) at the requested export DPI (default 200 DPI), clamped to `vello_cpu`'s per-bitmap `MAX_SIDE` dimension limit when an oversized element would exceed it. Local effect bounds include exact skewed/scaled outer shadow, glow, reflection, 3-D contour/extrusion extents, and group shadows computed from the bounds of the children actually drawn (including children extending outside the group box and text measured at slide point size via `text_space` across scaled, rotated, flipped, and nested groups). Local rasterization passes (group shadows, below-shape effects, and pixel bodies) shift `self.view`, `self.bg`, and `self.group_fill` together into local raster coordinates via `with_local_view`, so group shadows of `Fill::Group` and `Fill::Background` children match raster placement. Picture mask clipping, feathering, inner shadows, and picture shadow/reflection silhouettes apply each subpath's `even_odd` fill rule individually and take the union across filled subpaths (`PictureMask` / `with_mask_px` / `fill_geo_union`), so single-path holes (such as `donut` and compound custom paths) stay cut while overlapping multi-path custom shapes stay filled. Downsampling in `decode_for`/`decode_anim` premultiplies RGBA before filtering so hidden RGB under full transparency cannot bleed fringes into visible edges; only alpha inversion runs before resizing when `alpha_inv` is set, keeping brightness, contrast, and all other adjustments in their original post-resize order.
- Renders visible text runs without source text (bullets, automatic numbering, and bulleted table cells) via vector glyph outlines, applies the correct upward-positive Krilla vertical glyph offset (`y0 - g.2`) for combining marks across Arabic, Devanagari, Hebrew, Thai, and Latin scripts, keeps synthetic italic runs with combining marks in a single `draw_glyphs` call with pre-skew X offset compensation so extracted text contains each cluster once while matching bitmap placement, and gates text-character collection on vector targets so pixel rendering does no extra allocation.
- Skips redundant HarfRust text layout when collecting slide hyperlinks for shapes without text links (`place_links_with`), preserves `textLayer: false` (vector glyph outlines with zero `/Font` entries), preserves `vector: false` for explicit whole-slide raster export, and keeps Notes pages, Handouts (1/2/3/4/6/9), bookmarks, and unembeddable-font error reporting intact.
- Adds unit, rendered-PDF pixel-comparison, PDF XObject byte/pixel inspection, and PDF text-extraction tests in `crates/pdf/src/tests.rs` (using native-only `hayro` dev-dependency) covering native vector pages, clean image encoding and deduplication, tight local effect rasters, list markers, combining marks, cropped/masked/rounded/ellipse/donut/custom-hole/overlapping-custom-path/group-fill/off-slide picture redaction and parity, JPEG EXIF/GPS/thumbnail stripping, ICC color parity, hidden RGB zeroing under alpha 0 with near-transparent parity, premultiplied downsampling of large cropped transparent PNGs, `alpha_inv` downscaling and post-resize brightness/contrast order in `decode_for`/`decode_anim`, unadjusted and ordinary adjusted picture parity, lossless byte-exact opaque PNG/BMP/GIF embedding, placement-DPI EMF/WMF rendering, skewed/scaled shadows, overflowing, inherited-fill (`Fill::Group`/`Fill::Background`), and scaled/rotated/flipped/nested group text shadows, 3-D extrusions, synthetic italic combining marks and text extraction, and damaged/missing image placeholders.

## What `005-one-screen-slide-show.patch` changes

- On a computer with one screen, the web editor starts the slide show without
  opening Presenter View. The window covered the slides, and the browser stopped
  drawing them. The browser's `screen.isExtended` says whether there is a second
  screen. With two or more, Presenter View opens as before.
- Browsers that can't say (Safari and Firefox) show an **Open presenter window**
  button over the slide show instead of opening the window at once.
- Includes a test of the slide show with one display and with two.

## What `006-leave-warning.patch` changes

- Closing or reloading the tab with unsaved changes asks first, with the
  browser's own prompt. Before, the changes were gone without a word.
- In an ordinary browser, a started Save or Save As download now counts as
  saved, so the question stops after saving. Desktop still waits for the file.
- Desktop, and a page that hosts the editor, keep their own question, as before.

## What `006-slide-thumbnail-edge-autoscroll.patch` changes

- While a slide is dragged near the top or bottom of the thumbnail list, scrolls the list at a speed based on pointer distance from that edge so drops can reach every slide.
- Includes a test that drags the first of nine slides to the end and the last slide back to the beginning.

## What `007-keep-unsaved.patch` changes

- Unsaved changes are kept in the browser's own storage while you work, a second
  after you pause and at least every five seconds (a big file less often), and
  come back after a reload, crash, force-quit or power cut. Pictures, sound and
  video in the presentation come back too. Undo history doesn't.
- Saving or closing a presentation drops its copy. Two open windows keep separate
  copies and never bring back each other's work.
- It comes back as an unsaved presentation of its own, with "(Recovered)" in its name,
  so saving it doesn't replace the file it came from.
- A copy that is slow to make waits until the keyboard and pointer rest.
- The leave-page question now appears only while a change isn't stored yet. When a
  copy can't be stored (storage is blocked or full, or the copy is over 256 MB), a
  message says so and the question stays.
- The page that hosts the editor can say that the person chose to leave without
  saving (the `agentNative.discard` event). That drops the copies.
- Work that was brought back three times without the page staying open for ten
  seconds is left out of the next start, so one bad file can't stop the
  editor from starting. The start after that offers it again.
- Includes tests of when copies are written, and that pictures come back.

## What `008-scroll-while-dragging-slides.patch` changes

- Holding a dragged slide at the top or bottom edge of the slide list scrolls
  the list, so the slide can be dropped anywhere in the deck. Before, it could
  only go between slides that were already in view.
- Includes a test that drags the first slide past the last one.

## What `009-paste-all-keeps-style.patch` changes

- Deleting a selection that spans multiple paragraphs and empties the text box
  (such as `Cmd+A` then `Cmd+V` with plain text, or typing after `Cmd+A`) now
  preserves the first run's explicit properties in `end_props`, matching the
  single-paragraph delete path so pasted or typed replacement text keeps the
  original font, size and weight instead of resetting to defaults.
- Includes a unit test in `crates/model/src/edit.rs`.
