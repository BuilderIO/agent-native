---
"@agent-native/core": patch
---

Mark invalid, expired, or revoked embed credentials on action-route 401 responses with `x-agent-native-embed-session-invalid: 1`, and have top-level non-embed tabs drop the refused embed token and retry the request once without it so stale `__an_embed_token` URLs no longer break signed-in tabs.
