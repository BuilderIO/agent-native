---
name: design-tokens
description: >-
  Read, import, preview, and edit a design's tokens. Use when working with CSS
  variables, DTCG token files, the Tokens panel, brand extraction, or Figma
  styles.
---

# Design Tokens

A design's tokens are the CSS custom properties in its HTML `:root` block, plus
the design's own token record, `designs.data.tokens`: `items` (`--var` →
`{ value, type?, source? }`), `order`, `imports` (last 10 import events) and
`baseline` (values a running app's source last confirmed). Only token actions
write it (`shared/design-token-store.ts`: `readTokenStore` / `writeTokenStore`).

Tokens are not tweaks. `tweaks` / `tweakSelections` are only a board's declared
knobs; a token whose `--var` a tweak declares edits that tweak's knob. Discard
(`clear-edits`) resets tweaks only and never changes a token value; on a running
app it moves `baseline` up to the current values so tokens stop reading as
pending source edits.

Older designs kept token values as `--var` keys in `tweakSelections` plus
`tokenTypes`, `tokenOrder`, `tokenImportSources`, `tokenImports`. They read as the
same tokens, and the first token, tweak-save or discard write moves them into the
record and removes the old copies.

The canvas gets token variables from the record and tweak variables from tweaks.
A running localhost/Fusion design hands token values that differ from `baseline`
to source with the rest of the visual-edit handoff; acknowledging that handoff
advances `baseline`. Inline designs have no source, so tokens stay in the record.

## Actions

- `index-design-tokens { designId }` — friendly `{ name, cssVar, value, type, source }`
  list. Call it before authoring or restyling an existing design so new work
  reuses real values instead of inventing a palette. When files disagree on a
  variable it also returns `sources` and `sourceValues`.
- `reorder-design-tokens { designId, cssVars }` saves the panel order within
  each type group. Pass all CSS variable names from `index-design-tokens`
  once each, in the desired order. Values and source files stay unchanged.
- `import-design-tokens` — import pasted text or files: CSS variables,
  design.md-style notes, Tailwind/theme JSON, DTCG (W3C) JSON, hard-coded
  colors, spacing, radii, and fonts. A DTCG `$type` is saved as the token type;
  other tokens get a type guessed from the name. Limits live in
  `shared/design-token-import-limits.ts`.
- `preview-design-token-edit` — returns the `{ '--var': 'value' }` payload the
  client pushes into the iframe. No writes.
- `apply-design-token-edit` — saves edits in the token record (never in tweak
  selections). Pass `type` on new tokens to save it with the token, and
  `source` to file a new token under a library: one of the `source` values
  `index-design-tokens` returns (an imported file's name, or the starter set's
  `starter-tokens.dtcg.json`, which the inspector calls "Agent-Native brand").
  Without `source` the token stays in this design file.

## Brand extraction and Figma

- `import-from-url`, `import-github`, and `analyze-brand-assets` pull colors,
  fonts, and logos from a site, repo, or uploaded assets. Feed the result into
  `import-design-tokens`.
- `get-figma-styles` reads published Figma styles for the same purpose.

## Rules

- Edit tokens through the actions above, not by rewriting `:root` by hand, so
  the Tokens panel and reload keep the same values.
- Keep the same `--var` name across screens of one design.
- Fold the user's stated image style into every `generate-asset` prompt.
