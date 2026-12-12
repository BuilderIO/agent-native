# Design System Contract

This file is the source-control scaffold for Design projects that point at real
code. The app can keep inline prototypes in SQL, connect to a running localhost
app as live URL-backed frames, and later blend hosted/fusion sources without
changing the artboard model.

## Editor Contract

Design is overview-first for multi-screen work. Generation and broad updates
should land in the screen overview: an infinite canvas where each screen is a
static frame that can be selected, moved, resized, dropped, or duplicated.
Use the frame's Interact button when a screen needs focused scrolling or
prototype interaction.

Single-screen mode is the scroll/interact/edit surface for one rendered file. It
is where prototype behavior runs, iframe scrolling happens, and local DOM/code
layer edits are applied.

The layers panel mirrors that model: screens are top-level frames, with nested
DOM/code layers for the active screen. Stable human-readable layer names should
be stored in `data-agent-native-layer-name`; selector ids such as
`data-code-layer-id` remain implementation anchors. Reusable components live in
a separate collapsible Components section in the File panel, not in the page's
layer hierarchy, and selecting one targets its stable source node.

The toolbar search button and Cmd/Ctrl+K open the same command menu. Group
commands by editing task, show platform shortcuts, and keep unavailable
selection actions discoverable with a short reason. Use the editor’s current
handlers and permissions for both keyboard and menu invocation.

## Source Modes

- `inline`: the current SQL-backed Design files and deterministic HTML swaps.
- `localhost`: a running app dev server exposed through
  `npx @agent-native/core@latest design connect`. The `/visual-edit` flow can
  register it without a Design account; a short-lived embed capability grants
  only the current design's scoped editing session.
- `fusion`: future hosted or hybrid sources that can provide snapshots and code
  context through the same bridge contract.

Every artboard should carry `sourceType`, a source descriptor, stable route/path
identity, and a snapshot reference when available. Flow edges should be durable
objects even when they are derived later from captured state.

## Localhost Bridge

Run this from the app/repo root while the app dev server is running:

```bash
npx @agent-native/core@latest design connect --url http://localhost:5173 --root .
```

The command starts a local bridge and prints a manifest URL. It also creates
`.agent-native/design-routes.json` only when that file does not already exist.
That manifest is non-authoritative scaffolding; the live bridge response and the
Design `connect-localhost` action are the durable app contract.

For agent-launched visual editing, invoke `/visual-edit`. The skill registers
the bridge with `connect-localhost`, uses `add-localhost-screens` to place each
route or path/query state as a URL-backed iframe screen, then navigates the
editor to overview mode. Keep these screens as URL sources; use the selected
screen's right-rail Screen section or `update-screen-source` when intentionally
freezing one sanitized snapshot as static HTML.

Current bridge operations:

- `select`
- `resolveNodeToFile`
- `readFile`
- `applyEdit`
- `writeFile`
- `captureSnapshot`
- `captureState`

`select`, route listing, capture, and scoped visual-edit source controls are
available now. Local file reads/writes remain behind the bridge permission model
and LLM-backed instructions are returned by the page-local
`get-visual-edit-pending` is the highlighted hosted MCP handoff for coding
agents without the Design tab; it returns a revision that the agent
acknowledges with `acknowledge-visual-edit-pending` after applying the source
change. Browser-capable hosts can use the equivalent page-local
`get-visual-edit-prompt` tool. Pending edits are also mirrored to the local
bridge for CLI fallback.

## Code-Layer Editing

Inline HTML supports local code-layer projection and deterministic visual edits:
text, classes, styles, attributes, source order, and small structural changes.
`data-agent-native-layer-name` is the preferred naming surface because renames
can persist as safe source edits without changing selection ids.
Use durable `data-agent-native-node-id` values for Alpine/inline HTML whenever a
layer may be selected, reordered, duplicated, or patched; CSS selectors are only
a fallback. React/localhost targets should prefer build-time source metadata
(component/file/line and generated stable ids) over DOM path selectors.

Current limitation: visual code-layer edits only support HTML files. Localhost
artboards can be registered and resolved today, but local file reads/writes stay
behind the bridge permission model until explicit user controls are in place.
