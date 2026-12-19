# Aural storefront · December 2026

## One brief, two art directions

[Claude Sonnet 5.5](sonnet.svg) and [Gemini 4 Neon High](neon.svg) each ran independently. Both could inspect and refine their own output. Each received this brief.

> Create an editorially striking, premium desktop storefront for a fictional audio brand Aural. Include a product price and a clear way to buy. Choose your own art direction, layout, colors and original hero illustration. Deliver a polished self-contained 1440×900 SVG with editable text, standard system fonts, no outside assets, scripts, embedded rasters or external links.

These are static illustrations with fictional products, prices and specifications. Neither was made using an editor’s built-in AI. They show two possible outcomes from this brief. We used a separate common input to test the editors.

## Shared export sample

Three separate Muse Ember 1.1 runs received this brief with the same size, font and editable SVG constraints. Each was told which editor the file was intended for. We did not use a built-in generation feature or rank the apps by the model’s designs.

> Design a premium audio shop desktop storefront for fictional Aural. Include an illustrated product hero with headphones, category navigation, working-looking shopping controls, a row of three visually distinct illustrated product cards with price and color options. Use real editable text, no external assets.

[First proposal](figma.svg) · [Second](figcraft.svg) · [Third](openpencil.svg)

To isolate the effect of the editor, we then opened the **same first proposal** in all three. We picked it for the shared trial before reviewing results. Compare [Figma with Outline text disabled](Figma-figma.svg), [FigCraft with its default export settings](FigCraft-figma.svg) and [OpenPencil’s core SVG writer](OpenPencil-figma.svg). Count SVG text elements with `grep -o '<text ' FILE.svg | wc -l`. This checks what recipients can edit in the exported SVG. Fonts and whitespace can still change. Outlining trades text editing for paths. The tested settings differ, so this is not a ranking of the editors.

Follow [the earlier export setup](../rail-ticket/README.md) with these files. Run `npm install` in a scratch copy, then `node run.cjs /path/to/figcraft-web-dist` and `node raster.cjs`. We repeated both local importers in reverse order. [Raw pixel counts](results.json) compare each export to its original at 1440 × 900 in Chromium. They include anti-aliasing and font substitutions. Figma was run separately in the signed-in web editor. Our web images are compressed for display.

## Exporting the same design with editable text

The storefront above uses FigCraft’s default export. For this second test we turned off text outlines in both FigCraft and Figma. OpenPencil’s core writer already exports text. All three outputs preserved the 62 label strings when we ignored repeated whitespace and ordering. This checks the text someone can edit in an SVG, not its exact appearance. Figma substituted Inter for Arial.

- **Local generation** took a median of 37.7 ms through FigCraft’s editor command and 1.3 ms through OpenPencil’s core library. Neither measurement includes a download. FigCraft’s command includes communication with the app and decoding its reply. OpenPencil’s function returns a string directly. These timings describe the two code paths, not how long the desktop apps take to save.
- **Figma web** took a median of 459.3 ms from activating Export until the completed SVG appeared in Downloads. [The Figma test](figma/README.md) includes settings, output files and readings for four formats. Its end point differs from the local timings.

Run `node run.cjs /path/to/figcraft-web-dist --editable` from the same scratch copy as above. We used the [stock build from the import test](../fig-import/README.md) with software rendering and OpenPencil core 0.18.0 on an Apple M4 Max. Each tool imported the same [design](figma.svg) once. We alternated export order each round, ignored round zero and used the middle of seven observations per tool. The timer starts before requesting the SVG and stops when its text is available in memory. The script parses the XML and compares sorted labels after stopping the timer. [Raw results and label checks](editable.json).
