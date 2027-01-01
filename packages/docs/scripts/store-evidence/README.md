# How we check Store comparisons

Updated December 2026 · [Diagram benchmark](#diagram-benchmark) · [Prompt](#one-prompt-two-diagrams) · [Feature checks](#feature-checks) · [Workflow tests and community feedback](fieldwork/README.md) · [Scorecards](#reading-the-alternatives-scorecards)

A check indicates support confirmed by an official reference or a hands-on result. Expand a feature on the site for the evidence. A mod gets its own link. A partial result names the limitation. Unknown means we could not confirm support. The [method page](https://www.agent-native.com/oss-benchmarks/methodology/?utm_source=github&utm_medium=referral&utm_content=store-evidence-readme) explains how those results become grades.

## How we grade PhotoCraft

These observations describe the tasks we checked. See the [shared grading rules](#reading-the-alternatives-scorecards) for the current scorecards.

- **Interface.** We could locate layers, blend modes and Curves in both editors. The screenshots show how the controls differ. We did not measure how quickly new users could learn them.
- **Features.** Layer masks, Curves and a Gaussian Blur worked in our examples. Unsupported action steps and missing Photoshop panels can rule out a switch for an automated workflow.
- **PSD fidelity.** In the Mac app, 17 of the 22 files we could compare looked right and still looked right in Photoshop after saving. Twelve of them matched exactly. Some patterns and adjustments changed visibly. [Inspect the individual files](psd-import/mac-apps/README.md).
- **Large-file edit.** Both editors inverted the top layer of the [same 11-layer PSD](psd-import/workflow/README.md) and saved a full-resolution PNG. The two exports differed by at most two levels per color channel. We excluded the timings because we ran Photoshop on the Mac desktop and PhotoCraft in Chromium.

[Community sentiment](community/december/README.md#reading-the-pooled-counts) is a separate sample index. Its denominator is the selected reports. It cannot measure the share of satisfied customers.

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

## Reviewing a comparison before publication

Start with the reader’s decision. For a named pair, explain the practical trade-off and who should keep their current tool. For a list, give the options equal treatment and let the reader compare them before offering an install. Link each app name and icon to the same product. Keep a mod’s name, host and effect together.

1. **Read the page without the search query.** Can someone tell what they are comparing and why the differences matter? Remove unrelated exercises, repeated summaries and setup instructions. Save narrow questions for the end. Keep an answer only when it changes a decision or helps someone finish a task.
2. **Check what a result proves.** Distinguish opening, rendering, editing, saving and handing a file back. Use the same input and equivalent endpoints for a speed comparison. Explain any gap beside the result. Attach dates, source files, settings, code and trial data to the method. Separate a documented feature from a hands-on check and an optional mod from the base app.
3. **Inspect the full scroll.** Use real projects with attribution. Compare the same artwork within a pair, vary the example between sections and keep controls in frame. On a phone, check every switcher, table and disclosure. Read just the headings and highlighted phrases, then just the captions. Each pass should tell a coherent story.
4. **Challenge the recommendation.** Find a task the recommendation gets wrong. Look for a dominant thread, a missing competitor, an untested export or a default setting that changes the conclusion. Keep per-product praise and complaints together. Put sample arithmetic in the method. A grade needs a named subject, a reason and a link to the evidence. Leave incomparable or untested results unscored.
5. **Iterate on a sample.** Compare a full desktop and mobile render with the previous version. Check the first screen, one expanded answer and the path from summary to evidence. Record what improved, what remains uncertain and what to test next before extending the format.

## How we grade FigCraft

These observations describe the tasks we checked. See the [shared grading rules](#reading-the-alternatives-scorecards) for the current scorecards.

- **Interface.** We could locate frames, artwork and text in both layer trees. We didn’t measure how long a new user takes to learn either editor.
- **Features.** Auto layout and component overrides survived saving and reopening. The browser build could publish a component but couldn’t add a library from another file.
- **.fig import accuracy.** The FigCraft and OpenPencil command-line importers each opened all 25 files. We counted a pixel as matching when each RGB channel was within 16 levels of the saved preview. The median pixel match was 98.38% across 21 [comparable previews](fig-files/README.md), but four differed by more than 5% and curved lettering changed visibly. Embedded previews can be stale. A visual match alone doesn’t establish layer editability.
- **Export checks.** We exported one design as [SVG, PDF, JPEG and PNG](figexports/README.md). All three apps ran in Chrome, with Figma online and the alternatives served locally. These browser measurements stay in the research archive and carry no weight in the desktop comparison.

## Desktop Office file checks

See the [LibreOffice replay and 60 results](libreoffice/README.md) and [GenOffice CLI edits](genoffice.md). These checks are separate from the core feature totals.

## Reading the alternatives scorecards

The [method page](https://www.agent-native.com/oss-benchmarks/methodology/?utm_source=github&utm_medium=referral&utm_content=store-evidence-readme) has the current rules for every grade, for Overall and for places in the ranking. These notes cover only what it leaves out.

- **Customization.** “Full source” means you can edit the app’s source code. “Extensions” covers documented extensions, scripting or APIs. “Settings” covers settings or templates. Check the [specific examples and sources](customization.json). For a Store mod, follow the link under the product. Source access alone does not guarantee redistribution rights.
- **Median time.** Compare medians on a shared scale only for matched tasks. Show unmatched observations separately. Check the input method, versions and timing boundaries before interpreting differences.
- **User feedback.** An app with 20 or more reports that passed our final check but no letter shows a plain count, such as “45 of 74 positive”, and says why it has no grade. Reports describe the people who wrote them. They cannot establish what percentage of customers are happy.

Read the [selection criteria and exclusions](fieldwork/README.md#community-feedback) and the [dedicated samples for design, whiteboard and code editors](community/december/README.md#reading-the-pooled-counts).

### Photoshop, Pixelmator Pro and finished pictures

The guides describe these checks in words. These are the counts and versions.

- **Photoshop templates.** 19 free templates from two design sites. 16 looked right in PhotoCraft’s web edition, version 0.24.6, and again in Photoshop with our edit in place, and stayed just as editable. 10 did in Compositor 1.9.5, and all 10 came back less editable because their Smart Objects had become ordinary pictures. None had a separate text layer, and we didn’t test photo edits or paintings.
- **Pixelmator Pro files.** 10 published .pxd files from four public projects, opened on an Apple silicon Mac running macOS 27.3.1. We checked the contents of each file archive before testing.
- **Finished pictures.** 10 free CC0 pictures from Poly Haven, opened in ComfyUI 0.50.0 and InvokeAI 7.0.1 on Ubuntu 24.04 (x86_64). All 10 opened in both. ComfyUI’s saved copies matched the original’s size and colors, with a mean difference under 0.2 per channel. InvokeAI returned every picture pixel for pixel. We generated nothing and used no Midjourney download.

Archived screenshots show earlier versions of the comparisons for [Figma](examples/figma.png) and [Photoshop](examples/photoshop.png).

## Exact counts behind the file notes

The guides describe these checks in words. These are the counts and versions.

- **GIMP with Photoshop files.** 6 of 12 published PSDs from psd-tools matched our canvas size and average color checks in GIMP 2.10.36 on Ubuntu 24.04. Two wouldn’t open, two were cropped and two differed in color. Separately, GIMP 3.2.8 on a Mac opened all 12 PSD files we tried. Eight also kept a small edit after PSD export and reopening in GIMP. Our script couldn’t finish the edit on the other four, so we have no result for them. This doesn’t change the grade, and we haven’t tried the copies in Photoshop.
- **Inkscape with Illustrator files.** 11 of 12 published Illustrator files opened in Inkscape 1.2.2 on Ubuntu 24.04. Six matched the reference dimensions exactly and five differed by one pixel. All 11 passed our average color check. An older PostScript file wouldn’t open.
- **Agent-Native Clips with MP4 recordings.** In Chrome 159 on Ubuntu 24.04, the Clips beta file reader (bb9dbbb4) read every video’s dimensions and duration correctly. Three preview frames per video matched FFmpeg within our tolerance. In a separate check, 11 of 12 recordings we made passed. One preview frame differed. Those recordings don’t count toward the grade.
- **RAW photos.** Graded on 10 published RAW photos from Canon, Fujifilm, Nikon and Sony cameras on Ubuntu 24.04. We checked that each JPEG export opened, kept at least 97% of each dimension and matched the camera preview in orientation and pattern. We didn’t test Lightroom catalogs, XMP sidecars or edits.
