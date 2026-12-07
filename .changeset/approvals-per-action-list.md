---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Settings has an Approvals page again, in the Agent group (`/settings/approvals`; old `/agent#approvals` links land there). The redesigned Settings had dropped the Agent page's Approvals tab, so the No approvals switch could not be reached. The page now also lists the actions the app's own agent can ask about before running, each with its plain name, what it does, and whether it asks. A switch on each row sets or undoes the same "Always allow" the approval card saves. Actions declared with `allowPersistentApproval: false` show as locked, and their switch stays on. No approvals no longer skips their approval, in the app's agent or over MCP, and the page says which actions it covers. A new `list-tool-approval-policies` action, callable only from the app's own signed-in page, backs the list.
