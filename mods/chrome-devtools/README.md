# Chrome DevTools Store App

Isolated local page inspector reusing the Chromium DevTools UI shipped inside Electron (`apps/desktop/src/electron/DeveloperToolsApps.ts`).

## Security & Isolation

- Reuses Electron's built-in Chromium DevTools frontend (`devtools://devtools/...`) via in-process `setDevToolsWebContents` (in-tab split) or `openDevTools` (fresh isolated `BrowserWindow`).
- Never opens a `--remote-debugging-port` or TCP debugging endpoint.
- Never attaches to unrelated apps, personal browser profiles, or the Agent-Native host shell.
- Accepts only explicit user-entered canonical loopback HTTP URLs (`http://localhost:<port>`, `http://127.0.0.1:<port>`, `http://[::1]:<port>`) outside blocked host-shell ports.
- Runs both the inspected page and DevTools frontend in fresh ephemeral non-persistent sessions (`sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, `webviewTag: false`, zero preload) with strict navigation, redirect, popup, permission, and download guards.

## Independent Reversible Mods

- `responsive-bar` - Adds 390px mobile, 768px tablet, and full-width viewport controls to the connected DevTools toolbar by constraining the isolated target view bounds, and a Check fit button that reports horizontal overflow at each width, then restores the original width.
- `quick-ports` - Adds one-click local framework port presets (`Vite :5173`, `Next :3000`, `Astro :4321`, `Storybook :6006`) on the Connect card without port scanning.

## Files

- `source.json` - Store app metadata and isolation invariants.
- `ui/` - Minimal authenticated loopback Connect screen and connected toolbar (HTML/CSS/JS, strict CSP).
