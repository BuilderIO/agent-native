---
name: responsive-layout
description: >-
  How Design screens adapt to width: intrinsic layout (wrap, fill/hug,
  min/max sizes, auto-fit grid columns) instead of per-width overrides. Use
  when making a layout responsive, reading device or width preview frames,
  or meeting width-scoped overrides an older design already contains.
---

# Responsive Layout

A Design screen is one document that adapts to its width through its own
layout rules. There are no breakpoints to author: no tool or control writes a
style that applies only at some widths. Make a layout responsive by changing
the layout itself so it reflows at every width.

## Intrinsic controls

Each maps to plain CSS on the element, written with `apply-visual-edit`
`style` intents (or the inspector's Layout section):

- **Wrap** — `flex-wrap: wrap` on an auto layout row, so items flow onto new
  lines when the row gets narrow.
- **Fill / Hug** — fill takes the available space (`flex: 1 1 0` or
  `width: 100%`); hug sizes to content. Prefer fill for content columns.
- **Min / max sizes** — `min-width`, `max-width`, `min-height`, `max-height`
  keep fill children readable (for example a text column with
  `max-width: 640px`, a card with `min-width: 240px`).
- **Auto-fit grid columns** — the grid's columns set to Auto with a minimum
  column width write
  `grid-template-columns: repeat(auto-fit, minmax(<min>px, 1fr))`. The grid
  shows as many columns as fit and drops to fewer as the width shrinks.
  `auto-fill` is read the same way and kept when you edit the minimum.

Structural swaps, such as a sidebar becoming a tab bar, are out of scope.
Say so rather than faking one with hidden duplicate layers.

## Width previews

A screen can be resized (its W field, frame handles, frame presets) to check
how it reflows. Designs generated with several `devices` (see
`design-generation`) also show the same document as extra frames at device
widths. All of these are previews of one document: an edit in any frame is a
base edit and shows in every frame.

## Existing width-scoped overrides

Designs made before this model may contain overrides: a managed
`<style data-agent-native-breakpoints>` block of
`@media (max-width: <N>px)` rules keyed by `data-agent-native-node-id`, or
`max-[<N>px]:` classes. They are never removed automatically and they keep
rendering at their widths, so an edit in a narrow preview can look like it did
nothing when an override at that width wins.

- The inspector marks an overridden property and offers Reset, which deletes
  that override.
- The agent deletes one with `apply-visual-edit` intent
  `{ kind: "breakpoint-style", target, maxWidthPx, property, operation: "remove" }`,
  or by removing the `max-[<N>px]:` class with a `class` remove intent.
- Before a user's change, check whether an override hides it; if so, ask
  whether to remove the override and express the result through intrinsic
  layout instead.
