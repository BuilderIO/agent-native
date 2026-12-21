---
"@agent-native/core": patch
"@agent-native/dispatch": patch
---

Keep Dispatch admin pages and shared key details away from organization members. Approvals, Audit and Operations show members an admin-access notice instead of admin controls, and the approval policy and audit log actions refuse members with a 403. The registered secrets list still tells a member that a workspace or Vault key is set, but no longer returns its last four characters or update time, and no longer offers them Rotate or Delete. Metrics hides the Workspace toggle from members and explains a workspace 403 instead of showing a generic error.
