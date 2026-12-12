---
"@agent-native/toolkit": patch
---

A class change on any element no longer makes the browser restyle that element's whole subtree. The typography plugin's `not-prose` test is now a class selector, and the diagram rules that styled what sits inside a box or pill render with each diagram. A click on the text inside a block's button also stays with the button, so it no longer selects the whole block and focuses the editor.
