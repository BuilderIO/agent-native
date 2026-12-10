---
name: agent-native-design-system
description: >-
  Build, migrate, or review React 19 interfaces using @agent-native/design-system-react
  and @agent-native/design-system. Use for component discovery, themed Base UI
  composition, inspectors, layer trees, paint editors, canvas controls, and undoable
  property edits in a standalone app.
---

# Agent-Native Design System

## Find the smallest public composition

Start in the consuming app. Check its package manager, installed versions, existing
theme boundary, and who owns the document and undo history. For a new integration,
install compatible releases of both packages alongside React and React DOM 19.
Use the app's existing bundler and state model.

Use `npx an-design search "task"` and read the matched `components/<module>.md` beside the installed `llms.txt`. Inspect one complete example with `npx an-design recipe <id>`. When the design names a part, use `npx an-design resolve_design <part>`. Prefer exact bindings over visual guesses. Run `npx an-design validate <file.tsx>` with TypeScript installed, fix errors, review advice, and repeat. The optional MCP server exposes the same lookups and checks TSX snippets with `validate_usage`. Send serialized `measureInterface` results from the browser to `audit_interface` and remeasure after corrections.

Search by task from the consuming project. Run discovery as a development tool
so the full catalog stays out of the application bundle.

```sh
node --input-type=module -e '
  import { searchDesignSystem } from "@agent-native/design-system-react/discovery";
  console.log(JSON.stringify(searchDesignSystem("layer tree"), null, 2));
'
```

1. Compare `purpose`, `intents`, `useWhen`, and `avoidWhen`. Follow `related` to
   compare alternatives. Read `composition`, `accessibility`, and `host` when present.
2. Verify the selected record in the installed
   `@agent-native/design-system-react/manifest.json`. Import values from `exports`
   and use `import type` for names in `types`, always from that record's `path`.
   Inspect its TypeScript declarations for props, callback payloads, and defaults.
3. If search is unavailable or empty, inspect `manifest.modules` by path or symbol.
   For a missing export, compose available parts or report the version gap. Avoid
   guessing a root import, reaching into build directories, or copying story helpers.

## Mount one themed subtree

Load the manifest's stylesheet once at the browser entry. Reuse the nearest
`ThemeProvider` when one already covers the editor. For example, a host can supply
a localized action label and its existing save command.

```tsx
import "@agent-native/design-system/editor.css";
import { Button } from "@agent-native/design-system-react/button";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";

export function EditorActions({
  label,
  save,
}: {
  label: string;
  save: () => void;
}) {
  return (
    <ThemeProvider appearance="light" density="compact">
      <Button type="button" onClick={save}>
        {label}
      </Button>
    </ThemeProvider>
  );
}
```

Use the same initial appearance on the server and client. Keep a popup's trigger,
root, and content in the same React distribution. Compose a trigger through its
documented `render` slot to avoid nested buttons. Place custom portal containers
inside the theme and outside clipping panels. Prefer semantic tokens and part
props for styling. Check for host resets before adding overrides.

Put user-authored HTML under `data-design-content` to stop editor selectors.
Inherited styles still cross that boundary. Set the document's own typography,
color, and direction or use an iframe for full style isolation.

## Connect editor behavior

- **Numbers and paint.** For `PropertyNumber` or `PaintEditor` with `onEdit`,
  capture the selected IDs, original values, and document revision. Render
  `preview` transiently. On `cancel`, clear the preview without reading a value.
  On `commit`, recheck the selection, revision, and permissions, then record one
  undoable change if values differ. Preserve paint and gradient-stop IDs.
- **Mixed selection.** Give `PropertyNumber` a null value and localized placeholder
  for mixed values. Disable it for an empty selection. With `expressions` enabled,
  handle `onRelativeEdit` by calling `evaluateRelativeEdit(expression, original, limits)`
  for each selected original. Reject the whole edit if any result is null.
  The package's `examples/clip-editor.tsx` shows this transaction. Copy the example
  into the host when useful. It is not a public module.
- **Layers and canvas.** Give `LayerTree` stable IDs and an accessible name.
  Supply a measured `viewportHeight` for windowing. With host-managed moves,
  enforce the same policy for pointer and keyboard actions. For canvas handles,
  the renderer owns zoom, hit areas, cancellation, and equivalent keyboard or
  numeric controls.

## Verify the result

Type-check and build the consuming app. Exercise the actual control with keyboard
and pointer. Check focus visibility, accessible names, popup Escape and focus
return, light and dark themes, and a narrow panel. Verify host styles outside the
editor and document styles inside it remain intact.

For a mixed duration edit, start with 8 and 14 selected and 5 unselected. Enter
`+2` and expect 10, 16, and 5. One Undo restores 8, 14, and 5. Cancel a scrub and
confirm that saved values and undo history stay unchanged. Report what ran and
which host behaviors still need verification.
