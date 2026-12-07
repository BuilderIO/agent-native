---
"@agent-native/design-system": patch
"@agent-native/toolkit": patch
---

A comment pin now grows into its preview on hover instead of opening a second card beside it. The pin's own frame gets bigger, up and to the right from its square bottom-left corner, with the avatars riding the top of the frame and the first comment and reply count uncovered below them. `CommentPin` takes `peeking`, which keeps the pin as an invisible hit target over its open preview so it can still be clicked and dragged. In a pin's avatar stack, the first author now sits on top.
