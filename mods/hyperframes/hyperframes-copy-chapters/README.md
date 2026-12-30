# Copy chapters

Right-click the timeline ruler or the scrubber below the video and choose **Copy chapters**. Check the list, choose **Copy**, then paste it into your video description. Use **Close** or Escape to dismiss the list.

Studio supplies the chapter boundaries and names. The list starts at 0:00 Intro and keeps the first chapter in each whole second. Videos over an hour use hours where needed. If clipboard access is unavailable, select and copy the lines manually.

## Verification

Apply changes.patch to the HyperFrames revision in mod.json. Run the ChapterMenu, PreviewSeekBar and TimelineRuler tests in packages/studio. Try a cut at 42 seconds and another just after it. Check that the list contains one 0:42 line, that pasted text matches the list, and that the playhead, keyframes and narration stay unchanged. Reopen after moving a cut to see its new time.

Remove the mod to restore the original menus. No project edits need undoing.
