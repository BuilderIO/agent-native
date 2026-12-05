---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Chat thread links now write `?agentThread=<id>`, exported as `AGENT_THREAD_QUERY_PARAM`. Share links, failure reports and observability links use it. Legacy `?thread=` and `?threadId=` chat links still open their thread, unless the app lists that param in the new `appQueryParams` config: an app that uses `thread` for its own state (a Slack thread, a Mail conversation) sets `appQueryParams: ["thread"]` and keeps its param, without the agent sidebar opening or the param being removed when you switch chats. Chats with `threadUrlSync` keep their configured param and also accept `?agentThread=`.
