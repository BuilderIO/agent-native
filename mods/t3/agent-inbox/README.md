# Inbox

See questions and approvals waiting for you across projects. Open a request to respond in its original chat.

## Behavior and checks

Inbox appears at the top of the sidebar, above Pinned and Recents. Empty sections stay hidden. Settled chats stay out of Inbox, even when a request is still pending. Questions, approvals and plans appear in one-line rows. Each chat appears once while it waits, even if pinned, and goes back to Pinned when you answer. Open a row to answer or review in the chat. Hover over its title for the full request. Clear hides only that request. Show brings cleared requests back. Nothing is approved for you. The Inbox disappears when there are no pending requests.

## Source and adaptation

- `apps/web/src/components/Sidebar.tsx`
- `apps/web/src/components/Sidebar.browser.test.tsx`
- `apps/web/src/components/sidebar/SidebarListMarkers.tsx`
- `apps/web/src/components/sidebar/SidebarInbox.tsx`
- `apps/web/src/components/sidebar/inbox.logic.test.ts`
- `apps/web/src/components/sidebar/inbox.logic.ts`
- `apps/web/src/i18n/translations/de.json`
- `apps/web/src/i18n/translations/en.json`
- `apps/web/src/i18n/translations/es.json`
- `apps/web/src/i18n/translations/fr.json`
- `apps/web/src/i18n/translations/ja.json`
- `apps/web/src/i18n/translations/ko.json`
- `apps/web/src/i18n/translations/pl.json`
- `apps/web/src/i18n/translations/pt-BR.json`
- `apps/web/src/i18n/translations/ru.json`
- `apps/web/src/i18n/translations/sv.json`
- `apps/web/src/i18n/translations/zh.json`

Start with the pinned t3 source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter. Check the order with and without Simple Sidebar. Pin two chats and leave one waiting for approval. The waiting chat should appear once in Inbox, above the remaining pin and recent chats. Answer it and check that it returns to Pinned. Unpin both and check that the heading disappears. Check that a lone pending request still appears. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
