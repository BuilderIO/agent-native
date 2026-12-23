# How we check Store comparisons

Updated December 2026 · [Diagram benchmark](#diagram-benchmark) · [Prompt](#one-prompt-two-diagrams) · [Feature checks](#feature-checks) · [Workflow tests and community feedback](fieldwork/README.md) · [Scorecards](#reading-the-alternatives-scorecards)

A check indicates support confirmed by an official reference or a hands-on result. Expand a feature on the site for the evidence. A mod gets its own link. A partial result names the limitation. Unknown means we could not confirm support. Guide feature grades omit unverified features. The benchmark ranking uses a fixed set of core tasks, where only documented support earns credit.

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

Each guide shows separate grades so you can focus on the tasks that matter to you. Select a measure to see its sources and individual results.

- **Feature grades.** Built-in support earns one point, partial support and mods earn half, and unavailable features earn zero. Exclude unverified rows. Withhold the grade when no core rows are known. When a guide compares two apps and documents additional features for both, core coverage counts for 75% and the additional checks for 25%. Otherwise we use core coverage alone. A starts at 90%, B at 75%, C at 50%, and D falls below 50%. The letter describes the selected features only. The overall report counts core tasks the original product fully supports.
- **Performance grades.** We test desktop-first products in their desktop apps, web-first products in a browser and command-line tools in a terminal. We leave a comparison ungraded if the edition is uncertain or we cannot verify the same outcomes on at least three tasks with three valid trials per app per task. Tasks that take every app less than a second don’t count.
- **Calculating a speed score.** For each task, add a tenth of a second to the fastest median. That’s the longest time that still earns full credit. A task made of eight repeated actions adds a tenth of a second for each action. Divide the app’s median by that time, and count anything below 1 as 1. Combine the ratios with a geometric mean, then divide 100 by the result. For example, an app that earns full credit on two tasks and takes twice the full-credit time on a third scores 100 ÷ 1.26 = 79.4 (B). We assign letters using the unrounded score, with the same cutoffs as the feature grades. Within two points of a cutoff, we work the score out again without each round in turn. If the letter changes, we call the grade borderline and show the range.
- **Desktop editors.** For VS Code, Lapce, CodeEdit and Zed we use the first captured frame with readable text after launch and the first visible edit on the M2 Pro. Saving and running extension commands are separate checks. The browser edition of VS Code (OSS) has no desktop speed grade.
- **Customization.** A means you can edit the app source, B means documented extensions, scripting or APIs and C means settings or templates. Check the [specific examples and sources](customization.json). For a Store mod, follow the link under the product. Source access alone does not guarantee redistribution rights.
- **Median time.** Compare medians on a shared scale only for matched tasks. Show unmatched observations separately. Check the input method, versions and timing boundaries before interpreting differences.
- **Sampling.** Aim for 40 distinct firsthand accounts per product and source. Disclose shortfalls and keep issue reports separate from broader discussion.
- **Sentiment.** Each positive report earns one point, mixed earns half and negative earns zero. We exclude GitHub issues and troubleshooting posts from Super User, Adobe Community, Creative COW and Stack Exchange from the scored sample. We divide by the scored sample size, multiply by 100 and round to the nearest whole number. We withhold the score when there are fewer than 20 reports outside those support sources or more than half come from support sources. A bug tracker draws people who need help, so the balance of comments there can be misleading. These scores describe the selected reports. They cannot establish what percentage of customers are happy.

### How we work out Overall

Guides, reviews and the ranking use the same rule. Features weighs 40, Compatibility 20 and Development 10. Performance and User feedback have their own grades and don’t count toward Overall.

We add up each score times its weight, then divide by the combined weight of the scores the app has. When all three apply, that’s about 57% for Features, 29% for Compatibility and 14% for Development. Compatibility doesn’t apply when there are no work files to move, as with a browser. A browser with 100 for Features and 90 for Development scores (100 × 40 + 90 × 10) ÷ 50 = 98.

Overall gets a letter once every grade that applies and counts is in. Until then it says “so far”, or we hold it back. The [method page](https://www.agent-native.com/oss-benchmarks/methodology/) explains when.

Read the [selection criteria and exclusions](fieldwork/README.md#community-feedback) and the [dedicated samples for design, whiteboard and code editors](community/december/README.md#reading-the-pooled-counts).

Archived screenshots show earlier versions of the comparisons for [Figma](examples/figma.png) and [Photoshop](examples/photoshop.png).
