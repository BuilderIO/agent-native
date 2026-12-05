---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Chat thread links now use `?agentThread=<id>`, exported as `AGENT_THREAD_QUERY_PARAM`, so an app's own `?thread=` or `?threadId=` (a Slack thread, a Mail conversation) no longer opens the agent sidebar or gets removed from the URL when you switch chats. Share links, failure reports and observability links write the new param. Chats with `threadUrlSync` keep their configured param and also accept `?agentThread=`. Older `?thread=` chat links open the app without selecting the thread.
