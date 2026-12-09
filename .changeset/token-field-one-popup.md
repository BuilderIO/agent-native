---
"@agent-native/toolkit": minor
"@agent-native/design-system": minor
---

Menu, select, combobox and autocomplete popups default to the solid accent highlight, and row highlights no longer fade. Token fields and the font picker are comboboxes: the whole field opens one list, typing in the field filters it, and the chevron is decoration. Token lists no longer have a search field of their own, and `searchLabel` and `search` labels are removed. `FontWeightPicker` is a select that lists weights, then tokens under a heading with Detach first; its `weights` and `close` labels are removed. `FontPicker` lists tokens under a heading instead of a tab and drops the unused `fonts`, `close`, `search`, `sources`, `allFonts`, `googleFonts` and `inThisDesign` labels and the `close`, `sources`, `addFont` and `search` icons. The tabbed `font-picker-shell` module is removed.
