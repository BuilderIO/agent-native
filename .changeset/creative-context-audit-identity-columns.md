---
"@agent-native/creative-context": patch
---

Removing a member no longer fails in apps that mount Creative Context: its audit tables now declare how `actor_email` is handled.
