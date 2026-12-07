---
"@agent-native/dispatch": patch
---

Add the shared pieces for the Dispatch MVP shell: `AppMark` (an app's tinted tile in five sizes), `buildAppGroups` (Pinned, workspace and Agent-Native hosted groups with empty reasons, one source for every surface), and `useChatAppMarks` / `recordChatAppMark` for the app a chat shows as its icon. `dispatch.css` gains `bg-dispatch-hover`-style utilities for the new theme tokens and a `.dispatch-shell` scope with 13px base type and 1.25 icon strokes.

Chat-first Dispatch gets its own sidebar: a search field that filters chats and apps, Chats and Apps sections that fold, chat rows with each chat's app mark, run and unread state and a right-click menu (pin, rename, copy, watch, archive, delete), app groups with pins, and a 56px rail when collapsed.
