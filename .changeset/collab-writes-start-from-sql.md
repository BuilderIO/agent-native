---
"@agent-native/core": minor
---

Migration: call `applyText`, `applyJson`, `applyPatchOps`, `searchAndReplace` and `applyUpdate` after your database transaction commits. Inside one they now throw `CollabWriteInTransactionError` for ordinary documents (live copies keep refusing with `LiveCopyError`).

These writes are no longer silently skipped, or built on out-of-date content, when another server instance changed the document: each one locks the document's row, loads it, applies its change and saves before committing, so concurrent writers to the same document take turns. A write that waits more than five seconds for the lock throws `CollabWriteBusyError` without saving, and the collab HTTP routes answer it with a retryable 503.
