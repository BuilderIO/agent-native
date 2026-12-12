---
"@agent-native/core": patch
---

When a messaging request such as a Slack mention stalls, say in its thread that the agent is trying again, and after a second stall say that it stopped. Before, the request could end with no reply. A retry is also now told what the earlier attempt already did, so it doesn't repeat finished work.
