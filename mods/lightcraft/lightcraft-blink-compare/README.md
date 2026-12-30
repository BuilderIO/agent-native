# Blink compare

Flip between two shots at the exact same pan and zoom so small focus and exposure shifts stand out.

- In Compare, choose **View > Before/After > Blink Compare**. The Select and the Candidate alternate in one pane about every 0.6 seconds with a small label naming the shot on screen.
- Both shots share the same pan and zoom, so a zoomed 100% crop lines up exactly. Double-click to switch between Fit and 100%. Clicks never rate, flag or edit a photo while it runs.
- Press **Esc** to stop and restore the side-by-side Compare view.

## Source and verification

Apply `changes.patch` to the pinned LightCraft `v0.23.0` revision (`4ddea79fae78d10b3d2b86ac108a26fa9ed01581`). Build the web app with `cargo xtask web --dev`, open Compare with two photos, turn on **View > Before/After > Blink Compare**, confirm the two shots alternate at the same crop at 100% zoom, then press **Esc** and confirm the side-by-side view returns. The patch applies on its own and together with Focus peaking.
