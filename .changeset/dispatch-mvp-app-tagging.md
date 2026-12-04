---
"@agent-native/toolkit": patch
"@agent-native/dispatch": patch
---

Let a chat host shape @ mentions without changing the default for other apps. `AgentChatHome` and the agent panel take `composerMentionItems`, `composerIncludeDefaultMentionSearch` and `composerMentionPopoverOptions` (host sections first, a row cap per section, move / tag / close key hints, a fixed width, `matchItems` to rank the host's items for a query, and `hideDefaultItem` to drop default-search items the host already lists); `renderMentionMedia` draws mention icons in the popover, composer chips and sent messages; and `userMessageMentionPlacement: "above"` moves a sent message's mentions into a chip row above its text, with `renderUserMessageMentions` to replace that row. Chat titles leave out app tags (`@[Name|app:<id>]`), or use the app names when a message is only tags. Dispatch uses these to tag apps with @: Apps is the first @ section, ranked by names starting with the query and then names holding its letters in order, tagged apps and the apps the reply used show as chips on the sent message, the first tagged app becomes the chat's icon, and the agent reads a tag as the user referring to that app.

The @ and / popovers pick their side once when they open, from their max height (above the composer when it fits, else below it), so results arriving while open no longer flip them across the composer. With a fixed `width`, the @ popover starts at the @ character, clamped to the viewport. Dispatch hides a Connected Agents row when the same app is already in the Apps list.
