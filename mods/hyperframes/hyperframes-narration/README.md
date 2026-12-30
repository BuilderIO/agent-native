# Replace narration

Listen to a new take and update the audio and caption together.

## Behavior and checks

Open **Window > Narration**, select a cue, then choose an audio file. Play the original and the new take, edit the caption and select **Replace narration**. If the take runs past the next cue or the end of the composition, choose a shorter file. Undo restores the caption and audio together.

## Source and adaptation

- `packages/studio/src/components/StudioRightPanels.tsx`
- `packages/studio/src/components/dock/DockTab.tsx`
- `packages/studio/src/components/dock/Dock.test.tsx`
- `packages/studio/src/components/dock/panelRegistry.ts`
- `packages/studio/src/components/panels/LinkedNarrationPanel.tsx`
- `packages/studio/src/hooks/usePanelLayout.test.ts`
- `packages/studio/src/hooks/usePanelLayout.ts`
- `packages/studio/src/utils/linkedNarration.test.ts`
- `packages/studio/src/utils/linkedNarration.ts`
- `packages/studio/src/utils/studioHelpers.ts`
- `packages/studio/src/utils/studioUrlState.ts`

Start with the pinned hyperframes source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter. Check “Replace a caption and its audio together.” in the running app, reopen the document or workspace and verify neighboring controls still work. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
