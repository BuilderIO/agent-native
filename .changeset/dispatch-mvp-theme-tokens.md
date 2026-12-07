---
"@agent-native/design-system": patch
---

Give the Dispatch theme the MVP dark palette (`#222` background, `#2a2a2a` sidebar and surfaces, `#1a70eb` primary and ring) and add Dispatch-only tokens: `--dispatch-faint`, `--dispatch-side-icon`, `--dispatch-icon`, `--dispatch-icon-strong` and `--dispatch-working` in the token files, plus the translucent `--dispatch-hover` and `--dispatch-selected` fills, which follow the foreground in both appearances. Other themes reset the new names, so a nested theme starts clean.
