# Limit size

Fit a JPEG under a size limit, such as 50 KB, without guessing at the quality slider.

## Source and adaptation

Add Limit size next to the quality controls for MozJPEG, lossy WebP and lossy AVIF. Fit the processed image to a target in KB using the selected encoder. Keep the current settings if even minimum quality is too large.

Apply `changes.patch` to the pinned Squoosh source. Keep other edits in `src/client/lazy-app/Compress` intact. Each side uses its own target. One KB is 1,000 bytes.

## Verify and undo

Open a large photo, choose MozJPEG and click Fit at 200 KB. Check the quality slider and downloaded file size. Try a 1 KB limit on the same photo and check that the warning leaves the previous output intact. Repeat with WebP and AVIF. Adjust quality manually to override the result, or use Undo to remove the mod.
