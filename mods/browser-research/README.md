# Browser Research Extension (Zen Firefox + Brave Chromium)

Shared Manifest V3 research extension built from one zero-dependency TypeScript source for Brave (Chromium) and Zen Browser (Firefox).

## Features

- **Research sidebar and fallback popup**: Native Chromium `side_panel` and Firefox/Zen `sidebar_action` (`ui/panel.html`), with a full fallback popup (`ui/popup.html`) and a one-click Sidebar button when supported.
- **Explicit selection Ask @Claude**: Capture highlighted text on click via `activeTab`, review or edit the exact payload (max 8,000 chars), opt in manually before including page title/URL or prior replies, and either copy to clipboard for Agent-Native Desktop or send via the opt-in local Claude Code connection.
- **Page annotations and threaded local replies**: Save quotes and notes locally in `storage.local`, add threaded local notes or pasted Desktop replies, highlight saved quotes on the active page on click, resolve/reopen, and delete cleanly.
- **Research workspaces with opt-in summaries**: Organize explicitly saved pages, notes, Q&As, and annotations into workspaces, check exact items to include in a summary request, copy or send the reviewed summary prompt, and copy workspaces as Markdown.
- **AI tab organization (chosen titles only)**: Choose tab titles via `activeTab`, manual entry, or an opt-in window tab title loader (all loaded tabs start unchecked). Only strict `[{ "key", "title" }]` JSON is ever included (never URLs or page contents). Proposed groups (`[{ "name", "keys" }]`) are strictly validated against the chosen-key allowlist and shown for user confirmation before any browser grouping occurs.

## Privacy and Permission Boundaries

Default MV3 `permissions`:

- Chromium (`dist/chromium`): `activeTab`, `scripting`, `storage`, `contextMenus`, `sidePanel`
- Firefox / Zen (`dist/firefox`): `activeTab`, `scripting`, `storage`, `contextMenus`

Optional opt-in `optional_permissions` (never requested on install or startup):

- `tabs`: requested only when clicking **Load window tabs (opt-in)** or applying confirmed tab groups
- `tabGroups`: requested only when clicking **Confirm & Apply Groups**
- `nativeMessaging`: requested only when clicking **Connect local Claude Code**

Guarantees:

- No `host_permissions`, no `content_scripts`, no `<all_urls>`, no `history`, `cookies`, `downloads`, `webRequest`, or external HTTP requests.
- No passive listeners (`tabs.onUpdated`, `tabs.onActivated`, `webNavigation`).
- No automatic sends from page content, selection captures, or context menu clicks.
- No native host probing unless the user explicitly clicks **Connect local Claude Code** (or **Check** once connected).
- Offline mode never fabricates AI replies; **Copy for Desktop** and local paste-back always remain available.

## Reproducible Build and Tests

Requires Node 24+ (zero package installs).

```bash
# Build both dist/chromium/ and dist/firefox/ + dist/build-manifest.json
node mods/browser-research/scripts/build.ts

# Run lightweight unit, privacy, provider, and build-reproducibility tests
node --test mods/browser-research/test/*.test.ts
```

`dist/` is gitignored and generated deterministically on demand. Two consecutive builds produce identical SHA-256 hashes across every emitted file.

## Loading in Browsers

### Brave / Chromium

1. Run `node mods/browser-research/scripts/build.ts`.
2. Open `brave://extensions` (or `chrome://extensions`) and enable **Developer mode**.
3. Click **Load unpacked** and select `mods/browser-research/dist/chromium`.
4. Click the toolbar icon (or press `Alt+Shift+R`) to open the side panel (or fallback popup).

Because `dist/chromium/manifest.json` includes a deterministic public SPKI `key`, Brave assigns the stable unpacked extension ID `gaocknboandaoednndglmedoojbmkobm`.

### Zen Browser / Firefox (Important Note on Signing)

1. Run `node mods/browser-research/scripts/build.ts`.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on...** and select `mods/browser-research/dist/firefox/manifest.json`.
4. Open the sidebar via the toolbar popup's **Sidebar** button or `Alt+Shift+R`.

Temporary add-ons disappear when Zen restarts. Permanent installation in release Firefox requires Mozilla signing.

## Optional local Claude Code connection

The extension works offline without a native host. To test the local connection, use Node 24 or newer and a trusted Claude Code executable. From the repository root, register the host in the native messaging directory for the chosen test browser.

```sh
node agent-native/browser-research-host/install.ts brave "/absolute/path/to/NativeMessagingHosts" "$(command -v claude)"
```

Use `zen` for the Firefox manifest. Native messaging registration can apply across profiles. The installer writes only a launcher and a manifest for the selected extension ID and refuses to replace existing files. Keep the checkout in place. To unregister, remove the two files it created, `com.agent_native.research` and `com.agent_native.research.json`.

Choose **Connect local Claude Code** in the extension. This requests permission to contact the host and checks for the executable without sending any text. Each confirmed request sends the reviewed text to Claude Code using its configured provider. The host uses an empty working directory with tools disabled. It never launches an interactive sign-in. If the CLI cannot answer, use **Copy for Desktop** and attach the reply manually.

See [the integration contract](INTEGRATION.md) for details.
