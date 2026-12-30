---
"@agent-native/core": patch
---

`chooseDesignStyle` no longer ignores the requested tone when a layout has no preset for it. It now uses the closest tone the layout has, from the new `nearestTones` ranking, instead of the layout's first preset. The new `resolveDesignStyle` returns the same style with the tone it used and a `fallback` field when the requested tone had no preset.
