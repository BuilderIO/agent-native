# Fixed Dark Mode

Follow Desktop’s theme with a true black canvas, keep images true to color, and show matching hex values in the color picker.

## Behavior and checks

Follow the host color scheme in the embedded editor. Flip the board with invert(100%) hue-rotate(180deg) so white becomes true black and images stay un-inverted. In dark mode the color picker hex input shows and accepts the displayed color, whether it is typed as a short or long hex code, a hex code with alpha, a color name or transparent. The dark canvas cannot show the most saturated colors, such as pure red, so the field shows the nearest one after you leave it. Preserve saved colors and light exports; a dark PNG export now has a true black background.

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

Build with the host adapter. Switch a white board to dark mode and verify that the background is black and a placed photo retains its colors. Type #f00, red, #f008, #ff0000 and transparent in the picker and check that the canvas matches the value the field shows after you leave it. Reopen the document and confirm that switching back to light mode preserves the stored colors and export. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
