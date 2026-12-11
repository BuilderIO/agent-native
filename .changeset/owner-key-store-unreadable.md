---
"@agent-native/core": patch
---

Chat and A2A runs now report an unreadable credential store as a credential-store error instead of treating the owner's provider key as missing and falling back to the host key.
