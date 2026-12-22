# Flag fractional edges

List shapes whose edges land between whole pixels at your export scale before you export.

- Choose **File > Export > Flag Fractional Edges**. It checks your selection, or every object when nothing is selected, at the document's saved export scale.
- Flagged shapes are outlined on the canvas with their fractional edges marked and a label such as "left, top 0.5 px". The full list is in the status bar tooltip.
- It is read-only. Nothing is snapped or moved, so you decide what to fix. Press **Esc** (or change the selection) to clear the marks.

## Source and verification

Apply `changes.patch` to the pinned VectorCraft `v0.25.3` revision (`c390b247d77ec5ee50ac5e2bde6acb41c7fa8b9d`). Open a document that has a rectangle at a half-pixel position, run **File > Export > Flag Fractional Edges**, confirm the rectangle is outlined with its edges marked and the status bar names the scale, then press **Esc** and confirm the marks clear. The patch applies on its own and together with Compare gaps.
