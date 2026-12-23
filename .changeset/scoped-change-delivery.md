---
"@agent-native/core": patch
---

Allow non-shareable organization resources to register a tenant-bound read policy for change-event delivery, evaluated in the viewer's isolated request context. Custom delivery is unavailable with the hosted realtime gateway until it can securely verify event tenant identity.
