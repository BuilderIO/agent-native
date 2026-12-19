# How we check Store comparisons

December 19, 2026 · [Diagram benchmark](#diagram-benchmark) · [Prompt](#one-prompt-two-diagrams) · [Feature checks](#feature-checks)

A check indicates support confirmed by an official reference or a hands-on result. Expand a feature on the site for the evidence. A mod gets its own link. A partial result names the limitation. Unknown means we could not confirm support. We do not treat missing evidence as a failure.

## Diagram benchmark

[Runner](diagram-export.mjs) · [Inputs and all timings](../../public/store-preview/samples/diagram-export.json)

Copy the runner into a fresh folder and run the commands at the top of the file. We used Node 26.13, headless Chromium 159 on an Apple M4 Max, and local packages. The page runs offline. You can reproduce the tasks, but absolute times depend on the machine and other workloads.

We used balanced trees so each size adds branches without changing the kind of graph. Each test includes one warmup and 12 measured runs per tool in alternating order. Sort the 12 values in milliseconds and average the middle two. We report medians, with the inputs and individual runs available for inspection. The runner rejects invalid SVG, missing labels or a wrong count of recolored shapes. A successful parse alone cannot confirm good layout.

- **Text to SVG.** Both libraries start with the same Mermaid string. Mermaid renders it directly. Excalidraw first converts it to editable elements. We timed through SVG serialization, with no font embedding.
- **Recolor and export.** Start with existing Mermaid text or an existing Excalidraw scene. The former adds a class rule and renders again. The latter changes the rectangles’ stroke and exports without redoing layout. The initial import is outside this timer.

These are library operations. They exclude launching an app, disk I/O, typing, network requests and painting the result. The test has no Miro run. A faster export here cannot predict how an editor feels while dragging a shape.

## One prompt, two diagrams

We asked GPT Astra once:

> Draw a Mermaid flowchart for a support team. When a ticket arrives, route outages to the on-call engineer and everything else to the support queue. Both paths should end with a reply to the customer. Use short labels. Return only the Mermaid source.

[Exact response](../../public/store-preview/samples/ticket-flow.mmd) · [Mermaid](../../public/store-preview/samples/ticket-mermaid.webp) · [Excalidraw](../../public/store-preview/samples/ticket-excalidraw.webp)

Use the same response with both libraries and follow both branches to the reply. The Excalidraw library used its bundled Excalifont. Both routes connected correctly. The decision label wrapped inside the diamond in Excalidraw. Wrapping varies with fonts. This compares renderers using one model response. It does not measure either product’s AI assistant.

## Feature checks

[Design and photo sources](../../app/components/store-site/store-photo-report-data.ts) · [Editor and whiteboard sources](../../app/components/store-site/store-group-report-data.ts)

The instructions below describe how to repeat our checks. They are not transcripts of agent runs. For a new check, record the version, enabled mods, input, expected outcome, observed output and any failure. Only change the date after checking the evidence again.

- **PhotoCraft 0.24.6, modified build.** Open [Riviera](../../public/store-preview/samples/riviera.psd). Check that title, coast, sun, sky and paper appear as five separate raster layers. They did. The lettering is already rasterized. This cannot verify live text, layer masks or a return trip through Photoshop.
- **FigCraft, Classic UI enabled.** Draw a rectangle and an ellipse. Undo twice. Each undo removed one shape. This is a basic editing check, not evidence of .fig compatibility.
- **FigCraft PDF export.** Open [Fieldwork](../../public/store-preview/samples/fieldwork.figcraft) and export all six frames. Check the [original PDF](../../public/store-preview/samples/fieldwork-original.pdf). With the optional page-order mod, move the cover first and omit Studies. Compare the [five-page result](../../public/store-preview/samples/fieldwork-ordered.pdf). The retained pages matched visually, including the old numbers printed in the artwork.
- **Miro alternatives and VS Code alternatives.** Use the linked project references for feature availability. Check extension catalogs separately from built-in support. The diagram measurements above cover export libraries only. No complete end-to-end run of every editor or hosted service is claimed.
