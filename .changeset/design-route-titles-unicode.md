---
"@agent-native/core": patch
---

`agent-native design` titles discovered routes word by word with Unicode-aware capitalization, so a route such as `über-uns` is titled "Über Uns" instead of "üBer Uns", and a decomposed accent (`e\u0301lan`) stays one word.
