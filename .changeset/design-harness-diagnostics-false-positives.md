---
"@agent-native/core": patch
---

Behavior change: `collectPageDiagnostics` from `@agent-native/core/design-harness` drops several false positives and catches one missed overflow, matching the ai-services port of the checker:

- Clipped text skips deliberate truncation on the axis it truncates (`text-overflow: ellipsis` horizontally, `-webkit-line-clamp` vertically), screen-reader-only text (a clipping box of a pixel or less, or a non-`auto` `clip`), and text wholly outside its clipping box, such as a closed drawer. Text cut partway is still reported.
- Overflow skips elements parked wholly outside an `overflow-x: hidden` or `clip` ancestor, and judges container overflow from the parent's `overflow-x` alone, so a vertical scroller that hides horizontal overflow now reports children cut off sideways.
- Viewport overflow is measured against `document.documentElement.clientWidth`, so content as wide as `100vw` beside a classic scrollbar is reported.
- Off-screen text is judged in document coordinates, so a scrolled page no longer reports text above the fold.
- Text a pixel or less across is not checked for contrast, and text laid over an image, video, canvas, iframe, top-level SVG or background image outside its ancestors, and not covered by an opaque background around the text, is listed in `unmeasuredContrastText` with reason `background-image` instead of being measured against the wrong color.
