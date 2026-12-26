---
"@agent-native/mod": patch
"an-mod": patch
---

Prune unreferenced compiled launch copies when the last mod is removed, preserving any launch copy used by a running app or another install, and state in the remove output that the app itself stays installed.
