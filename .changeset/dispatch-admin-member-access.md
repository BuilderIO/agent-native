---
"@agent-native/core": patch
"@agent-native/dispatch": patch
---

Keep Dispatch admin pages and shared key details away from organization members. Approvals, Audit and Operations show members an admin-access notice instead of admin controls. The approval policy and audit log actions refuse members with a 403, and the Dispatch overview and the agent's screen summary leave the approval policy out for members. The registered secrets list still tells a member that a workspace or Vault key is set, but no longer returns its last four characters or update time, and no longer offers them Rotate or Delete. The ad-hoc secrets list now shows members only their own keys, not workspace or Vault rows. Metrics hides the Workspace toggle from members and explains a workspace 403 instead of showing a generic error.
