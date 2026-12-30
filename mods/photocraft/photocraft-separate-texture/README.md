# Separate texture

Open an 8-bit RGB photo, select a visible pixel layer, then choose **Image → Separate texture…** beside Apply Image.

1. With **Tone** selected, raise **Radius** just until pores disappear. Stop before the larger edges soften.
2. Switch to **Texture** to check the detail. If facial contours show through, lower the radius.
3. Choose **Apply**. Retouch fine detail on **Texture** and color transitions on **Tone**.

The command works on the whole layer. **Frequency Separation** contains the two editable copies. Texture uses Linear Light over a Gaussian-blurred Tone. The original stays below the group. A regular source layer is hidden so translucent pixels do not stack twice. For partial transparency, Texture clips to Tone. A locked Background can stay visible.

## Verify and undo

Cancel or press Escape to leave the document unchanged. After applying, toggle Texture to see Tone alone. The combined result should match the original within one 8-bit level per channel. Undo once to restore the source and remove the group. Redo restores both layers. Save a layered file to keep editing them.

## Source and adaptation

Apply `changes.patch` to the revision in `mod.json`. Keep the command beside Apply Image in the engine registry and menu catalog. The native filter dialog runs the same command on a temporary document, with only the chosen layer visible. The preview choice never changes the saved group. Run `cargo test -p photocraft-engine-core --lib separate_texture` to check recomposition, transparency, unsupported inputs and history.

The screenshots use a procedurally generated citrus surface with peel texture and water droplets.
