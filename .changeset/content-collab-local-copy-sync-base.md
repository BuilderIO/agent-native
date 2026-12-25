---
"@agent-native/toolkit": patch
---

Keep `useCollabReconcile` from stamping a cached browser local copy as synced before the server's collaborative state arrives, and export `isRemoteCollaborativeTransaction` so hosts can keep save bases aligned with the body actually shown in the editor.
