# Budget maps

Estimate delivery memory by set and channel with mip levels, comparing full and half resolution formats.

- Open **File > Budget Maps** while a project is open to estimate delivery VRAM across every texture set (including non-square and UDIM tile sets) and channel.
- Switch explicit pixel format profiles (GPU BC7/BC5/BC4, uncompressed 8-bit, uncompressed 16-bit float, or each channel's storage format), toggle exact mip-chain summation down to 1x1, and compare full vs half resolution against an optional memory budget cap.
- Press **Esc** or close the window with zero idle chrome and zero changes to your project.

## Source and verification

Apply `changes.patch` to the pinned TextureCraft `v0.7.3` revision (`ba453860ff28cca2a571b95cebbe19753a8713e5`). Open a project, choose **File > Budget Maps**, switch pixel format profiles, mip toggle, and budget caps, verify full vs half resolution memory totals and per-channel formats, and press **Esc** to confirm clean closure. Disabling the mod removes the command cleanly without touching projects.
