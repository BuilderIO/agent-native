# Can a teammate keep working in Figma?

December 19, 2026 · Figma Design in Chrome 159.0.8154.108 · Apple M4 Max

## A component handoff from FigCraft

We imported [a small FigCraft export](buttons.fig) into Figma Design. Figma showed the original green Save button and both instances, including the red Cancel override. Moving the label in the main component moved the text on both copies. Cancel kept its own wording and color. Undo restored the original positions. This is one synthetic component test. It leaves effects, fonts, prototypes and larger handoffs untested.

[Import confirmation](import.png) · [Figma layers](figma-buttons.png) · [Before](positions-before.png) · [After](positions-after.png) · [After Undo](positions-undo.png)

To repeat the check, use New file → Import in Figma Drafts. Open the imported design, expand the main button at left and select its Label text layer. Nudge it 60 design pixels to the right. Check all three positions, then undo the move. We took matching canvas crops at fit zoom. The crop after Undo was byte-identical to the first. The input was the unmodified trialB.fig from the FigCraft component test, copied to a descriptive temporary name for import.

## Storefront export time

We placed [a 1440 × 900 storefront](shop.svg) in a new Figma Design draft and measured the time from activating Export until the resulting file appeared in Downloads. These figures include browser and filesystem overhead and may depend on the network. They do not measure Figma’s .fig parser or the speed of AI generation.

| Format        | Median | Observed range |
| ------------- | -----: | -------------: |
| PNG           | 394 ms |     340–448 ms |
| JPEG          | 387 ms |     310–434 ms |
| SVG with text | 459 ms |     430–605 ms |
| PDF           | 347 ms |     294–455 ms |

[Editor](Figma-editor.png) · [PNG result](Figma-shop.png) · [SVG result](Figma-shop.svg) · [Export settings](Figma-svg-setting.png)

With Outline text off, the SVG preserved all 62 labels as text. Figma replaced the supplied Arial family with Inter and collapsed repeated spaces in seven strings. We compared the text content without counting repeated whitespace or requiring the same element order.

### Reproduce

1. Name a copy of the SVG 0000Storefront27.svg. In a new private draft choose Place image with Shift-Command-K and select Place all. Select the resulting frame and add one export setting. Use 1× for raster-export formats. For SVG uncheck Outline text.
2. Use Chrome on macOS with Downloads as its destination, no Save As prompt, and the design as the active tab. Build the [timer](measure.swift) with `swiftc measure.swift -o measure`. The timer uses macOS Accessibility access to focus the named export button and press Space. It polls for the final filename every half millisecond. The portable version discovers Chrome’s process and checks focus. The original run used a fixed local process ID.
3. Run `./measure png` once with the design in front. Move only the newly generated file aside before the next run. Repeat eight times per format, switching the Figma export selector and timer argument to png, svg, pdf and jpg in that order. We excluded the first run per format and report the median and range of the remaining seven. All eight PNG files matched byte for byte, as did all eight SVGs.
4. Run `python3 verify.py` alongside [the raw readings](benchmark.txt) and sample files to recompute [the figures](results.json). This verifies saved results without contacting Figma.
