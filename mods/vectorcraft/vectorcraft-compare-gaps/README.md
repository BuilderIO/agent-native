# Compare gaps

Mark the one uneven gap in a row of selected shapes right on the canvas.

- Select three or more shapes in a row or column and choose **Object > Align > Compare Gaps**.
- The odd gap gets a translucent band and a label with its size and the typical size, for example "Gap 72 px, typical 24 px". If every gap matches, the status bar says the gaps are even.
- It is read-only. Your artwork and selection are never changed. Press **Esc** (or change the selection) to clear the marks.

## Source and verification

Apply `changes.patch` to the pinned VectorCraft `v0.25.3` revision (`c390b247d77ec5ee50ac5e2bde6acb41c7fa8b9d`). Open a document with a row of six tiles where one gap is wider, select them all, run **Object > Align > Compare Gaps**, confirm the band and label sit on the wide gap, then press **Esc** and confirm the marks clear while the selection stays. The patch applies on its own and together with Flag fractional edges.
