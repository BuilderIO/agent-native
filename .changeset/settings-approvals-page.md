---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Settings gets an Agent › Approvals page with the No approvals switch and, in apps with an action that uses it, the Ask before agents change rows switch. Before this, only `AgentTabsPage`'s Approvals tab showed them, and first-party apps don't mount it, so neither switch could be changed from their UI. The page id is `approvals`, and legacy `#approvals` links open it.
