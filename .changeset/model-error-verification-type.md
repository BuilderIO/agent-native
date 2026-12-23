---
"@agent-native/core": patch
---

Model-call metrics now retain `email_verification_required` as a bounded `error.type` instead of `_OTHER`. This improves diagnosis but does not attribute the reported alerts to that error.
