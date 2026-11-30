---
"@agent-native/core": patch
---

Speed up client-side route navigation by preloading route JS and CSS modules aggressively without blocking initial render: emit low-priority `modulepreload` links immediately on non-WebKit browsers (keeping WebKit's unused-preload hold), warm near-viewport links (`300px` margin), warm on `pointerdown` and `[data-an-prefetch-href]`, trickle-warm interactive manifest routes during browser idle, export `warmRoute`, and enable viewport warmup by default for workspace child apps with strict basename scoping.
