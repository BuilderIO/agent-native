---
"@agent-native/toolkit": patch
---

ColorPicker now holds, edits and reports authored colors outside sRGB: Display P3 and OKLCH values keep their digits and are reported as CSS, with a note on the new color for where it falls back. Adds `opaque`, `beforeArea`, `areaOverlay`, `onCancel`, `onRestorePrevious`, `newUnresolved`, `previousUnresolved`, `onTooltipEscape` and `outputFormats`.
