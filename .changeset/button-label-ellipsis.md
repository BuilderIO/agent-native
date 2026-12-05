---
"@agent-native/design-system": patch
"@agent-native/toolkit": patch
---

Make a Button, Toggle or Toolbar button whose label is wider than the control ellipsize the label inside the control's padding, instead of the text running into the border. Text children are wrapped in a `.button-label` element, the control stops growing past its container, and labels that fit render unchanged.
