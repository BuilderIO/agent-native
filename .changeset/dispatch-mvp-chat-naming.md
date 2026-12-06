---
"@agent-native/core": patch
"@agent-native/dispatch": patch
---

Add `useChatTitleGenerations` to `@agent-native/core/client/agent-chat`: the chats this page is asking the AI to name, and each generated title for a few seconds after it arrives, so a chat list can show a naming state and the new title before its next refresh. Chat-first Dispatch uses it: a new chat reads "New chat" in the faint color with a soft shimmer, in the sidebar and the chat header, until its title fades in (no shimmer with reduced motion). The chat header shows the chat's title as the sidebar does and gains New chat just before Close chat, which starts a new chat in place and keeps the open app; a chat started beside an app shows that app as its icon from the first message.
