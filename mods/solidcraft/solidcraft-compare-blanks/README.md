# Compare blanks

Compare rectangular billet and round bar stock, allowance, volume removed, and yield per solid.

- Open **Inspect > Stock > Blanks** to evaluate rectangular billet and round bar stock side by side for any closed solid in your design.
- Set per-side machining allowance, choose auto best-yield or a specific turning axis (X, Y, or Z), and optionally round dimensions up to standard stock increments to see exact blank volume, chips removed, and material yield percentage.
- Press **Esc** or click **Close** to dismiss the window with zero idle chrome and zero changes to your design or undo history.

## Source and verification

Apply `changes.patch` to the pinned SolidCraft `v0.62.0` revision (`dd93d97dabb9425838c3523bcd2a2a827ea37c09`). Create or open a closed solid body, choose **Inspect > Stock > Blanks**, adjust allowance and bar axis, verify rectangular vs round yield and volume removed update in design units, and press **Esc** to confirm clean closure. Disabling the mod removes the command cleanly without touching designs.
