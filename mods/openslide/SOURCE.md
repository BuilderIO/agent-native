# OpenSlide source

OpenSlide in the Store is an unofficial local build of the open-source
[open-slide](https://github.com/open-slide/open-slide) React presentation editor. It is not
made, endorsed, or supported by the open-slide maintainers. "open-slide" is the name of that
project and is used here only to identify the software.

open-slide is licensed under the MIT License (the `LICENSE` file in this folder).
The base patch and reviewed mod in this folder are licensed under the MIT License as well.

- Upstream app: https://github.com/open-slide/open-slide
- Pinned release: `2.6.0` (`@open-slide/core@2.6.0`)
- Pinned revision: `94bd950352398dff9066ef6962dc7b26428fdf9b`
- Base patch: `001-local.patch`
- Reviewed mods:
  - `Agent mentions` (`openslide-agent-mentions/changes.patch`): adds available
    local Agent-Native assistants (such as `@Claude` or `@ChatGPT`) to OpenSlide's comment `@` mention
    picker over the desktop shell's `editorBridge.ts` MessagePort. Nothing is sent until you
    explicitly post a comment or reply that names an available assistant, and each reply lands
    strictly in that exact comment thread and deck.
  - `Skip slides` (`openslide-skip-slides/changes.patch`): keep slides in the deck
    while leaving them out of playback and the Presenter view's next slide.
  - `Rehearse slide timing` (`openslide-speaker-notes/changes.patch`): set a target
    for each slide in Presenter view and see when a slide runs long.

Agent-Native does not redistribute a prebuilt open-slide. Get fetches the pinned upstream
revision, installs `demo...` workspace dependencies with `--frozen-lockfile --ignore-scripts`,
applies `001-local.patch`, builds `@open-slide/core` and the static `apps/demo/dist` bundle
locally on your computer, and keeps the editable source on disk so you can add, remove, or roll
back mods without losing your presentations.

External analytics, update servers, and dev-server CLI agent endpoints are not contacted in
local builds.

## What `001-local.patch` changes

- Enables `locTagsPlugin` (`packages/core/src/vite/loc-tags-plugin.ts`) during static builds
  so every slide element keeps a stable `data-slide-loc` source anchor, and sets `base: './'`
  (`apps/demo/open-slide.config.ts`) plus `HashRouter` (`packages/core/src/app/app.tsx`) so
  every route and asset loads cleanly from static disk serving with zero extra host endpoints.
- Adds an offline, bundled-font editable starter deck (`apps/demo/slides/product-launch-starter/index.tsx`,
  "Product Launch Brief") and wires **New deck** to create editable multi-slide starter decks.
- Lifts the production `DEV`/`PROD` gates for visual editing, inline text editing, inserting
  text and shapes, formatting, design token editing, speaker notes, slide page reordering,
  adding/duplicating/deleting pages, deck folders/rename/duplicate/delete, and pinned
  threaded comments (`packages/core/src/app/lib/local-store.ts` + `local-slide-renderer.tsx`).
  All user edits persist locally on this Mac and render consistently across the editor,
  thumbnail rail, Home cards, presentation mode, and full page reload.
- Exposes minimal comment-mod hooks (`packages/core/src/app/lib/inspector/comment-mod-hooks.ts`)
  and eagerly loads any opt-in mod under `packages/core/src/app/mods/*.ts` from `main.tsx`
  before `window` load. Without an opt-in mod installed, comments stay 100% local with no
  agent mention picker or bridge code.
