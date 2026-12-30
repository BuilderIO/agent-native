# Check fringes

Adds a non-destructive matte halo diagnostic to PhotoCraft under **Select and Mask > View Mode > Check fringes**.

## Behavior

- Uses the existing Select and Mask preview proxy to compare translucent edge pixels against nearby opaque interior pixels.
- Flags likely leftover white/light matte halos (highlighted in cyan on Dark matte) and dark/black matte halos (highlighted in magenta on Light matte).
- Switch between Dark matte and Light matte previews and click any flagged region (or Previous/Next) to jump the canvas right to that halo region.
- Preview diagnostic only: makes no destructive auto-edits, leaves `Separate texture` layers and History wipe untouched, and reverts cleanly when unchecked or when Select and Mask closes.
