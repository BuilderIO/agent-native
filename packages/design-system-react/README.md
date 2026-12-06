# @agent-native/design-system-react

Build React 19 editors with composable Base UI controls. This preview works with your own renderer, router, state and undo stack. It has no Agent-Native runtime, Toolkit, Tailwind or query client requirement.

## Start with a themed control

This is a preview. For an unreleased build, install both local tarballs in the same command. Once published, use matching releases in a React 19 app.

```sh
npm install @agent-native/design-system-react @agent-native/design-system
```

Load the stylesheet once. A ThemeProvider scopes the editor styles and keeps popups in the same theme.

```tsx
import "@agent-native/design-system/editor.css";
import { Button } from "@agent-native/design-system-react/button";
import { ThemeProvider } from "@agent-native/design-system-react/theme-provider";

export function Editor({ save }: { save: () => void }) {
  return (
    <ThemeProvider appearance="light" density="compact">
      <Button onClick={save}>Save</Button>
    </ThemeProvider>
  );
}
```

Use the named module paths for the parts you need. Avoid mixing components from Toolkit and this distribution in a single composition because each build owns its React contexts.

| Task                    | Public module                    | Host responsibility                                                                                      |
| ----------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Edit mixed measurements | `/layout-properties`             | Use the selection at gesture start, preview against the originals, commit once and discard cancellation. |
| Navigate a large tree   | `/layer-tree`                    | Supply stable IDs, an accessible name and a measured viewport height for windowing.                      |
| Edit gradient fills     | `/paint-editor`                  | Preserve paint and stop IDs. Keep previews out of persistent history.                                    |
| Draw selection handles  | `/canvas-selection`              | Supply zoom-adjusted geometry, hit targets, keyboard controls and gesture handling.                      |
| Customize an inspector  | `/inspector`, `/property-list`   | Choose the data model, labels and field order.                                                           |
| Split or dock tools     | `/split-pane`, `/dock-workspace` | Name panes and persist the committed layout.                                                             |

## Edit three clips

Copy [the timeline example](examples/clip-editor.tsx) into your application. Import the scoped stylesheet in the browser entry and render `<ClipEditor />`. The initial selection has two durations, 8 and 14 seconds. Type `+2` and press Enter. The selected clips become 10 and 16 seconds. Credits stays at 5. Undo restores both originals.

The host stores committed snapshots separately from previews. It applies `evaluateRelativeEdit` to each original, checks every result before saving, and ignores unchanged commits. The field key follows the selection to discard old drafts. The example has a short, in-memory history. A production host should bound history, enforce edit permissions, and check the selected IDs and document revision again at commit time.

## Discover exports

Read `@agent-native/design-system-react/manifest.json` from the installed package for the exact release version, stylesheet, module paths, runtime exports and type-only exports. Import each symbol from its listed path. The package has no root barrel. Declaration files describe props and events. Subpaths outside the export map are private.

## Compatibility and support

- The design system maintainers own the public modules, named types, stylesheet and manifest. Every module in this preview can change before 1.0. Pin tested versions and read the package changelog when upgrading. Examples are copyable application code and have no runtime import path.
- Target React and React DOM 19, ESM, and browsers with CSS nesting, container queries and `@scope`. Use a deterministic appearance for hydration. Test each new host with its own resets, fonts, portals and direction. A client application supplies its own translations. FontPicker uses local choices unless you enable `googleFonts`.
- Moving from Toolkit, replace the module prefix `@agent-native/toolkit/ui/base-ui/` with `@agent-native/design-system-react/` only for names in the installed manifest. Migrate a complete themed subtree at a time. Replace Toolkit’s global styles with the scoped entry in an isolated host. App-level replacement providers stay in Toolkit.
- For v1, removing a documented symbol, prop, role token, event phase or manifest field requires a major version. Mark deprecations in types and release notes with a replacement for at least two minor releases and 90 days before removal. Urgent security fixes follow the [security policy](https://github.com/BuilderIO/agent-native/blob/main/SECURITY.md).
- Before proposing a new control, try composing the existing parts in a story. [Contributions](https://github.com/BuilderIO/agent-native/blob/main/CONTRIBUTING.md) should show the keyboard path, cancellation, localized labels, light and dark appearance, and a host-owned example. Test screen readers with real focus and open popups. Automated scans cover only part of that behavior.

## Develop in the monorepo

Build `@agent-native/design-system` first, then run `pnpm --filter @agent-native/design-system-react test`. The compiler emits the shared Base UI sources with portable class composition and no application replacement context. The consumer check resolves the stylesheet, imports each public module and renders a scoped control on the server.
