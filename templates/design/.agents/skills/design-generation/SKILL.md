---
name: design-generation
description: >-
  Generate or refine Design web prototypes and fixed promotional artwork. Use
  when creating screens, variants, ads, social graphics, flyers, posters, or
  banners, and when deciding between generated imagery and SVG/CSS vectors. For
  HubSpot email requests, read hubspot-email instead.
---

# Design generation

Use the current project and the user's requested scope. For marketing emails read
`hubspot-email`. For a running app, connected repository, design import, full-app
project or preview-only request, follow that surface's workflow. Skip inline
generation in those cases.

## Plan once for a new inline design

1. Inspect the supplied assets, existing screens and brand rules. Settle enabled
   intake questions first. Keep exact copy, data, dimensions, references and
   locked layers. Make a reasonable choice for unspecified details.
2. Call `start-design-task` before writing. Give the audience's job and one
   concrete visual decision in `direction`, name the outputs or sections in
   `outline`, and select relevant `guides`. Use `new` by default, `variation`
   for requested alternatives or `reference` to reproduce a supplied layout.

   ```json
   {"task":"new","direction":"Let dispatchers compare platform loads on a shared zero baseline.","outline":["Station and time","Arrivals by platform"],"guides":["charts","artwork"],"visualIntent":{"layout":"dashboard","tone":"technical"}}
   ```

3. For new work or variations, infer `visualIntent` from the user's task,
   tone and color constraints. Use the returned composition and CSS tokens
   across related screens where the brief leaves choices open. Pass `styleId`
   only for an explicitly named preset and `experiment: true` for Diverge.
   Use `get-design-style` only to inspect or refine preset parameters.

## Author editable screens

- Create a project with `create-design` only if needed. A plan and a project shell
  both leave the design unfinished. For multiple distinct screens, reserve them
  with `generate-screens` and honor the returned filenames and placements.
- Save complete HTML via `generate-design`. Use semantic elements, CSS custom
  properties, editable text and measured SVG or CSS marks. Use Tailwind v4 and
  Alpine.js for web interactions where needed. Bind useful tweaks to real tokens.
  Preserve the original brief in the prompt. Fixed artwork gets its exact size.
  Keep responsive previews on the same document.
- For requested alternatives, use `present-design-variants` with 2–5 complete,
  structurally distinct documents. Wait for the choice and follow the returned
  instructions for the chosen file. Never regenerate the set after a pick.
- For imagery, use Assets MCP `generate-asset` and Design `insert-asset`.
  Use `connect-assets-mcp` when needed. Keep labels, controls and charts editable.

## Check and refine

Use `take-design-screenshot` for each returned verification target after all
sections are complete. Inspect the images, requested data, layout and interaction.
Check diagnostics and repair hints against the actual render. Report any size
or behavior you could not check. Recheck repaired screens at the same size.

Before repairing a screen saved by `generate-design`, pass its returned
`savedFiles[].id` as `fileId` to `get-design-snapshot`. Use the saved markup
for `edit-design` searches because saving normalizes the generated HTML.
Keep the existing snapshot and edit sequence for variant picks.

For routine edits or template copies, go directly to `get-design-snapshot`.
Use `edit-design` with unique search text and the smallest non-overlapping
`targetNodeIds` for local changes. Inspect those IDs in the screenshot. On
conflict, refresh the snapshot and rebase the rejected edits. Preserve unrelated
source, scripts, locks and manual changes. A successful save is required.

## Read only as needed

- [Art direction and reference fidelity](references/direction.md)
- [Screen creation, sizing, variants and capture examples](references/screens.md)
- [HTML, interactions, assets, components and edit examples](references/authoring.md)
- [Code layers](references/code-layers.md)
- [Editor extensions](references/editor-extensions.md)
