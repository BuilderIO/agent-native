---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Recover from expired OAuth refresh leases instead of permanently locking out connections, pass allowlisted `app_origin` on Builder OAuth authorize URLs, hide active Builder reconnect CTAs from non-admin members with clear admin guidance, remove composer overlap on the attached Builder setup banner, surface expired Builder.io grants under Connected in Settings › Integrations, prevent mounted sidebar brand links from double-prefixing in non-data routers and standalone headers, and hide Create organization on Builder-managed `*.builder.cloud` workspaces.
