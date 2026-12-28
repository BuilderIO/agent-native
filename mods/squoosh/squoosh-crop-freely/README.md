# Crop freely

Drag a crop around the part you want to keep and compare both encoders on that exact image.

## Source and adaptation

Add Crop to Edit. Use the existing zoomed canvas for selection, movement and edge or corner resizing. Apply one reversible crop to both sides before processing. With Resize on, keep the chosen width and match the height to the crop, unless the size was already stretched on purpose. Cancel without changing either export.

Apply `changes.patch` to the pinned Squoosh source. Keep other edits to `src/client/lazy-app/Compress` intact, including any installed Squoosh mods.

## Verify and undo

Pan and zoom a photo, open Crop, draw around a subject, move the selection and adjust an edge. Cancel with Escape, then repeat and apply. Check the dimensions and content of both exported files. Turn on Resize at 50%, crop again and check that a circle stays round. Reopen Crop and reset to recover the full image. Use Undo to remove the mod.
