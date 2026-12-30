# Browser Element Picker

Open the browser beside a T3 chat and select an element on the page. Its name appears in the composer so you can describe the change you want before sending.

## Behavior and checks

Select an element in the browser to attach it to your message as a removable chip. Its React source location is included when available.

## Source and adaptation

- `apps/web/src/browser/GuestElementPicker.browser.test.tsx`
- `apps/web/src/browser/GuestHostedBrowserSurface.tsx`
- `apps/web/src/browser/guestPreviewBridge.test.ts`
- `apps/web/src/browser/guestPreviewBridge.ts`
- `apps/web/src/browser/previewRuntime.ts`
- `apps/web/src/browser/webviewElementPicker.ts`
- `apps/web/src/components/ChatView.tsx`
- `apps/web/src/components/chat/ChatComposer.tsx`
- `apps/web/src/components/chat/ComposerPickedElementsRow.tsx`
- `apps/web/src/components/chat/useComposerSend.ts`
- `apps/web/src/components/preview/PreviewChromeRow.tsx`
- `apps/web/src/components/preview/PreviewView.tsx`

Start with the pinned t3 source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter. Check “Attach page elements to chat.” in the running app, reopen the document or workspace and verify neighboring controls still work. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
