---
"@agent-native/toolkit": minor
"@agent-native/design-system": minor
---

Close the shared-control gaps the Design inspector was working around. `PropertyNumber` reads typed text as math (`10+5`, and `+10`, `-5`, `*2`, `/2` against the previous value) through a new `expressions` prop, shows a `null` value as its placeholder, hands relative edits on a mixed value to `onRelativeEdit`, and takes `textValue`, `onTextCommit`, `onDraftChange`, `onKeyDown`, `inputProps`, `apiRef`, `steppers` and `bare`; its edits report `source` and `altKey` when `expressions` is set. `NumberField` takes `inputValue`, and `cancelActiveNumberFieldScrubs` cancels every scrub in progress. `Input` gains an unframed `ghost` variant. `AlignmentPicker` takes `mixed` and selects no cell. `SegmentedControl` takes a `null` value, `allowReselect` and `clearable`. `PopoverPopup` takes `padding` and `width`. A new `FloatingPanel` part draws a bare raised panel for floating bars.
