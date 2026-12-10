---
"@agent-native/core": patch
---

Agent discovery reads every connected agent manifest in one database query instead of one list per owner and prefix plus one read per manifest, so agent chat turns spend far fewer round trips on the `resources` table.
