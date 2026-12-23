# Agent mentions

Press C, click a slide element or drag over a region, then type @ in the comment or a reply. Choose a connected assistant with the pointer or arrow keys and Enter. Post to send your question. The answer stays beside the selection. Close the thread to see the comment count again.

## Source and adaptation

Use Open Slide's existing comment picker, local threads and Desktop assistant bridge. Only explicit mentions in newly posted text should send a request. Include the deck title, slide number, selected text and, for a reply, the original comment. Keep assistant handles intact and skip ambiguous recipients.

## Verify and undo

Apply `changes.patch` after `001-local.patch` at the pinned revision. Check ordinary comments stay local, tag both assistants and verify replies stay on their own pins after reopening. Roll back the mod to remove the picker and keep saved comments.
