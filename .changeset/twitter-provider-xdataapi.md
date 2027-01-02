---
"@agent-native/core": patch
---

The Twitter/X provider in the provider API catalog now calls xdataapi.io (`https://api.xdataapi.io`), since TwitterAPI.io stopped its API on 2026-12-19. It sends the key saved as `XDATAAPI_API_KEY` in its `X-API-Key` header, and key placeholders for `XDATAAPI_API_KEY` go only to `https://api.xdataapi.io`. `TWITTER_BEARER_TOKEN` is no longer a provider key, so a saved TwitterAPI.io key is never sent to the new host.
