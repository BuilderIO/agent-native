---
"@agent-native/core": patch
---

Fix client navigation to a mounted workspace app's root landing on `/<app>/<app>/home`, and keep the router's `_routes` param out of the address. When the mount matches the home path (both `/home`), a full load now lands on `/home/home` instead of redirecting to itself.
