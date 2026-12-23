# Fixed Dark Mode

Follow Desktop’s theme with a true black canvas, keep images true to color, and show matching hex values in the color picker.

## Behavior and checks

Follow the host color scheme in the embedded editor. Flip the board with invert(100%) hue-rotate(180deg) so white becomes true black and images stay un-inverted. In dark mode the color picker hex input shows and accepts the displayed color. Preserve saved colors and exports.

## Source and adaptation

- `excalidraw-app/useHandleAppTheme.ts`
- `packages/excalidraw/components/ColorPicker/ColorInput.tsx`
- `packages/excalidraw/constants.ts`
- `packages/excalidraw/css/styles.scss`
- `packages/excalidraw/css/theme.scss`
- `packages/excalidraw/darkModeColor.ts`
- `packages/excalidraw/renderer/renderElement.ts`

Start with the pinned excalidraw source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter. Switch a white board to dark mode and verify that the background is black and a placed photo retains its colors. Enter a hex value in the picker and check that the swatch matches. Reopen the document and confirm that switching back to light mode preserves the stored colors and export. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
