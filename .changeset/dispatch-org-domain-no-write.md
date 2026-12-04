---
"@agent-native/dispatch": patch
---

Return a typed `workspace_org_domain_unavailable` (409) no-write error when a workspace app embed session cannot resolve the organization domain, instead of a generic failure.
