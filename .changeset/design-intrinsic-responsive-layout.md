---
"@agent-native/toolkit": minor
"@agent-native/design-system": patch
"@agent-native/core": patch
---

Remove breakpoint authoring from the design inspector. `DesignSelectionProperties` no longer renders a Responsive rule section, `DesignLayerGeometry` drops its `responsive` field, `DesignPropertyInspector` drops the `responsive` section slot, and the design system drops the `responsive-rule` part and `--inspector-rule-width`. Core's Design action lists drop the retired breakpoint actions.
