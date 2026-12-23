# Code window

Choose Code window, paste your code and pick a language. Double-click the block to edit it again.

## Behavior and checks

Add a Code Window tool to the board. Let me paste real code, choose a language, show syntax colors, toggle the three traffic lights, resize the window and double-click to edit. Preserve indentation and the original string. Use stock-readable shapes and bound text. Verify undo, saving and reopening in both editions and vector SVG export with readable code.

Choose a dark code window, then switch the board between light and dark with Fixed Dark Mode installed. The panel stays dark and the syntax stays readable while ordinary shapes follow the board. Repeat with a light code window and check both PNG and SVG exports in each theme. Reopen the drawing and verify that switching the board theme left the code, colors and text binding intact.

Rename fetchUser to fetchProfile with the desktop editor command. Check that the code stays below the title and window controls. Resize the window narrow and wide, shorten it until it fits the code, then double-click to edit. The text should remain readable on both board themes. Check Undo, Redo and reopen. Draw a few shapes, then choose Code window. The new window lands in clear space in the view without covering or moving them, keeps clear of the left properties palette that opens when it is selected, shrinks to fit a narrow view, and goes below the drawing when the view is full. The source tests are in `packages/excalidraw/tests/codeWindow.test.tsx`.

## Source and adaptation

- `packages/excalidraw/actions/actionCodeWindow.tsx`
- `packages/excalidraw/actions/index.ts`
- `packages/excalidraw/actions/types.ts`
- `packages/excalidraw/components/Actions.tsx`
- `packages/excalidraw/components/App.tsx`
- `packages/excalidraw/element/codeWindow.ts`
- `packages/excalidraw/element/textElement.ts`
- `packages/excalidraw/locales/en.json`
- `packages/excalidraw/renderer/renderElement.ts`
- `packages/excalidraw/renderer/staticSvgScene.ts`

Start with the pinned excalidraw source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter. Check “Draw code with syntax highlighting.” in the running app, reopen the document or workspace and verify neighboring controls still work. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
