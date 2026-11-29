# Off-center canvas grabs

Product revision `51edb4d6ed`. Chromium drove the browser mouse on a mounted overview frame and the editor bridge inside a CSS-scaled iframe. The starting bounds were 320.375 × 200.25 design pixels. Each of 24 resize trials sampled the bounds before press, immediately after press, after a stationary hold through two animation frames, after a zero-delta movement, and after moving 1, 2, 3, and 4 viewport pixels outward. Corner moves changed both pointer coordinates and east-side moves changed only X.

At 100%, the corner retained an 11-pixel exterior grab offset after activation on both surfaces. The side retained its 7-pixel offset on the frame and 5-pixel offset on the inner element. All 24 trials retained all four bounds through pressing and holding. At 100% each surface gave identical results for grabs one and two pixels outside the visual edge and at the outermost winning pixel. The initial screen pixel positions were rounded before stepping outwards. At overview zoom, browser iframe coordinate conversion and whole-pixel snapping affect fractional design-space deltas.

| Surface | Zoom | Handle | Exterior offset (viewport px) | Before press (design px) | Press / hold / zero | 1 px | 2 px | 3 px | 4 px |
|---|---|---|---:|---|---|---|---|---|---|
| inner | 100% | corner | 11 | 320.375 × 200.25 | 320.375 × 200.25 | 320.375 × 200.25 | 320.375 × 200.25 | 323.375 × 203.25 | 324.375 × 204.25 |
| inner | 100% | side | 5 | 320.375 × 200.25 | 320.375 × 200.25 | 320.375 × 200.25 | 320.375 × 200.25 | 323.375 × 200.25 | 324.375 × 200.25 |
| inner | 32% | corner | 11 | 320.375 × 200.25 | 320.375 × 200.25 | 323.375 × 203.25 | 327.375 × 207.25 | 330.375 × 210.25 | 333.375 × 213.25 |
| inner | 32% | side | 4 | 320.375 × 200.25 | 320.375 × 200.25 | 324.375 × 200.25 | 327.375 × 200.25 | 330.375 × 200.25 | 333.375 × 200.25 |
| frame | 100% | corner | 11 | 320.375 × 200.25 | 320.375 × 200.25 | 320.375 × 200.25 | 320.375 × 200.25 | 323.375 × 203.25 | 324.375 × 204.25 |
| frame | 100% | side | 7 | 320.375 × 200.25 | 320.375 × 200.25 | 320.375 × 200.25 | 320.375 × 200.25 | 323.375 × 200.25 | 324.375 × 200.25 |
| frame | 32% | corner | 11 | 320.375 × 200.25 | 320.375 × 200.25 | 320.375 × 200.25 | 320.375 × 200.25 | 329.375 × 209.25 | 333.375 × 213.25 |
| frame | 32% | side | 7 | 320.375 × 200.25 | 320.375 × 200.25 | 320.375 × 200.25 | 320.375 × 200.25 | 329.375 × 200.25 | 333.375 × 200.25 |

The previous version rounded fractional dimensions when resizing became active. At 100%, dragging four pixels from the corner produced 324 × 204. The current version produces 324.375 × 204.25.

Two additional grab offsets were exercised on ordinary corner, side, radius, and rotation controls where the surface provides them. A normalized 150 × 100 elliptical radius moved to 149 × 99 after dragging one pixel up and left from an off-center grab. Alt-dragging one pixel right produced 151 × 100. An authored 17.4° rotation stayed at 17.4° through zero movement, including an independent CSS rotation and a class transform combining scale and skew. The matrix case retained its 1.2 horizontal scale through first movement.

[Original resize trials](raw/resize-grab-before.json) · [Corrected resize trials](raw/resize-grab-after.json) · [Off-center corner, side, rotation and radius trials](raw/offset-gestures.json) · [Nearby selection, radius and transform details](raw/selection-and-transform.json)
