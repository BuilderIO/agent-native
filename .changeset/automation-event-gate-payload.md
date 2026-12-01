---
"@agent-native/core": patch
---

An app's automation event gate (`setAutomationEventGate`) now also receives the queued event's `eventName` and `payload`, so it can decide from the event itself, such as which record or collection it names. Gates that read only `automationId`, `orgId` and `eventOwner` keep working.
