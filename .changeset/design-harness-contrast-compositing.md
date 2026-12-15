---
"@agent-native/core": patch
---

Behavior change: `collectPageDiagnostics` from `@agent-native/core/design-harness` now measures contrast the way the page actually paints it, so Design reports contrast findings it missed before. Translucent text and backgrounds, and CSS `opacity` on the element or its ancestors, are composited down the ancestor chain instead of being read as opaque, and colors in any CSS color space (such as `oklch()` and `color()`) are measured instead of skipped. Text with a background image or gradient showing through, or with a color the browser cannot resolve, is no longer measured against a guessed color or silently dropped: it is listed in the new `unmeasuredContrastText` result field with its reason. `foreground` and `background` in each finding now hold the composited `rgb()` colors.
