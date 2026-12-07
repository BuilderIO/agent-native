---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Add the per-user `ask-before-reversible-writes` setting, off by default. The reversible-write approval rule (`reversibleWriteNeedsApproval`, `createReversibleWriteApprovalPolicy`) now asks only when it is on and no-approvals mode is off, instead of when `no-approvals` was turned on and then off again. The Agent settings Approvals tab gets an "Ask before agents change rows" switch for it, shown only in apps with an action that uses the rule (reported by the agent-chat capabilities route as `x-agent-native-ask-before-row-changes`) or while the setting is on.
