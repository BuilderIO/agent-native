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

## Find a component by task

Search the installed catalog from a development script. Discovery runs locally without a browser, network service or Agent Native runtime. Keep it out of your application bundle.

```js
import { searchDesignSystem } from "@agent-native/design-system-react/discovery";

const matches = searchDesignSystem("layer tree");
console.log(matches.map(({ path, exports }) => ({ path, exports })));
```

Search by task, symbol or module path. The default result is up to five ranked matches. Pass a positive integer as the second argument to change the limit. Compare `useWhen`, `avoidWhen` and `related` before choosing. Where available, read `composition`, `accessibility` and `host` for integration details.

For the full catalog, read `@agent-native/design-system-react/manifest.json`. It records the installed version, stylesheet and public module paths. Import runtime symbols from each record's `path` and use `import type` for names in `types`. There is no root barrel. Check the declarations for props and events.

## Set up a coding agent

The package includes a [coding skill](skills/agent-native-design-system/SKILL.md). Locate the installed skill from your project directory.

```sh
node -p 'require.resolve("@agent-native/design-system-react/skills/agent-native-design-system/SKILL.md")'
```

Point your agent at that file, or copy its containing directory into your agent's skills directory. Refresh copied skills when you upgrade. The skill covers public imports, theme boundaries, keyboard behavior and undoable edits.

### Use the installed documentation

Open `llms.txt` at the Storybook root or resolve `@agent-native/design-system-react/llms.txt` locally. Start with one linked guide, such as `@agent-native/design-system-react/components/input.md`. Each guide covers selection, usage, accessibility and the installed API. Read `llms-full.txt` only when indexing the complete library. The React package ships the CLI. Running the controls requires no agent tooling.

```sh
npm install -D typescript@6 @types/react@19 @types/react-dom@19 @modelcontextprotocol/sdk@^1.32.2
npx an-design doctor
npx an-design init --mcp
npx an-design search "edit multiple opacity values"
npx an-design recipe mixed-opacity
npx an-design validate src/Inspector.tsx
```

Run with Node 22.18 or later from the consumer project. The SDK is optional for non-MCP users. Validation requires TypeScript 5.6 or 6 and React types. `init` copies the current skill to `.agents/skills`. Choose `--claude` to use `.claude/skills`. The optional `--mcp` flag creates a project-local `.mcp.json`. Existing files with different content are preserved. For an existing server configuration add the following entry under `mcpServers` or use the equivalent stdio command in your host.

```json
{
  "design-system": {
    "command": "npx",
    "args": ["--no-install", "an-design", "mcp"]
  }
}
```

### From a design to working code

Keep the canonical part name (for example, `input-slot`), public symbol or exact Storybook title with the design artifact. Run `npx an-design resolve_design input-slot` to get the module, subparts, variant definitions and examples. This lookup works offline. It cannot infer identity from pixels or read a private design file.

Search results include `examples` with an ID and task description for each recipe that imports the matched module. The closest wording appears first. For example, a search for clip duration and undo points to `clip-editor`. Run `npx an-design recipe clip-editor` to see selection, preview, commit and history in one working editor.

Query `get_component` with an exported type name such as `Paint` to read its definition and referenced local data types. Import from the returned public path. Supporting types in the definition can be private. The `example` field contains a standalone TSX file.

Use `get_component` for declarations, `get_composition` for part relationships, `compare_components` with two comma-separated names, and `get_tokens` with a token fragment. Use `search_components` to find controls by task and `get_recipe` with `*` to list examples. Each MCP tool accepts one string named `query`. The server reads installed references and checks source snippets supplied to `validate_usage`. It accepts no workspace paths. Local CLI validation accepts explicit files and exits with 1 for errors and 2 for invocation failures. Review advice in context.

### Verify an edit

Tab into a compound field in a rendered editor. Capture both themes with your browser runner. Check selection, hover, overlay elevation and readable hierarchy against the corresponding Storybook example.

```ts
import {
  measureInterface,
  auditInterface,
} from "@agent-native/design-system-react/audit.js";

const fields = await page.evaluate(measureInterface);
const findings = auditInterface(fields);
```

Alternatively send `JSON.stringify(fields)` to `audit_interface`. Correct the reported field by index, focus it again and repeat the measurement. The checks cover input geometry and outlines. A clean result does not establish contrast, screen reader behavior or overall visual quality.

## Compatibility and support

- The design system maintainers own the public modules, named types, stylesheet and manifest. Every module in this preview can change before 1.0. Pin tested versions and read the package changelog when upgrading. Examples are copyable application code and have no runtime import path.
- Target React and React DOM 19, ESM, and browsers with CSS nesting, container queries and `@scope`. Use a deterministic appearance for hydration. Test each new host with its own resets, fonts, portals and direction. A client application supplies its own translations. FontPicker uses local choices unless you enable `googleFonts`.
- Moving from Toolkit, replace the module prefix `@agent-native/toolkit/ui/base-ui/` with `@agent-native/design-system-react/` only for names in the installed manifest. Migrate a complete themed subtree at a time. Replace Toolkit’s global styles with the scoped entry in an isolated host. App-level replacement providers stay in Toolkit.
- For v1, removing a documented symbol, prop, role token, event phase or manifest field requires a major version. Mark deprecations in types and release notes with a replacement for at least two minor releases and 90 days before removal. Urgent security fixes follow the [security policy](https://github.com/BuilderIO/agent-native/blob/main/SECURITY.md).
- Before proposing a new control, try composing the existing parts in a story. [Contributions](https://github.com/BuilderIO/agent-native/blob/main/CONTRIBUTING.md) should show the keyboard path, cancellation, localized labels, light and dark appearance, and a host-owned example. Test screen readers with real focus and open popups. Automated scans cover only part of that behavior.

## Develop in the monorepo

Build `@agent-native/design-system` first, then run `pnpm --filter @agent-native/design-system-react test`. The compiler emits the shared Base UI sources with portable class composition and no application replacement context. The consumer check resolves the stylesheet, imports each public module and renders a scoped control on the server.
