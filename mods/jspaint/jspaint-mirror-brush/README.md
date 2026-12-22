# Mirror brush

Select the **Brush** tool in JS Paint and toggle **Mirror Horizontal** or **Mirror Vertical** (or both together for 4-way symmetry) at the bottom of the Brush options box.

A non-destructive dashed symmetry guide appears on the canvas alongside live mirrored cursor previews. Every stroke paints across the active axes in a single **Edit > Undo** step without affecting other tools, Flip commands, or the saved bitmap.

## Source and verification

Apply the patch to the JS Paint revision in `mod.json`. Confirm no mirror controls appear while Pencil or other tools are selected, select **Brush**, enable Horizontal and Vertical mirror toggles, paint across one half of the canvas, verify mirrored strokes and live cursor previews, confirm one **Edit > Undo** reverts all mirrored halves together, and verify the dashed guide is not written to the saved canvas.
