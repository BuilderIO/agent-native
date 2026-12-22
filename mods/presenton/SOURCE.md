# Presenton source

Presenton in the Store is an unofficial local build of the open-source
[Presenton](https://github.com/presenton/presenton) AI presentation generator. It is
not made, endorsed or supported by the Presenton maintainers. "Presenton" is the name
of that project and is used here only to identify the software.

Presenton is licensed under the Apache License 2.0 (the `LICENSE` file in this folder,
copied from the pinned revision). The base patch and reviewed mods in this folder are
licensed under the Apache License 2.0 as well. They change files under
`servers/nextjs/` (the editable frontend) only; the FastAPI backend is pinned and built
once, never edited by Store mods.

- Upstream app: https://github.com/presenton/presenton
- Pinned release: `v0.9.13-beta`
- Pinned revision: `604acf2e385e436367ee8179f1a7d47de44394ad`
- Base patch: `001-local.patch` (frontend only)
- Optional mods
  - [Flag overflow](presenton-flag-overflow/README.md) checks slides for clipped content without editing the deck.
  - Deck feedback (`presenton-comments/changes.patch`): adds an Ask button in the slide editor's
    comment affordance that shows the exact slide context before anything is sent, then
    asks one of your local agents about only that slide through the launcher's editor
    bridge. It shows what will be sent before you press Ask, sends nothing until you do,
    and shows the reply on that same comment. No LLM key is involved in this path.

Agent-Native does not redistribute a prebuilt Presenton. Get fetches the pinned upstream
revision, applies `001-local.patch`, builds the Next.js frontend on your computer, and
provisions a pinned, hash-verified `uv` plus a `uv`-managed CPython 3.11 to install the
FastAPI backend from the pinned `uv.lock`. The editable frontend source stays on disk so
you can add, remove or roll back mods; the backend is pinned and rebuilt only on a
version change.

## Architecture (two local loopback processes, no network at runtime)

Presenton is a full-stack app, not a static bundle. It runs as two managed loopback
processes supervised by `apps/desktop/src/electron/PresentonRuntime.ts`:

- Next.js 16 `output: "standalone"` frontend (`node dist/server.js`). Next's own
  middleware reverse-proxies `/api/*` to the backend, so the guest frame talks to a
  single origin.
- FastAPI backend (`<venv>/bin/python server.py --port <loopback>`), SQLite only.

Both are bound to `127.0.0.1` on random high ports and gated by upstream's own desktop
auth (`PRESENTON_ELECTRON` + a >=32-char `PRESENTON_DESKTOP_TOKEN` + a host/origin
allowlist), so no account and no user profile are created. The runtime injects the
desktop token when forwarding the launcher-authorized frame's requests; the browser
never holds the secret. Telemetry (mixpanel, Next telemetry), the community /
`presenton_oauth` / `webhook` routers and remote image hosts are turned off in
`001-local.patch`, and the stack runs with `HF_HUB_OFFLINE=1`. Model weights
(FastEmbed ONNX, spaCy `en_core_web_sm`, Qdrant BM25) and any export runtime are fetched
once at Get time, pinned, and never contacted again.

Presenton's hosted "Presenton Cloud" provider, paid image/LLM providers and remote
exports are not included and are never contacted. Generating a deck from a prompt needs
a provider you configure; creating and editing a deck by hand needs none.

## What `001-local.patch` changes (frontend only)

- Points Next.js type imports at production output so builds leave the source unchanged.
- Runs in single-user desktop mode (upstream `PRESENTON_ELECTRON` path): no account, no
  onboarding, same-origin API through Next's middleware proxy.
- Turns off mixpanel and Next telemetry, removes remote image hosts, and disables the
  community, Presenton OAuth and webhook surfaces.
- Leaves a mount point in the slide editor where reviewed mods can add controls (the
  `Ask @Claude on a slide` comment affordance), and keeps writable caches out of the
  served bundle.

## Pinned toolchain

- `uv` 0.9.7 (`uv-aarch64-apple-darwin`, sha256
  `35572b9619fc14d67fc1cd72582c3cfc5c9c66d97f310192e04f26fb3fe96005`; the x64 build's
  hash must be filled before shipping Intel).
- CPython 3.11 managed by `uv` (the backend requires `>=3.11,<3.12`).
- Node 24 (the launcher's pinned build) for the standalone frontend server.

## Measured footprint (arm64, pinned revision)

- Frontend build: `npm ci --ignore-scripts` 778 packages; `next build` with
  `PRESENTON_ELECTRON_BUILD=true`. Assembled dist about 245 MB (standalone + static +
  public), 0 symlinks.
- Backend: `.venv` about 481 MB + CPython about 59 MB; model caches about 151 MB.
- Total installed about 1.0-1.3 GB. The `uv` download cache (about 490 MB) is transient
  and pruned after the sync.
