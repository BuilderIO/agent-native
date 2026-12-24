# Focus peaking

Highlight sharp edges to check focus.

- Open a photo in the Loupe and choose **View > Loupe Overlay > Focus Peaking**. The sharpest edges light up in amber right on the image and follow your pan and zoom.
- It is a preview only. Your photo, its edits and the catalog are never changed, and nothing is drawn or computed while it is off.
- Press **Esc** to turn it off. Toggling it off the same way restores the stock Loupe exactly.

## Source and verification

Apply `changes.patch` to the pinned LightCraft `v0.23.0` revision (`4ddea79fae78d10b3d2b86ac108a26fa9ed01581`). Build the web app with `cargo xtask web --dev`, open a demo photo in the Loupe, turn on **View > Loupe Overlay > Focus Peaking**, confirm sharp edges are marked while soft areas are not, then press **Esc** and confirm the overlay is gone. The patch applies on its own and together with Blink compare.
