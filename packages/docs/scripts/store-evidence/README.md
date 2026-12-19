# How we check Store comparisons

December 19, 2026 · [Diagram benchmark](#diagram-benchmark) · [Prompt](#one-prompt-two-diagrams) · [Feature checks](#feature-checks)

A check indicates support confirmed by an official reference or a hands-on result. Expand a feature on the site for the evidence. A mod gets its own link. A partial result names the limitation. Unknown means we could not confirm support. We do not treat missing evidence as a failure.

## File compatibility and performance

- [PhotoCraft and Photoshop](psd-import/README.md) — 26 PSDs, matched exports, a return trip to Photoshop and a timed edit.
- [FigCraft and OpenPencil](fig-files/README.md) — 25 public designs, including 21 comparisons against embedded previews.
- [Storefront designs](storefront/README.md) — source artwork, prompts and SVG exports. [Figma handoff](storefront/figma/README.md) covers component links and export times.

## Diagram benchmark

[Runner](diagram-export.mjs) · [Inputs and all timings](../../public/store-preview/samples/diagram-export.json)

Copy the runner into a fresh folder and run the commands at the top of the file. We used Node 26.13, headless Chromium 159 on an Apple M4 Max, and local packages. The page runs offline. You can reproduce the tasks, but absolute times depend on the machine and other workloads.

We used balanced trees so each size adds branches without changing the kind of graph. Each test includes one warmup and 12 measured runs per tool in alternating order. Sort the 12 values in milliseconds and average the middle two. We report medians, with the inputs and individual runs available for inspection. The runner rejects invalid SVG, missing labels or a wrong count of recolored shapes. A successful parse alone cannot confirm good layout.

- **First export.** A new offline Chromium page for each trial, with both libraries loaded. The timer starts with the first call. This measures initialization inside the renderers without browser startup or downloads.
- **Reopen and export.** Start with a saved diagram in memory. Mermaid decodes the source text and computes layout. Excalidraw decodes a serialized scene that already contains coordinates. Include decoding, parsing and SVG output for both. This tests the benefit of reusing the existing layout. It excludes reading from disk.
- **Text to SVG.** Both libraries start with the same Mermaid string. Mermaid renders it directly. Excalidraw first converts it to editable elements. We timed through SVG serialization, with no font embedding.
- **Recolor and export.** Start with existing Mermaid text or an existing Excalidraw scene. The former adds a class rule and renders again. The latter changes the rectangles’ stroke and exports without redoing layout. The initial import is outside this timer.

These are library operations. They exclude launching an app, disk I/O, typing, network requests and painting the result. The test has no Miro run. A faster export here cannot predict how an editor feels while dragging a shape.

## One prompt, two diagrams

We gave GPT Astra this prompt once.

> Create a Mermaid flowchart for an online shop’s returns policy. Show a refund for damaged goods, a return label for eligible items within 30 days and a manual review for late requests. Route each outcome to a customer notification. Make the decision paths and labels easy to read. Return only the Mermaid source.

[Exact response](../../public/store-preview/samples/returns-flow.mmd) · [Mermaid](../../public/store-preview/samples/returns-mermaid.webp) · [Excalidraw](../../public/store-preview/samples/returns-excalidraw.webp)

Render the same text with Mermaid 11.15.0 and convert it with mermaid-to-excalidraw 2.2.2 before exporting in Excalidraw 0.18.1. Follow the “No” branch at the eligibility check. The model added a rejection rule absent from the prompt. We compared two ways of presenting one response. No product assistant was tested.

## Large text files

[Standalone Monaco runner](monaco/run.cjs) · [All trials and medians](monaco/results.json)

Run the commands at the top of the runner in a temporary project. We loaded generated plain text into a warm editor and searched for a match on the last line. Each size has a warm-up and seven measured trials. The load timer ends after synchronous layout, before screen paint. Search times average 100 repeated searches per trial. These measurements exclude app startup, disk access, extensions and typing. They cannot rank VS Code, Zed or any other complete editor.

## Feature checks

[Design and photo sources](../../app/components/store-site/store-photo-report-data.ts) · [Editor and whiteboard sources](../../app/components/store-site/store-group-report-data.ts)

The instructions below describe how to repeat our checks. They are not transcripts of agent runs. For a new check, record the version, enabled mods, input, expected outcome, observed output and any failure. Only change the date after checking the evidence again.

- **PhotoCraft 0.24.6, modified build.** Open [Riviera](../../public/store-preview/samples/riviera.psd). Check that title, coast, sun, sky and paper appear as five separate raster layers. They did. The lettering is already rasterized. For live text and layer masks, see the [separate Photoshop handoff test](photocraft/editing/README.md#photoshop-handoff).
- **FigCraft, Classic UI enabled.** Draw a rectangle and an ellipse. Undo twice. Each undo removed one shape. This is a basic editing check, not evidence of .fig compatibility.
- **FigCraft PDF export.** Open [Fieldwork](../../public/store-preview/samples/fieldwork.figcraft) and export all six frames. Check the [original PDF](../../public/store-preview/samples/fieldwork-original.pdf). With the optional page-order mod, move the cover first and omit Studies. Compare the [five-page result](../../public/store-preview/samples/fieldwork-ordered.pdf). The retained pages matched visually, including the old numbers printed in the artwork.
- **Miro alternatives and VS Code alternatives.** Use the linked project references for feature availability. Check extension catalogs separately from built-in support. The diagram measurements above cover export libraries only. No complete end-to-end run of every editor or hosted service is claimed.

## Application timings

[Microsoft VS Code large files](vscode/README.md) · [FigCraft open and PDF export](figcraft/README.md)

[PhotoCraft editing and reopening](photocraft/editing/README.md) · [PhotoCraft layered PSD](photocraft/README.md) · [Photoshop with the same file](photocraft/photoshop/README.md)

## Paired tests and community reports

- [Editor launches and large files](editors/README.md)
- [FigCraft and OpenPencil SVG round trips](svg/README.md)
- [Hacker News sample and exclusions](community/december/hn/README.md)
- [Selected Reddit accounts](community/december/reddit/README.md)
- [Reviews with test files and version details](community/reviews.md)

### How to update the samples

Define the product names, period, forums and exclusions before collecting. Keep the source pools separate. Use a full time window and retain the denominator. Collapse duplicate reports and identify repeated commenters. Exclude quotes of someone else’s experience. Keep reports of unsuccessful tasks even when the overall tone is favorable.

For each comment ask whether the writer personally used the product. Record the task and outcome in one sentence, then classify it as positive, mixed, negative or unclear. Leave ambiguous items unscored. Have a second reviewer label a random sample without seeing the first decision. Review disagreements and publish the counts alongside the method. This is a protocol for the next collection. The pilot’s individual source notes describe what was actually done.

[Expanded 90-day Hacker News screening with one report per account](community/hn90.md)

[Latest mentions for PhotoCraft, Photoshop, FigCraft and Figma](community/hn-sample.md)

[Opening Figma files in FigCraft and OpenPencil](fig-import/README.md)

[AI-generated ticket exported by FigCraft and OpenPencil](rail-ticket/README.md)

[Community reports for twelve products](community/december/README.md)

[FigCraft editing and file handoff](figcraft/editing/README.md) · [Diagram editing and export](diagram-checks/README.md)
