# Compress multiple images

Compare a set of photos and save the finished JPEGs together.

## Behavior and checks

Compress multiple images one at a time. Open a photo in Compare, show original and JPEG sizes, and save the finished JPEGs together in one ZIP or individually. Keep duplicate names distinct. Preserve successful results after a failure, returning from Compare, or undoing a removal. Leave originals and the single-image editor untouched.

## Source and adaptation

- `src/client/initial-app/App/index.tsx`
- `src/client/lazy-app/Batch/archive.ts`
- `src/client/lazy-app/Batch/index.tsx`
- `src/client/lazy-app/Batch/rows.ts`
- `src/client/lazy-app/Batch/style.css`
- `src/client/lazy-app/Compress/index.tsx`
- `src/shared/prerendered-app/Intro/index.tsx`

Start with the pinned squoosh source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter. Check “Compare a set of photos and save the finished JPEGs together.” in the running app, reopen the document or workspace and verify neighboring controls still work. Compare the staged diff before accepting it. Discard a failed preview. Use Undo to restore the previous edition and verify its behavior and saved content.
