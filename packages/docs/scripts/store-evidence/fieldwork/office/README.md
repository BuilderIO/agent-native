# Editing a coastal bird survey

For app performance, see [WordCraft for Mac](wordcraft.md), [Excel and Univer](excel-univer.md), [PowerPoint and Open Slide](powerpoint-open-slide.md), [Pitch and Open Slide](slide-navigation.md), [Acrobat and PdfCraft](desktop-pdf.md) and [Google Sheets and the Store build of Univer](#selecting-cells). The earlier browser checks below document file contents and editing behavior.

On December 19, 2026, we ran four trials per editor on an Apple M5 Pro using macOS 27.2 (26B123), Chrome 159.0.8154.110 in headless mode, Playwright 1.66.1, Node 24.14.0 and Poppler 26.10.0. The files describe a fictional survey.

**The M5 was shared.** Other jobs were active, including model training. The fourth trial overlapped part of the preceding batch. These short runs show whether an example worked under those conditions. They cannot establish which product is faster. This batch did not measure Microsoft Office, Acrobat or Pitch. We tested [Google](#google-docs-and-google-sheets) and [Microsoft](#microsoft-365-for-the-web) web editors separately on an M4.

## What survived on the M5

| Editor                   | Scripted task                                     | Result across four runs                                                                                            |
| ------------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| WordCraft 0.21.0         | Type “Annual ” before the heading and save a DOCX | All body text matched after the change. One font was unavailable. We did not score the layout.                     |
| GridCraft 0.20.0         | Replace the summer count and save an XLSX         | All eight SUM formulas survived. The total for the estuary rose from 478 to 488.                                   |
| DeckCraft 0.20.0         | Select slide two and export the deck as a PDF     | The three pages kept all six lines of text in order. An Arial substitution warning appeared.                       |
| PdfCraft 0.23.2          | Rotate the first page and download the PDF        | The first page turned 90° clockwise. The other pages stayed upright and all six lines survived.                    |
| Univer Sheets Core 1.6.3 | Paste a table, enter a formula and fill it down   | The eight calculated totals added up to 2,631. This used the public preset in a minimal host, without file export. |
| Open Slide 2.6.0         | Create a deck, edit two fields, save and reload   | The title and subtitle returned in the same browser context. This does not establish cloud sync.                   |

[Each recorded run](raw.ndjson) includes a UTC timestamp and the checks performed. Trial numbers refer to batches. The December 20 UTC timestamps fall on December 19 Pacific time. The output names identify generated files on the test machine. The original downloads and browser builds are not included.

- For the four Craft apps, we used Command-O, chose a local file and checked a fixture-specific color before editing. Disabling the native file picker activated the browser download fallback. We validated each saved file separately.
- WordCraft input included a 55 ms delay per character. In an exploratory GridCraft run some digits were lost with unpaced keyboard input. The recorded tests left 115 ms between digits. Scripts include additional waits. The GridCraft change was only made to the XLSX. Univer used the original counts.
- Univer timing begins at paste with the clipboard ready and ends after reading and checking the eight totals. Open Slide timing starts at New deck and ends when both strings appear after reload. The intermediate save time is part of that interval.
- The four Craft builds came from the [pinned releases](pins.json). Open Slide used a local Store build of [this revision](https://github.com/open-slide/open-slide/tree/94bd950352398dff9066ef6962dc7b26428fdf9b) with base patch digest `62c2afb284d32789fcf68810593f2a1e5814425622250ec035b7a244eec35d66`. Repeating that exact run requires the matching Store build. We have not tested the packaged desktop installer here.

## Repeat the tests

Use a clean copy of this directory on macOS. You need the tools listed above, Chrome, curl, unzip and pdftotext. The scripts use Command shortcuts, a 1440 × 920 CSS viewport and 1.5 device scale. If a control moves, inspect the captured screen before interpreting a failure. Setup requires access to npm and GitHub. During the checks, each fresh browser context is restricted to its local test site.

Run these commands from the folder containing this README. The replay files are stored with a .txt suffix so they are separate from the website build.

```sh
set -e
test -f measure.ts.txt
mkdir replay
cp -R fixtures pins.json replay/
for file in *.ts.txt package*.json.txt; do cp "$file" "replay/${file%.txt}"; done
mkdir -p replay/builds/univer
cp index.html.txt replay/builds/univer/index.html
cd replay
mkdir -p .tmp screens results public
export TMPDIR="$PWD/.tmp" npm_config_cache="$PWD/.tmp/npm"
npm ci --prefix "$PWD" --no-audit --no-fund
node fetch.ts
node_modules/.bin/esbuild univer.ts --bundle --outfile=builds/univer/bundle.js --define:process.env.NODE_ENV='"production"'
node measure.ts 1 4 01235
node capture.ts
```

The fifth editor, Open Slide, is optional. To repeat its test, place its built index.html and assets in `replay/builds/openslide/` and run `node measure.ts 1 4 4` from the replay directory. To check the workflow manually, create a new deck, set the first slide title to “Coastal bird survey” and its subtitle to “Eight stations along the western shore”, save, reload and check both lines.

Inspect raw.ndjson for failed checks. The page screenshots come from trial four, with the Word and PDF documents reopened separately. We dismissed the DeckCraft font notice for the screenshot and narrowed the Univer viewport after validation.

## Google Docs and Google Sheets

December 19, 2026 · Apple M4 · Google’s web editors in Chrome · [All attempts](google-runs.json) · [Expected Sheets output](google-totals.tsv)

The same fictional survey supplied the text and counts. The Google and M5 tests used different input paths, delays and machines under variable background load. We assessed each set separately.

### Can I pass along the revised heading?

1. In a new document, paste the seven paragraphs from [the survey](fixtures/brief.docx) and apply Heading 1 to the first paragraph. This recreates the text without importing the original layout.
2. Put the cursor at the beginning. Type “Annual ” with 55 ms between characters. Download a DOCX. Time the edit from the first character until the download appears, checking every 20 ms.
3. Read the paragraph text in the exported document and join it without separators. It should equal “Annual ” followed by the original text joined the same way. Undo the prefix before repeating.

Two File menu exports passed in 2,013 and 2,074 ms. The submenu waits differed. Two menu search exports passed in 2,338 and 2,501 ms. That path waited 620 ms after typing, opened search with Option+/, then allowed 630 ms to search for DOCX and choose it. The other eight attempts produced no usable timing. They included misplaced or unchanged text, automation timeouts and loss of window focus. Those failures cannot establish a product failure rate. Only the four exported bodies that passed the text check count as successes.

### Does the same formula fill correctly?

1. Paste [the counts](fixtures/counts.tsv) at A1 in a blank spreadsheet. Start timing at paste.
2. Enter `=SUM(B2:E2)` in F2. Select F2:F9 and press Command+D. Copy A1:F9 and stop when the clipboard matches the [expected 54 cells](google-totals.tsv), ignoring a final newline.
3. Repeat four times. The eight totals sum to 2,631. Every copied range matched. The median was 2,663 ms including range selection, keyboard pauses, clipboard transfer and validation. This confirms the displayed values only.

The publication files contain task names, trial numbers, timing results and synthetic values. They omit the original Google downloads, browser session details and account identifiers.

## Microsoft 365 for the web

December 19, 2026 · Apple M4 · Chrome · [All attempts](microsoft-runs.json)

We used the same fictional survey as the M5 checks. Each attempt began with the original content. The results show which exports and edits we could verify. Automation mistakes, missed confirmations and interrupted checks do not establish an app failure rate.

| Task                           | Valid attempts | What we checked                                                                |
| ------------------------------ | -------------: | ------------------------------------------------------------------------------ |
| Word heading and DOCX download |         4 of 6 | All seven paragraphs matched the expected text.                                |
| Excel edit and XLSX download   |         4 of 7 | C6 changed to 158, all eight SUM formulas survived and F6 recalculated to 488. |
| Excel paste and fill           |         4 of 6 | All 54 displayed values matched, including the eight original totals.          |
| PowerPoint PDF download        |         4 of 5 | Three upright pages retained all six lines in order.                           |
| PowerPoint new slide           |         4 of 9 | The saved title and subtitle reappeared after reload.                          |

- **Word** (`word`). In [brief.docx](fixtures/brief.docx), type “Annual ” at the start of the first heading with 55 ms between keystrokes. Pause 220 ms and choose File → Create a Copy → Download a copy. Compare the seven paragraphs against the input with only the prefix added. The first two attempts missed confirmation.
- **Excel** (`xlsx`). In [counts.xlsx](fixtures/counts.xlsx), change C6 from 148 to 158 with 115 ms between digits, commit the edit, wait 220 ms and download a copy. Inspect C6 and the formulas and cached values in F2 through F9. One attempt edited the wrong row, and two stopped during setup. The last two runs included a check of C6 before editing.
- **Excel paste** (`tsv`). Clear A1 through F9 while retaining formatting. Paste [counts.tsv](fixtures/counts.tsv) at A1, type `=SUM(B2:E2)` into F2 at 45 ms intervals and fill down through F9. Check the copied range against [these values](google-totals.tsv). Normalize line endings. The first attempt missed the paste and the second rejected Windows line endings.
- **PowerPoint** (`pdf`). Open [coast.pptx](fixtures/coast.pptx) on slide one. Select slide two and choose File → Export → Download as PDF. Compare the text on each page against [coast.pdf](fixtures/coast.pdf) and check rotations with `pdfinfo`. The first attempt missed the download action.
- **New presentation** (`new`). Create a blank presentation with “Coastal bird survey” as the title and “Eight stations along the western shore” as the subtitle. Save, then reload the page. Check that the presentation has one slide, the title is present and the slide area matches the [reference image](slide-reference.png). We verified both fields before reloading, then compared the rendered pixels. The early attempts needed a manual correction, timed out or exposed placeholder labels after reload. One setup check could not confirm ownership.

Only synthetic inputs and anonymized observations are included. Exported Microsoft files, account details, private links and scripts tied to the original browser session are omitted.

## Local saves and exports

December 20, 2026 · M4 Max · [Mac save times and verified browser outputs](local.json) · [Validator](verify-local.mjs)

Five fresh local copies per app. Microsoft Office for Mac 16.118.26121439 ran first, then WordCraft 0.21.0, GridCraft 0.20.0 and DeckCraft 0.20.0 in fresh headless Chrome 159.0.8154.108 contexts. Each round rotated through the three files. The Craft builds used local downloads with the file picker API hidden. The machine was shared.

For the Mac apps, we timed the final Save shortcut or PDF export click through the first successful validation. Office automation checked the front window and polled at roughly 10 ms intervals. This includes file transfer and validation. Opening, editing, menu navigation and export setup took place beforehand. We used the Craft browser downloads to check file contents only.

1. Prefix the title in [brief.docx](fixtures/brief.docx) with “Annual ” and save. Check the concatenated text.
2. Replace C6 in [counts.xlsx](fixtures/counts.xlsx) with 158 and save. Check eight formulas and their cached totals including 488 in F6.
3. Export [coast.pptx](fixtures/coast.pptx) to PDF, using Best for printing in PowerPoint. Compare the three pages’ text in order against [coast.pdf](fixtures/coast.pdf). This does not check layout.

Run from this folder with Node, unzip and Poppler installed. Pass 0 for DOCX, 1 for XLSX or 2 for PDF, followed by the output path.

```sh
node --input-type=module -e 'import {verify} from "./verify-local.mjs"; console.log(verify(Number(process.argv[1]), process.argv[2]))' 1 /path/to/edited.xlsx
```

All 30 outputs passed a second check. WordCraft and DeckCraft showed font warnings. GridCraft retained a modified indicator after downloading.

## Recalculating a larger table in Univer Sheets

[Paired observations in milliseconds](univer-scaling.csv) · December 20, 2026 · M2 Pro, Univer Sheets 1.6.3, Chromium 156.0.8078.4, Playwright 1.62.1

Six pairs alternated which sheet size went first after one excluded warmup pair.
A synthetic clipboard event passed through the app’s paste handler. Timers ended when the canvas
received the expected values. Each sheet passed checks for cell content, dependent formulas,
an unrelated edit and undo. All 12 totals rose by 80, from 601 to 681 for 24 rows and
from 23,979 to 24,059 for 960 rows. These trials measure one app and include automation.
They do not establish a relative speed grade or physical display latency.

## December 20 shared-load measurements

[Trial records](shared.json) give verified counts for browser checks of desktop products and individual milliseconds for Univer and Open Slide. We used Playwright 1.63.0 with headless Chromium 153.0.8010.12 on a 48 GiB M5 Pro running macOS 27.2. The viewport was 1440 × 920 at 1× for the document, workbook and presentation runs. Other jobs used the same machine throughout.

### Large files

WordCraft 0.21.0 and GridCraft 0.20.0 ran offline in separate browser processes with fresh contexts. Seven of 13 completed pairs passed the system checks. We excluded six pairs with swap-ins, warmups, setup failures and an interrupted pair.

- Import ran from Command-O through file selection to the first screenshot matching the document title or worksheet marker. Edit ran from the first input to the updated marker. Matching required 94% agreement in the changing pixels. Save ran from Command-S to completion of the local download. Full-file checks followed.
- WordCraft added “Final ” before “Project handoff” in a 22,360-word document. All seven saved files kept 753 paragraphs, 750 bold runs and 600 italic runs. The title was the only text change.
- GridCraft changed C6 from 55 to 158 in a workbook with 30,006 cells. We waited two frames after clicking the cell and pressed Enter after typing. Recomputing all 5,000 formulas confirmed 4,993 totals rose by 103. The screenshot established that the cell changed. Recalculation was checked in the saved file.

In a separate series, the official Univer Sheets preset demo ran alongside an audio editor in two isolated offline browsers. We alternated which table size came first, excluded warmups and timed paste, relative formula fill and undo through result verification. Every phase overlapped the audio workload. For each of six runs per size we checked all inputs, formulas and results plus adjacent control cells. This includes verification work beyond the earlier canvas test.

### Presentation editing

DeckCraft 0.20.0 opened 3-slide and 90-slide synthetic presentations in alternating order. Both had two text boxes per slide. The longer file added six vector bars and speaker notes per slide. Import ended at the first verified title screenshot after Command-O and file selection. We selected the second thumbnail, waited two animation frames, pressed Delete and verified the following title. We exported through File, Export, Change File Type and PowerPoint Save As. Each output kept the other slides in order. DeckCraft reported a Calibri substitution.

Open Slide 2.6.0 did not open the files through the tested shortcut and drop paths. We also created a one-slide presentation in each app using its own template. Open Slide ran first in odd pairs. From a double-click on “Attendance overview” we waited two frames, selected the title, inserted “Coastal bird survey”, clicked away and verified the new title on screen. Export ended at the completed local PPTX download. DeckCraft used the menu path above. Open Slide required Save and confirmation before downloading. An unsaved pilot retained the old title. All 12 exports kept an editable new title. Open Slide also kept instructional copy and a static slide counter. Microsoft PowerPoint was not part of this test.

### Presentation viewing

We first tried different presentations in the [Pitch Team Bulletin](https://pitch.com/embed/ac0e268f-890a-45eb-a3ef-045ba8ea26f7) public embed and Open Slide 2.6.0. We then recreated Team Bulletin in Open Slide and verified the text of all 24 slides after reloading. The first two slides used native shapes to approximate the artwork. Both viewers advanced to slide two and returned to slide one in six alternating pairs. We excluded one interrupted attempt. Fonts and illustrations differed.

### PDF page rotation

PdfCraft Web 0.23.2 ran on a shared M4 Max in headless Chromium 159.0.8154.6. We alternated three-page and 60-page files after two warmups per size. In all 12 downloads, only page one rotated 90 degrees. Every file kept its page count and text. Acrobat required a login or declined access.

## Reading and selecting on December 20

These tests used Chromium 153.0.8010.12 on a shared M5 Pro running macOS 27.2. We excluded warmups and incomplete sessions and alternated which app went first over six pairs.

### Reading a five-page document

Open the same [Chromium help document](https://docs.google.com/document/d/1qUjtKgA7nMv9YGMhi0xWKEojkSITKzGLdIcZgoz6ZkI/edit) in signed-out Google Docs and its DOCX export in WordCraft web 0.21.0. Start at the title with the search box already open. Insert “Invalid JSON” and wait for the first readable matching sentence. Google Docs highlights the text in the body. WordCraft first shows a sidebar snippet. Opening the result in the body would require another click. For the second test, reset to the title and send a 15,000-pixel downward wheel event. Wait for Change history and the last entry to appear.

All 24 endpoints matched the reference text pixels at the 94% threshold. Fonts differed.

### Selecting cells

December 21, 2026 · Apple M4 Max · Google Chrome 159.0.8154.113 · 1,420 × 1,160 at 100% zoom. We opened the public [Class Data spreadsheet](https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit) signed out in view-only mode. We built Univer Sheets 1.6.3 from revision `fbd23961232b6704a14c4ff91ab567f20d89023e` with the Store base patch, Node 26.13.0 and pnpm 12.21.0. We loaded those files in the same browser without optional mods. This measures the editor, excluding launcher startup.

We verified the local entry script against the build and matched the six largest Google scripts from preflight by SHA-256. Both editors copied exactly the same 186 fields from A1:F31. For each task we excluded one warmup pair and alternated which editor went first. Google went first on odd jump pairs and even range pairs.

These script response bodies matched in preflight and measurement. Google can serve additional scripts on demand. The fingerprints identify the observed files only.

| Editor        |   Bytes | SHA-256                                                            |
| ------------- | ------: | ------------------------------------------------------------------ |
| Univer Sheets | 7611524 | `5d8360c0008789271372c8482dea685b24efebf3b01cb41dd43443811ae97564` |
| Google Sheets | 4839169 | `b1063973e1666a99491f688eeaf0fa96f91ba28d7bac83498fd40b8b4c6b952c` |
| Google Sheets | 3117465 | `a0bec6ef9d69cbb6ba356ac32d331d2d2ca21bb2c789d985ea4176983ba58c1e` |
| Google Sheets | 2813673 | `580a55c9836801eeafae226fdfd01da96316e1c73e0836698a98b17a7eca7084` |
| Google Sheets | 2704980 | `b9bfd07d5af9831926fe9aa900236112585a0191551e153f7df4c242755aa7ee` |
| Google Sheets | 1619143 | `52531b30c889691337aa9ccb7688753f3dec4087304e2a88676ba9fd9b10fd29` |
| Google Sheets | 1076232 | `774f4f5135df54fc7c112c6c26108e094cbff5947107b84d5fc9d3e2c31ba0c5` |

- Start in A1. Enter A28 in the name box. Time the Enter key. Verify the selected name is Sean.
- Start independently in A2. Time Command-Shift-Down from the down arrow keypress. Verify A2:A31 and all 30 names in order.

Time runs from keydown to the second consecutive animation frame with the requested address and grid focus. After each run we checked the highlighted row headers against the reference capture and compared the copied text. All 24 measured selections passed. Copy outlines can change cell shading. No pageouts or swap activity occurred during the pairs. A frame or less can separate the medians. Avoid generalizing to editing, calculation or file handling.

| Task in milliseconds |    1 |    2 |    3 |    4 |    5 |    6 |
| -------------------- | ---: | ---: | ---: | ---: | ---: | ---: |
| Google Sheets jump   | 11.3 | 13.6 | 14.2 | 13.3 | 13.7 | 18.0 |
| Univer Sheets jump   | 32.1 | 18.0 | 23.5 | 24.1 | 18.6 | 33.1 |
| Google Sheets range  | 26.2 | 23.1 | 24.2 | 28.0 | 19.9 | 25.3 |
| Univer Sheets range  | 28.7 | 28.3 | 20.3 | 19.3 | 17.1 | 24.4 |

### Earlier preset demo, excluded from scores

December 20, 2026 · M5 Pro · Chromium 153.0.8010.12. The demo revision was unrecorded. Timing for its jump included entering the address.

Use the [Google Sheets quickstart](https://developers.google.com/workspace/sheets/api/quickstart/nodejs) Class Data sheet and the same 186 fields in the [official Univer Sheets preset demo](https://office.univer.ai/playground/sheets/basic-via-preset). Start in A1, click the name box, type E28 and press Enter. Separately, start at A2 and press Command-Shift-Down to select all 30 entries. Start timing at mouse down or keydown. Require the expected address and focus for two consecutive frames. Check the formula bar for Physics or Alexandra and the range count for 30.

| Task                |    1 |    2 |    3 |    4 |    5 |    6 |
| ------------------- | ---: | ---: | ---: | ---: | ---: | ---: |
| Google Sheets jump  | 25.7 | 37.7 | 33.4 | 27.1 | 32.6 | 27.7 |
| Univer Sheets jump  | 32.7 |   37 | 26.6 | 35.2 | 29.4 |   28 |
| Google Sheets range | 30.4 | 28.2 | 22.2 | 29.3 | 34.5 | 34.3 |
| Univer Sheets range | 17.7 | 30.1 | 31.5 | 32.3 | 25.7 | 27.4 |

All 24 endpoints passed. The two web builds had different styling, and synchronization was disabled. This compares the selection controls only. Differences of about a millisecond cannot establish a consistent lead.

### Adobe PDF Embed API and PdfCraft

We opened the same [seven-page brochure](https://acrobatservices.adobe.com/view-sdk-demo/PDFs/Bodea%20Brochure.pdf) in Adobe’s [Full Window demo](https://acrobatservices.adobe.com/view-sdk-demo/index.html#/view/FULL_WINDOW/Bodea%20Brochure.pdf) and PdfCraft 0.23.2. Adobe’s demo uses PDF Embed API 4.43.1_3.2.16-c8fdbf77. This was a demo of the embed, separate from Acrobat.

After warmup, we alternated six pairs in 1440 × 920 windows. We checked for the panel title and four thumbnails, then entered page four and checked the heading, table, photo and page number.

## Reading a document and moving between slides

On December 20, 2026, we tested these web viewers in Chromium 153.0.8010.12 on a shared M5 Pro running macOS 27.2. We started each task with the file open. The two studies overlapped. We used the same public file URLs for Microsoft’s viewers and local downloads. We could not verify the bytes Microsoft cached.

### First and last pages

Open the [eight-page sample](https://calibre-ebook.com/downloads/demos/demo.docx) in [Word’s web viewer](https://view.officeapps.live.com/op/view.aspx?src=https%3A%2F%2Fcalibre-ebook.com%2Fdownloads%2Fdemos%2Fdemo.docx) (16.0.20815.41001) and WordCraft 0.21.0. Press Ctrl+End from the title. Check the final sentence and the fourth list item on page eight. Press Ctrl+Home from that page and check the document title. WordCraft reported one missing font.

After warmup, we kept six alternating pairs per task. Uneven disk activity excluded five of eleven jumps to the end and one of seven returns. We checked the destination, the absence of the previous marker and a confirmation frame. All 120 retained image checks passed.

### Slide navigation

We opened [Microsoft’s sample presentation](https://raw.githubusercontent.com/microsoft/markitdown/main/packages/markitdown-ocr/tests/ocr_test_data/pptx_image_middle.pptx) in PowerPoint web (script build 162081445608_PptScripts) and DeckCraft 0.20.0. We recreated the two slides in Open Slide 2.6.0 and verified the titles and embedded PNG after reopening. Fonts and margins differed.

We clicked from Introduction to Architecture and back. Each destination had to match the expected title and diagram area. We excluded warmup and seven of thirteen rounds with swap-ins. Two of those rounds also had uneven disk activity. The six retained rounds cover all six possible viewer orders.

## Keyboard selection

On December 20, 2026, we opened [Microsoft’s Financial Sample](https://download.microsoft.com/download/1/4/E/14EDED28-6C58-4055-A65C-23B4DA81C4DE/Financial%20Sample.xlsx) in the [Excel web viewer](https://view.officeapps.live.com/op/embed.aspx?src=https%3A%2F%2Fdownload.microsoft.com%2Fdownload%2F1%2F4%2FE%2F14EDED28-6C58-4055-A65C-23B4DA81C4DE%2FFinancial%2520Sample.xlsx) and GridCraft web 0.20.0. The [Univer Sheets demo](https://office.univer.ai/playground/sheets/basic-via-preset) received the same 11,216 cell values through its API. Formatting and table metadata differed. GridCraft used 85% zoom. Microsoft’s server copy could not be checked byte for byte.

Playwright 1.63.0 drove Chromium 153.0.8010.12 at 1440 × 920 on a shared M5 Pro. Excel reported frame versions 16.0.20813.42305 and 16.0.20424.15170. Univer loaded index-RqcwQCGc.js. We moved right from D10, then extended the selection down from E10 with Shift. E10 contained 1899 and E11 contained 1545. We confirmed the selection twice.

After six warmups we kept four of 19 navigation starts and four of ten range starts. Two navigation rounds stopped early. We discarded whole rounds for a disk activity spread of at least 0.50 MB (eight navigation, five range), network events during an action (three navigation) or swap-ins anywhere in the round (two navigation, one range). Some requests ran between actions. The remaining orders were uneven. With E for Excel, G for GridCraft and U for Univer, navigation ran UGE, GUE, EUG, UEG and selection ran EGU, UGE, EUG, UEG. GridCraft never went first for range selection.

## Acrobat web and PdfCraft

On December 20, 2026 we opened the [Dyness STACK100 Quick Installation Guide](https://acrobat.adobe.com/id/urn:aaid:sc:EU:0236660b-a452-4885-8527-df22cfe1a4b3) in the signed-out Acrobat web reader (app 4.47.0_2.544.0, viewer 4.13.0_1.2356.0) and PdfCraft Web 0.23.2. We passed the same 15-page PDF from the response to the file chooser in memory. Both checks returned 3,034,984 bytes and SHA-256 `da0237222b6fbd8c9c62277c03056d980395a8736543dc236145169cd9b5e00c`. This measures the shared document reader separately from the PDF Embed API demo above.

We warmed both readers, then worked offline on a shared M5 Pro running macOS 27.2, Playwright 1.63 and headless Chromium 153.0.8010.12. We moved from page one to two and back. We checked the page number and three document regions, then confirmed the same result after 570 ms.

After four warmups we kept six of 47 Next pairs and five of 28 Previous pairs. Of 75 starts, 63 failed checks for disk differences (58), load (14), swap-ins (12), repeated input records (10) or interruption (1). Reasons overlap. One Next pair came from a fresh session with both readers warmed again. Each reader went first three times for Next. Previous split three to two.

We excluded one more return pair because three key PdfCraft frames were lost during cleanup. The 11 retained pairs have the key images for both readers.

## Open Slide text export

Open Slide 2.6.0 offers two PowerPoint downloads. On December 20, 2026, we chose **Download → Export as PPTX**. The [exported deck](fixtures/openslide-text.pptx) contains nine native text boxes across three slides. **Export as image PPTX** is a separate option. We did not test that option.

We ran the local Store build of [Open Slide](https://github.com/open-slide/open-slide/tree/94bd950352398dff9066ef6962dc7b26428fdf9b) in an isolated WebKit view on an M4 Max. In a new deck we replaced the label, heading and body on each starter slide and cleared the starter note. We used scripted input on the editor controls, reloaded the page and checked all nine strings before downloading the file.

| Slide | Label | Heading     | Body          |
| ----- | ----- | ----------- | ------------- |
| 1     | A01   | North ridge | Amber marker  |
| 2     | B02   | East harbor | Blue beacon   |
| 3     | C03   | South trail | Green lantern |

To check the file, unzip the deck and follow the slide order in `ppt/presentation.xml` through `ppt/_rels/presentation.xml.rels`. Each slide in `ppt/slides/` contains three `p:sp` shapes marked `txBox="1"`. The `a:t` elements contain the strings above. None of the slides contains a picture. The x and y offsets, widths and heights of all nine boxes matched the editor’s 1920 × 1080 layout after scaling to the deck’s 12,192,000 × 6,858,000 units and rounding.

WebKit logged one missing-file sandbox warning. The download completed and the archive passed its integrity check. The 8,222-byte file has SHA-256 `fb1ffe3d25a6eec9cee37ac4679e6a2508ae3e1bbea08cfde22f436eb67d64b1`.

On a copy, we changed the title in `ppt/slides/slide2.xml` from “East harbor” to “West harbor” by editing its `a:t` element. We reopened the ZIP archive and parsed all 16 XML parts. The other 15 parts matched byte for byte, the other eight text strings stayed the same and all 36 position and size values were unchanged. The [practice deck](../../../../public/store-preview/samples/openslide-text.pptx) is the original export, before that edit.

This check covers the structure of a text-only export. We did not open the file in PowerPoint, check font rendering there, test charts or animations, or measure performance.
