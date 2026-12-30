---
"@agent-native/core": patch
---

Fold the Design app's art direction into the synced `frontend-design` skill: who decides the look (brand, then a style preset, then a chosen direction), defaults to refuse, a type scale per product mode, contrast pairs, and imagery. The Builder Code starter's skill and `DESIGN.md` now defer to `ChooseDesignStyle` when it is offered.

The Builder Code starter now applies its palette to the Base UI parts itself: an `app-palette` Vite plugin regenerates `app/tokens/palette.css` from the shadcn values in `app/global.css`, with the toolkit's full brand, gray and status scales, `--primary-foreground` as the solid label, and the part radius scale following `--radius`. Workspace linking keeps the starter's own `frontend-design` skill instead of replacing it with the shared copy.
