# Check tap zones

Adds a tap target audit to FigCraft's Dev Mode under **Inspect > Measurements > Check tap zones**.

## Behavior

- Audits visible prototype hotspot rectangles against a selectable minimum target size (`44 px` or `48 px`).
- Highlights only undersized hotspots and collisions where expanded minimum hit areas would overlap, leaving passing targets uncluttered.
- Click any flagged pair or hotspot in Measurements (or step with Previous/Next) to jump straight to it using existing canvas selection.
- Press `Escape`, click close, or leave Dev Mode Inspect to clear temporary outlines immediately without touching the document or undo history.
