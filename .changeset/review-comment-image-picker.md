---
"@agent-native/toolkit": patch
---

Keep keyboard focus in the comment box when reviewers remove images. Discard unfinished uploads when a reviewer switches drafts, even if they return before the upload finishes.

Let apps save and restore the cursor or selected text when a reviewer reopens a draft.

Apps can pass each mention's position in the draft and use `mentionTracking="chips"` to receive one entry per visible mention in reading order. This keeps people and agents with the same display name distinct.

Apps can supply a mention menu and replace a recipient in place. Switching agents keeps the other mentions and the text of the draft.

Use the shared comment row for margin cards and discussion threads. Apps can supply their own author cards, menus, reactions and status updates.
