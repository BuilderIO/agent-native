---
"@agent-native/toolkit": patch
---

`normalizeScrubNumber` takes an opt-in `roundTies: "away"` that rounds ties as a person reads them: 1.005 commits as 1.01 at two decimals and negative values mirror positive ones. Without it rounding stays `Math.round`. The Base UI layout properties set it.
