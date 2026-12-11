---
"@agent-native/core": patch
---

Keep photos, videos, documents, audio files, voice notes and captions on incoming Telegram messages instead of dropping the message. The agent gets the caption and a reference to the file (name or `file_id`, and type), not the file contents. A Telegram album now gets one agent turn with every file and its caption, instead of one turn per photo. The other updates of the album are closed in the same transaction that saves the merged message, so a retry keeps every file. Thread history keeps the file lines of the files sent with a message, so a photo sent without a caption is no longer saved as an empty message. Files that context hydration adds from the rest of the conversation, such as Slack channel history and pins, are not saved as the sender's.
