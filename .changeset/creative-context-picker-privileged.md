---
"@agent-native/creative-context": patch
---

`get-google-picker-session` hands the caller a Google access token, so it now refuses identities every visitor shares, such as the `AUTH_DISABLED` identity outside local development.
