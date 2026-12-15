---
"@agent-native/core": patch
---

Google Sheets requests now use only the caller's own Sheets connection, so one member's connection no longer writes other members' exports into their Drive. Workspace connection providers can mark their OAuth as owner-bound with `ownerBoundOAuth`.
