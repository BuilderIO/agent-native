---
"@agent-native/core": patch
---

Fix client navigation to a mounted workspace app's root landing on `/<app>/<app>/home`, and keep the router's `_routes` param out of the address.
