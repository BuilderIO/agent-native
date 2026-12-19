---
"@agent-native/core": patch
"@agent-native/toolkit": patch
---

Review resources can reject a comment or edit when an image fails validation. Readers can see Builder CDN images without configuring uploads. Public comments hide original filenames when they hide the author's identity. Apps can use `sanitizeReviewCommentMetadata` for comment lists and `normalizeReviewImageAttachment` to compare retries with stored images.

The toolkit exports `ReviewCommentAttachmentStrip` so players can display the same image links as a review comment.

`ReviewReactionBar` can show counts starting at one and accepts custom styles for its buttons.
