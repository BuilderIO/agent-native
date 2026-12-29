# Simple Sidebar

Keep pinned chats in place as new messages arrive. Scan the sidebar for replies and open the conversation you want to continue.

## Behavior and checks

Keep chats in last-send order across projects: Pinned first, then Recents. See a provider logo left of each title. A running chat shows a spinner and a finished chat shows a check on the right, in place of its time. Other chats keep one short time (8m, 8h). Hover or focus a row to show Pin or Unpin just left of Settle. Rows show only the logo, title and status: pull request, terminal, issue, draft and subagent badges are hidden. Resting chat titles use balanced contrast (80% foreground, lifting to full contrast when active or hovered) with softer timestamps (60% foreground). Project folders are hidden.

## Source and adaptation

- `apps/web/src/components/Sidebar.tsx`
- `apps/web/src/components/settings/SidebarRowLayoutRow.tsx`
- `apps/web/src/components/sidebar/SidebarThreadRow.tsx`
- `apps/web/src/components/simpleSidebarOrder.test.ts`
- `apps/web/src/components/simpleSidebarOrder.ts`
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

Build with the host adapter. Check “Keep chats in order as agents finish.” in the running app, reopen the document or workspace and verify neighboring controls still work. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
