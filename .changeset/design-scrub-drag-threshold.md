---
"@agent-native/toolkit": patch
---

Scrub inputs no longer drop the first few pixels of a drag. The drag that crosses the jitter threshold now counts from the press point, so a pointer that moves 10px changes the value by 10px.
