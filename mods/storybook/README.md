# Storybook Store App

Connects to a user's running local Storybook server inside an isolated unprivileged Electron view (`apps/desktop/src/electron/DeveloperToolsApps.ts`).

## Security & Isolation

- Defaults to an honest "Connect to running Storybook" screen with a URL input when unconnected.
- Never runs `package.json` scripts, never spawns arbitrary local servers, and never scans or probes ports automatically.
- Connects only to the exact canonical loopback HTTP URL entered by the user (`http://localhost:<port>`, `http://127.0.0.1:<port>`, `http://[::1]:<port>`), excluding blocked host-shell ports, after confirming `/index.json`, `/stories.json`, or Storybook `/iframe.html` without following redirects.
- Loads the running Storybook in a fresh ephemeral non-persistent session (`sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, `webviewTag: false`, zero preload) locked strictly to that loopback origin.

## Independent Reversible Mods

- `story-jump` - Adds a Quick Story Jump selector to the connected Storybook top bar populated from the verified local `/index.json` or `/stories.json` index.
- `viewport-bar` - Adds 390px mobile, 768px tablet, and full-width viewport controls to the connected Storybook toolbar by constraining the isolated target view bounds, and a Check fit button that reports horizontal overflow at each width, then restores the original width.

## Files

- `source.json` - Store app metadata and isolation invariants.
- `ui/` - Minimal authenticated loopback Connect screen and connected toolbar (HTML/CSS/JS, strict CSP).
- `starter-stories/` - Real CSF3 TypeScript starter story files (`Button.stories.tsx`, `Card.stories.tsx`) ready to copy into a project.
