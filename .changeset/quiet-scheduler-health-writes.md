---
"@agent-native/core": patch
---

Scheduler lease and health writes are now single upserts, and workspace MCP server loading checks that the Dispatch resource tables exist before querying them. Apps without Dispatch and apps starting several isolates at once no longer fill the Postgres error log with duplicate key and missing relation errors on every start.
