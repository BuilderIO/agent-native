---
"@agent-native/toolkit": patch
---

Keep `AppSidebar` router links from double-prefixing a mounted app's base path: a `brandHref` or item link built with `appPath(...)` (for example `/team-pulse/home`) now navigates to `/team-pulse/home` instead of `/team-pulse/team-pulse/home`.
