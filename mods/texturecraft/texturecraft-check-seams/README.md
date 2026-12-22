# Check seams

Compare opposite edges of a composed channel against nearby gradients and mark the worst wrap seams.

- Open **Viewport > Check Seams** while a project is open to compare left/right (U) and top/bottom (V) borders of any composed channel against adjacent 1-texel interior gradients.
- Inspect the ranked table of worst wrap discontinuities with UV coordinates, pixel offsets, border jump percentage, and jump-to-gradient ratio, and click any row to highlight the matching pair of markers directly on the 2D UV view.
- Press **Esc** or close the window to clear all markers with zero idle chrome and zero changes to your project.

## Source and verification

Apply `changes.patch` to the pinned TextureCraft `v0.7.3` revision (`ba453860ff28cca2a571b95cebbe19753a8713e5`). Open a project, choose **Viewport > Check Seams**, switch channels, verify ranked wrap seam locations and 2D UV overlay markers, and press **Esc** to confirm clean closure. Disabling the mod removes the command cleanly without touching projects.
