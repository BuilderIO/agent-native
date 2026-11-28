---
"@agent-native/core": patch
---

Route authenticated MCP embed sessions targeting `/` directly to the app's configured home path (e.g. `/home`) so transplanted Claude Web embeds do not load the public sign-in page and trigger a `window.location.replace` blocked by `frame-src blob: data:`, and omit `Authorization` / `X-Agent-Native-Embed-Target` headers on static `/assets/*` fetches so CDN-served JS/CSS bundles do not fail CORS preflights.
