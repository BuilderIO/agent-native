---
"@agent-native/toolkit": patch
---

A `Dialog` or `AlertDialog` that mounts closed and has never been open no longer scans the page for open layers. Pages that mount many closed dialogs, such as a Content table with menus and pickers in every row, no longer freeze for a moment each time such a table appears.
