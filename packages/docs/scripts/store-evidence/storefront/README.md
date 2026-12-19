# Aural storefront · December 2026

Three separate Muse Ember 1.1 runs received this brief with the same size, font and editable SVG constraints. Each was told which editor the file was intended for. We did not use a built-in generation feature or rank the apps by the model’s designs.

> Design a premium audio shop desktop storefront for fictional Aural. Include an illustrated product hero with headphones, category navigation, working-looking shopping controls, a row of three visually distinct illustrated product cards with price and color options. Use real editable text, no external assets.

[First proposal](figma.svg) · [Second](figcraft.svg) · [Third](openpencil.svg)

To isolate the effect of the editor, we then opened the **same first proposal** in all three. We picked it for the shared trial before reviewing results. Compare [Figma with Outline text disabled](Figma-figma.svg), [FigCraft with its default export settings](FigCraft-figma.svg) and [OpenPencil’s core SVG writer](OpenPencil-figma.svg). Count SVG text elements with `grep -o '<text ' FILE.svg | wc -l`. This checks what recipients can edit in the exported SVG. Fonts and whitespace can still change. Outlining trades text editing for paths. The tested settings differ, so this is not a ranking of the editors.

Follow [the earlier export setup](../rail-ticket/README.md) with these files. Run `npm install` in a scratch copy, then `node run.cjs /path/to/figcraft-web-dist` and `node raster.cjs`. We repeated both local importers in reverse order. [Raw pixel counts](results.json) compare each export to its original at 1440 × 900 in Chromium. They include anti-aliasing and font substitutions. Figma was run separately in the signed-in web editor. Our web images are compressed for display.
