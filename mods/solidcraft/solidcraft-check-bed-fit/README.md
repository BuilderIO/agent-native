# Check bed fit

Test a solid in all six axis orientations against your printer volume and edge clearance.

- Open **Inspect > Bed Fit** to compare a body (or all bodies combined) across all six orthogonal axis orientations against popular printer volumes or a custom X, Y, Z envelope.
- Adjust edge clearance in your active design units to inspect usable volume, spare margin, or exact axis overages, and identify the lowest-Z best-fit orientation at a glance.
- Press **Esc** or click **Close** to dismiss the window with zero idle chrome and zero changes to your design or undo history.

## Source and verification

Apply `changes.patch` to the pinned SolidCraft `v0.62.0` revision (`dd93d97dabb9425838c3523bcd2a2a827ea37c09`). Create or open a part, choose **Inspect > Bed Fit**, switch printer presets and clearance values to confirm fitting and overage states across all six orientations, and press **Esc** to confirm clean closure. Disabling the mod removes the command cleanly without touching designs.
