# Choose background

Put a transparent logo on the exact brand color before exporting a JPEG.

## Source and adaptation

Show Background in Edit only when the image has transparent pixels. Use a color swatch and hex field to composite each output independently before encoding. Turning it off restores transparency.

Apply `changes.patch` to the pinned Squoosh source. Keep other edits to `src/client/lazy-app/Compress` intact, including any installed Squoosh mods.

## Verify and undo

Open a transparent logo. Set a hex color on the JPEG side and keep the other side transparent. Check the downloaded pixels, change the swatch, and turn Background off. Open an opaque photo and confirm the row is absent. Use Undo to remove the mod.
