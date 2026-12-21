# Editing a coastal bird survey

The [current selection results](#selecting-cells) compare Google Sheets with the [Store build of Univer Sheets](../../../../../../mods/univer/SOURCE.md). Earlier demo and mixed-edition observations below are historical. Microsoft Office browser runs are excluded from desktop grades.

On December 19, 2026, we ran four trials per editor on an Apple M5 Pro using macOS 27.2 (26B123), Chrome 159.0.8154.110 in headless mode, Playwright 1.66.1, Node 24.14.0 and Poppler 26.10.0. The files describe a fictional survey. The measurements cover scripted workflows in a browser. They include input delays, browser automation and time spent waiting for the interface. They do not measure app launch or isolated computation.

**The M5 was shared.** Other jobs were active, including model training. The fourth trial overlapped part of the preceding batch. These short runs show whether an example worked under those conditions. They cannot establish which product is faster. This batch did not measure Microsoft Office, Acrobat or Pitch. We tested [Google](#google-docs-and-google-sheets) and [Microsoft](#microsoft-365-for-the-web) web editors separately on an M4.

## What survived on the M5

| Editor                   | Scripted task                                     |   Median | Result across four runs                                                                                            |
| ------------------------ | ------------------------------------------------- | -------: | ------------------------------------------------------------------------------------------------------------------ |
| WordCraft 0.21.0         | Type “Annual ” before the heading and save a DOCX | 696.5 ms | All body text matched after the change. One font was unavailable. We did not score the layout.                     |
| GridCraft 0.20.0         | Replace the summer count and save an XLSX         |   795 ms | All eight SUM formulas survived. The total for the estuary rose from 478 to 488.                                   |
| DeckCraft 0.20.0         | Select slide two and export the deck as a PDF     |   847 ms | The three pages kept all six lines of text in order. An Arial substitution warning appeared.                       |
| PdfCraft 0.23.2          | Rotate the first page and download the PDF        | 518.5 ms | The first page turned 90° clockwise. The other pages stayed upright and all six lines survived.                    |
| Univer Sheets Core 1.6.3 | Paste a table, enter a formula and fill it down   |   780 ms | The eight calculated totals added up to 2,631. This used the public preset in a minimal host, without file export. |
| Open Slide 2.6.0         | Create a deck, edit two fields, save and reload   |   811 ms | The title and subtitle returned in the same browser context. This does not establish cloud sync.                   |

[Each recorded run](raw.ndjson) includes a UTC timestamp, elapsed milliseconds and the checks performed. Trial numbers refer to batches. The December 20 UTC timestamps fall on December 19 Pacific time. The output names identify generated files on the test machine. The original downloads and browser builds are not included.

- For the four Craft apps, **openMs** starts at Command-O in an already running editor and stops at the first screenshot poll showing a fixture-specific color. Automated file selection and polling are included. After a separate 450 ms pause, **taskMs** begins with the first edit or selection and ends when Playwright finishes saving the download. Output validation and captures follow. Disabling the native file picker activates the browser download fallback.
- WordCraft input included a 55 ms delay per character. In an exploratory GridCraft run some digits were lost with unpaced keyboard input. The recorded tests left 115 ms between digits. Scripts include additional waits. The GridCraft change was only made to the XLSX. Univer used the original counts.
- Univer timing begins at paste with the clipboard ready and ends after reading and checking the eight totals. Open Slide timing starts at New deck and ends when both strings appear after reload. The intermediate save time is part of that interval.
- The four Craft builds came from the [pinned releases](pins.json). Open Slide used a local Store build of [this revision](https://github.com/open-slide/open-slide/tree/94bd950352398dff9066ef6962dc7b26428fdf9b) with base patch digest `62c2afb284d32789fcf68810593f2a1e5814425622250ec035b7a244eec35d66`. Repeating that exact run requires the matching Store build. We have not tested the packaged desktop installer here.

## Repeat the tests

Use a clean copy of this directory on macOS. You need the tools listed above, Chrome, curl, unzip and pdftotext. The scripts use Command shortcuts, a 1440 × 920 CSS viewport and 1.5 device scale. If a control moves, inspect the captured screen before interpreting a failure. Setup requires access to npm and GitHub. During the measurements, each fresh browser context is restricted to its local test site.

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

Inspect the new raw.ndjson for failed checks before calculating medians. Sort the four task times for each editor and average the middle two. The page screenshots come from trial four, with the Word and PDF documents reopened separately. We dismissed the DeckCraft font notice for the screenshot and narrowed the Univer viewport after validation.

## Google Docs and Google Sheets

December 19, 2026 · Apple M4 · Google’s web editors in Chrome · [All attempts](google-runs.json) · [Expected Sheets output](google-totals.tsv)

The same fictional survey supplied the text and counts. The Google and M5 tests used different input paths, delays and machines under variable background load. We keep each set of measurements separate.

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

We used the same fictional survey as the M5 checks. These results cover the web editors. Timing includes the scripted input, pauses, menus and network waits. The hardware, input methods and validation steps differ from the M5 runs. Compare the saved results across editors. The medians below describe just this run.

| Task                           | Valid attempts |      Median | What we checked                                                                |
| ------------------------------ | -------------: | ----------: | ------------------------------------------------------------------------------ |
| Word heading and DOCX download |         4 of 6 |    3,235 ms | All seven paragraphs matched the expected text.                                |
| Excel edit and XLSX download   |         4 of 7 |    1,928 ms | C6 changed to 158, all eight SUM formulas survived and F6 recalculated to 488. |
| Excel paste and fill           |         4 of 6 |    4,145 ms | All 54 displayed values matched, including the eight original totals.          |
| PowerPoint PDF download        |         4 of 5 |    3,488 ms | Three upright pages retained all six lines in order.                           |
| PowerPoint new slide           |         4 of 9 | 20,538.5 ms | The saved title and subtitle reappeared after reload.                          |

To repeat, use disposable copies of the linked files. Start each attempt from the original content. A null time marks an excluded attempt. Automation mistakes, missed confirmations and interrupted checks do not establish an app failure rate.

- **Word** (`word`). In [brief.docx](fixtures/brief.docx), type “Annual ” at the start of the first heading with 55 ms between keystrokes. Pause 220 ms and choose File → Create a Copy → Download a copy. Time from the first character through download, including confirmation. Compare the seven paragraphs against the input with only the prefix added. The first two attempts missed confirmation.
- **Excel** (`xlsx`). In [counts.xlsx](fixtures/counts.xlsx), change C6 from 148 to 158 with 115 ms between digits, commit the edit, wait 220 ms and download a copy. Stop the clock at download. Inspect C6 and the formulas and cached values in F2 through F9. One attempt edited the wrong row, and two stopped during setup. The last two runs included a check of C6 before timing.
- **Excel paste** (`tsv`). Clear A1 through F9 while retaining formatting. Paste [counts.tsv](fixtures/counts.tsv) at A1, type `=SUM(B2:E2)` into F2 at 45 ms intervals and fill down through F9. Time from paste through checking the copied range against [these values](google-totals.tsv). Normalize line endings. The first attempt missed the paste and the second rejected Windows line endings.
- **PowerPoint** (`pdf`). Open [coast.pptx](fixtures/coast.pptx) on slide one. Select slide two and choose File → Export → Download as PDF. Time from selection to download. Compare the text on each page against [coast.pdf](fixtures/coast.pdf) and check rotations with `pdfinfo`. The first attempt missed the download action.
- **New presentation** (`new`). Create a blank presentation with “Coastal bird survey” as the title and “Eight stations along the western shore” as the subtitle. Save, then reload the page. Check that the presentation has one slide, the title is present and the slide area matches the [reference image](slide-reference.png). We verified both fields before reloading, then compared the rendered pixels. The clock includes launch, a five-second wait, ownership checks, naming, typing, saving and reload validation. Keep these times separate from Open Slide’s local reload test. The early attempts needed a manual correction, timed out or exposed placeholder labels after reload. One setup check could not confirm ownership.

Only synthetic inputs and anonymized observations are included. Exported Microsoft files, account details, private links and scripts tied to the original browser session are omitted.

## Local saves and exports

December 20, 2026 · M4 Max · [All 30 timings in milliseconds](local.json) · [Validator](verify-local.mjs)

Five fresh local copies per app. Microsoft Office for Mac 16.118.26121439 ran first, then WordCraft 0.21.0, GridCraft 0.20.0 and DeckCraft 0.20.0 in fresh headless Chrome 159.0.8154.108 contexts. Each round rotated through the three files. The Craft builds used local downloads with the file picker API hidden. The machine was shared.

Start the timer on the final Save shortcut or PDF export click. Stop after the first successful validation. Office automation checked the front window and polled at roughly 10 ms intervals. Craft used Playwright download transfer. These observations include automation, transfer and validation time. They exclude opening, editing, menu navigation and setting export options. Different drivers and file paths limit comparisons of intrinsic speed.

1. Prefix the title in [brief.docx](fixtures/brief.docx) with “Annual ” and save. Check the concatenated text.
2. Replace C6 in [counts.xlsx](fixtures/counts.xlsx) with 158 and save. Check eight formulas and their cached totals including 488 in F6.
3. Export [coast.pptx](fixtures/coast.pptx) to PDF, using Best for printing in PowerPoint. Compare the three pages’ text in order against [coast.pdf](fixtures/coast.pdf). This does not check layout.

Run from this folder with Node, unzip and Poppler installed. Pass 0 for DOCX, 1 for XLSX or 2 for PDF, followed by the output path.

```sh
node --input-type=module -e 'import {verify} from "./verify-local.mjs"; console.log(verify(Number(process.argv[1]), process.argv[2]))' 1 /path/to/edited.xlsx
```

All 30 outputs passed a second check. WordCraft and DeckCraft showed font warnings. GridCraft retained a modified indicator after downloading. The [earlier web trials](#microsoft-365-for-the-web) use different timing boundaries and stay separate.

## Recalculating a larger table in Univer Sheets

[Paired observations in milliseconds](univer-scaling.csv) · December 20, 2026 · M2 Pro, Univer Sheets 1.6.3, Chromium 156.0.8078.4, Playwright 1.62.1

Six pairs alternated which sheet size went first after one excluded warmup pair.
A synthetic clipboard event passed through the app’s paste handler. Timers ended when the canvas
received the expected values. Each sheet passed checks for cell content, dependent formulas,
an unrelated edit and undo. All 12 totals rose by 80, from 601 to 681 for 24 rows and
from 23,979 to 24,059 for 960 rows. These trials measure one app and include automation.
They do not establish a relative speed grade or physical display latency.

## December 20 shared-load measurements

The [individual measurements in milliseconds](shared.json) are in trial order within each task. We used Playwright 1.63.0 with headless Chromium 153.0.8010.12 on a 48 GiB M5 Pro running macOS 27.2. The viewport was 1440 × 920 at 1× for the document, workbook and presentation runs. Other jobs used the same machine throughout. These timings include automation. The separate local save comparison above uses different boundaries.

### Large files

WordCraft 0.21.0 and GridCraft 0.20.0 ran offline in separate browser processes, in fresh contexts. Import, edit and save overlapped in all seven retained pairs. The corresponding entries in the two series refer to the same pair. Six of 13 completed pairs had swap-ins during the timed window and were excluded. We also excluded warmups, setup failures and an interrupted pair. Swap-ins during validation after the final timed window did not affect admission.

- Import ran from Command-O through file selection to the first screenshot matching the document title or worksheet marker. Edit ran from the first input to the updated marker. Matching required 94% agreement in the changing pixels. Save ran from Command-S to completion of the local download. Full-file checks followed.
- WordCraft added “Final ” before “Project handoff” in a 22,360-word document. All seven saved files kept 753 paragraphs, 750 bold runs and 600 italic runs. The title was the only text change.
- GridCraft changed C6 from 55 to 158 in a workbook with 30,006 cells. We waited two frames after clicking the cell and pressed Enter after typing. Recomputing all 5,000 formulas confirmed 4,993 totals rose by 103. The screenshot established that the cell changed. Recalculation was checked in the saved file.

In a separate series, the official Univer Sheets preset demo ran alongside an audio editor in two isolated offline browsers. We alternated which table size came first, excluded warmups and timed paste, relative formula fill and undo through result verification. Every phase overlapped the audio workload. For each of six runs per size we checked all inputs, formulas and results plus adjacent control cells. This includes verification work beyond the earlier canvas test.

### Presentation editing

DeckCraft 0.20.0 opened 3-slide and 90-slide synthetic presentations in alternating order. Both had two text boxes per slide. The longer file added six vector bars and speaker notes per slide. Import ended at the first verified title screenshot after Command-O and file selection. We selected the second thumbnail, waited two animation frames, pressed Delete and verified the following title. We timed the File menu through Export, Change File Type, PowerPoint Save As and saving the local download. Each output kept the other slides in order. DeckCraft reported a Calibri substitution. The three-slide control runs in milliseconds were as follows.

| Action |      1 |      2 |      3 |      4 |      5 |      6 |
| ------ | -----: | -----: | -----: | -----: | -----: | -----: |
| Open   | 218.98 | 208.82 | 206.14 | 197.16 | 263.61 | 387.35 |
| Delete | 177.59 | 170.48 | 170.82 | 170.76 | 181.20 | 194.66 |
| Export | 239.83 | 215.24 | 174.13 | 239.23 | 365.45 | 362.70 |

Open Slide 2.6.0 did not open the files through the tested shortcut and drop paths. We also created a one-slide presentation in each app using its own template. Open Slide ran first in odd pairs. From a double-click on “Attendance overview” we waited two frames, selected the title, inserted “Coastal bird survey”, clicked away and verified the new title on screen. Export ended at the completed local PPTX download. DeckCraft used the menu path above. Open Slide required Save and confirmation before downloading. An unsaved pilot retained the old title. All 12 exports kept an editable new title. Open Slide also kept instructional copy and a static slide counter. Microsoft PowerPoint was not part of this test.

### Presentation viewing

We alternated the [Pitch Team Bulletin](https://pitch.com/embed/ac0e268f-890a-45eb-a3ef-045ba8ea26f7) public embed and the built-in Product Launch Brief in [Open Slide 2.6.0](https://github.com/open-slide/open-slide/tree/94bd950352398dff9066ef6962dc7b26428fdf9b) with Store patches. From a preloaded deck, each arrow key started a timer that ended on the second frame showing the destination marker. After 450 ms we confirmed the counter and checked that the prior marker disappeared. We excluded one warmup per deck. The 24-slide and four-slide samples have different content and transitions. These measurements show when a marker appeared, without timing complete animations.

The initial viewer runs used different content. Pitch took 27, 9.8, 6.1, 6.9, 6.5 and 16.1 ms forward, and 17.5, 8.1, 6.6, 9.1, 6.5 and 10.2 ms back. Open Slide took 55.99, 51.6, 68.34, 54.29, 66.50 and 57.43 ms forward, and 53.38, 67.13, 62.06, 56.92, 64.08 and 66.78 ms back. These initial results are ungraded.

For the [follow-up navigation runs](shared.json) we recreated Team Bulletin locally in Open Slide and verified the text of all 24 slides after reloading. We used native shapes to approximate the first two slides’ layout and artwork. The same marker checks covered the same slide numbers in both viewers. Six alternating pairs passed after warmup. We excluded one interrupted attempt. Pitch ran in an embedded viewer. Fonts, artwork and delivery differed between the two copies, so we excluded both actions from the grade.

### PDF page rotation

PdfCraft Web 0.23.2 ran on a shared M4 Max in headless Chromium 159.0.8154.6. We alternated the two file sizes after two warmups per size. Command-O through a verified blue page marker included automated file selection. The second timer ran from Organize pages through rotating page one and saving the download. The longer document required two screenshot polls for rotation versus one on the shorter file. Every file kept its page count and text. Only page one rotated 90 degrees. Acrobat required a login or declined access.

| Pages | Open (ms)                    | Organize, rotate and save (ms) |
| ----- | ---------------------------- | ------------------------------ |
| 3     | 439, 359, 370, 340, 448, 357 | 609, 455, 400, 474, 421, 404   |
| 60    | 353, 355, 359, 350, 352, 304 | 760, 716, 583, 706, 582, 589   |

## Reading and selecting on December 20

These tests used Chromium 153.0.8010.12 on a shared M5 Pro running macOS 27.2. We excluded warmups and incomplete sessions and alternated which app went first over six pairs. The tables give milliseconds in pair order. The earlier export and formula tests stay separate.

### Reading a five-page document

Open the same [Chromium help document](https://docs.google.com/document/d/1qUjtKgA7nMv9YGMhi0xWKEojkSITKzGLdIcZgoz6ZkI/edit) in signed-out Google Docs and its DOCX export in WordCraft web 0.21.0. Start at the title with the search box already open. Insert “Invalid JSON” and wait for the first readable matching sentence. Google Docs highlights the text in the body. WordCraft first shows a sidebar snippet. Opening the result in the body would require another click. For the second test, reset to the title and send a 15,000-pixel downward wheel event. Wait for Change history and the last entry to appear.

| Task             |      1 |      2 |      3 |      4 |      5 |      6 |
| ---------------- | -----: | -----: | -----: | -----: | -----: | -----: |
| Docs search      | 231.48 | 241.23 | 225.12 | 223.62 | 238.75 | 228.01 |
| WordCraft search | 205.46 | 168.32 | 174.10 | 221.45 | 159.77 | 173.46 |
| Docs scroll      |  36.50 |  42.32 |  39.82 |  44.47 |  34.90 |  39.41 |
| WordCraft scroll | 327.35 | 303.43 | 318.58 | 339.03 | 304.96 | 331.96 |

All 24 endpoints matched the reference text pixels at the 94% threshold. The times include screenshot polling. Fonts differ. Loading, resets and synchronization were outside the test.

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

We opened the same [seven-page brochure](https://acrobatservices.adobe.com/view-sdk-demo/PDFs/Bodea%20Brochure.pdf) in Adobe’s [Full Window demo](https://acrobatservices.adobe.com/view-sdk-demo/index.html#/view/FULL_WINDOW/Bodea%20Brochure.pdf) and PdfCraft 0.23.2. Adobe’s demo uses PDF Embed API 4.43.1_3.2.16-c8fdbf77. We did not use these measurements to grade the Acrobat app.

After warmup, we alternated six pairs on the shared M5 Pro. Both windows measured 1440 × 920. From page one, we timed the click until the panel title and four thumbnails appeared. For the page jump, we entered 4 before starting the timer, pressed Enter and checked the new heading, table, photo and page number. We used the first persistent matching frame. Document area and frame sampling varied by viewer.

| Viewer task in milliseconds |      1 |      2 |      3 |      4 |      5 |      6 |
| --------------------------- | -----: | -----: | -----: | -----: | -----: | -----: |
| Adobe embed thumbnails      | 25.942 | 36.622 | 31.516 | 44.407 | 37.176 | 27.185 |
| PdfCraft thumbnails         | 67.991 | 64.555 | 56.653 | 66.005 | 63.299 | 59.420 |
| Adobe embed page jump       | 44.224 | 44.217 | 45.676 | 35.515 | 40.995 | 36.664 |
| PdfCraft page jump          | 71.842 | 93.454 | 88.975 | 86.319 | 72.086 | 84.880 |

## Reading a document and moving between slides

On December 20, 2026, we tested these web viewers in Chromium 153.0.8010.12 on a shared M5 Pro running macOS 27.2. We started each task with the file open. Times include screenshot capture and end at the first matching frame. They exclude startup, loading and the later stability check. The two studies overlapped. We used the same public file URLs for Microsoft’s viewers and local downloads. We could not verify the bytes Microsoft cached.

### First and last pages

Open the [eight-page sample](https://calibre-ebook.com/downloads/demos/demo.docx) in [Word’s web viewer](https://view.officeapps.live.com/op/view.aspx?src=https%3A%2F%2Fcalibre-ebook.com%2Fdownloads%2Fdemos%2Fdemo.docx) (16.0.20815.41001) and WordCraft 0.21.0. Press Ctrl+End from the title. Check the final sentence and the fourth list item on page eight. Press Ctrl+Home from that page and check the document title. WordCraft reported one missing font.

After warmup, we kept six alternating pairs per task. Uneven disk activity excluded five of eleven jumps to the end and one of seven returns. We checked the destination, the absence of the previous marker and a confirmation frame. All 120 retained image checks passed.

| Viewer and shortcut, ms |       1 |       2 |       3 |       4 |       5 |       6 |
| ----------------------- | ------: | ------: | ------: | ------: | ------: | ------: |
| Word End                | 271.770 | 270.596 | 290.809 | 289.578 | 272.190 | 275.934 |
| WordCraft End           |  96.122 | 227.735 | 215.028 |  94.691 | 102.386 |  92.330 |
| Word Home               | 304.029 | 274.777 | 274.933 | 273.672 | 263.905 | 308.459 |
| WordCraft Home          | 101.664 |  95.525 |  99.332 | 102.762 | 108.276 |  91.325 |

### Slide navigation

We opened [Microsoft’s sample presentation](https://raw.githubusercontent.com/microsoft/markitdown/main/packages/markitdown-ocr/tests/ocr_test_data/pptx_image_middle.pptx) in PowerPoint web (script build 162081445608_PptScripts) and DeckCraft 0.20.0. We recreated the two slides in Open Slide 2.6.0 and verified the titles and embedded PNG after reopening. Fonts and margins differed.

We clicked from Introduction to Architecture and back. Each destination had to match the expected title and diagram area. We excluded warmup and seven of thirteen rounds with swap-ins. Two of those rounds also had uneven disk activity. The six retained rounds cover all six possible viewer orders. Capture overhead makes small differences hard to interpret.

| Viewer and direction, ms |      1 |      2 |      3 |       4 |      5 |      6 |
| ------------------------ | -----: | -----: | -----: | ------: | -----: | -----: |
| PowerPoint forward       | 78.149 | 43.597 | 37.052 |  36.453 | 41.730 | 40.998 |
| DeckCraft forward        | 86.886 | 54.993 | 92.752 |  66.787 | 49.284 | 94.847 |
| Open Slide forward       | 35.802 | 38.420 | 35.041 |  43.298 | 39.578 | 38.875 |
| PowerPoint back          | 58.227 | 82.413 | 41.872 |  62.115 | 45.937 | 41.961 |
| DeckCraft back           | 99.240 | 49.181 | 83.401 | 100.231 | 49.120 | 92.713 |
| Open Slide back          | 39.727 | 43.597 | 32.739 |  42.022 | 43.820 | 38.525 |

## Keyboard selection

On December 20, 2026, we opened [Microsoft’s Financial Sample](https://download.microsoft.com/download/1/4/E/14EDED28-6C58-4055-A65C-23B4DA81C4DE/Financial%20Sample.xlsx) in the [Excel web viewer](https://view.officeapps.live.com/op/embed.aspx?src=https%3A%2F%2Fdownload.microsoft.com%2Fdownload%2F1%2F4%2FE%2F14EDED28-6C58-4055-A65C-23B4DA81C4DE%2FFinancial%2520Sample.xlsx) and GridCraft web 0.20.0. The [Univer Sheets demo](https://office.univer.ai/playground/sheets/basic-via-preset) received the same 11,216 cell values through its API. Formatting and table metadata differed. GridCraft used 85% zoom. Microsoft’s server copy could not be checked byte for byte.

Playwright 1.63.0 drove Chromium 153.0.8010.12 at 1440 × 920 on a shared M5 Pro. Excel reported frame versions 16.0.20813.42305 and 16.0.20424.15170. Univer loaded index-RqcwQCGc.js. We started just before Right Arrow from D10 or Down Arrow with Shift already held at E10. Timing ended when the first matching screenshot returned. E10 contained 1899 and E11 contained 1545. We checked the selection again after 135 ms outside the timer. GridCraft needed two captures in every retained trial and showed an extra range control. The others needed one capture. These results include polling overhead.

After six warmups we kept four of 19 navigation starts and four of ten range starts. Two navigation rounds stopped early. We discarded whole rounds for a disk activity spread of at least 0.50 MB (eight navigation, five range), network events during a timed action (three navigation) or swap-ins anywhere in the round (two navigation, one range). Some requests ran between actions. The remaining orders were uneven. With E for Excel, G for GridCraft and U for Univer, navigation ran UGE, GUE, EUG, UEG and selection ran EGU, UGE, EUG, UEG. GridCraft never went first for range selection. Times below are rounded to five decimal places at most.

| App             | Task                        | Milliseconds in round order            |
| --------------- | --------------------------- | -------------------------------------- |
| Microsoft Excel | Move from D10 to E10        | 17.96, 21.06379, 5.73208, 5.62221      |
| Microsoft Excel | Extend the selection to E11 | 16.95, 17.97, 11.65092, 31.25383       |
| GridCraft       | Move from D10 to E10        | 198.05, 202.34304, 198.9685, 197.21962 |
| GridCraft       | Extend the selection to E11 | 255.41, 262.08, 256.91958, 256.78621   |
| Univer Sheets   | Move from D10 to E10        | 41.45, 41.64337, 30.65313, 37.35446    |
| Univer Sheets   | Extend the selection to E11 | 34.17, 26.78, 36.49675, 33.38508       |

## Acrobat web and PdfCraft

On December 20, 2026 we opened the [Dyness STACK100 Quick Installation Guide](https://acrobat.adobe.com/id/urn:aaid:sc:EU:0236660b-a452-4885-8527-df22cfe1a4b3) in the signed-out Acrobat web reader (app 4.47.0_2.544.0, viewer 4.13.0_1.2356.0) and PdfCraft Web 0.23.2. We passed the same 15-page PDF from the response to the file chooser in memory. Both checks returned 3,034,984 bytes and SHA-256 `da0237222b6fbd8c9c62277c03056d980395a8736543dc236145169cd9b5e00c`. This measures the shared document reader separately from the PDF Embed API demo above.

We warmed both readers, then worked offline on a shared Apple M5 Pro running macOS 27.2, Playwright 1.63 and headless Chromium 153.0.8010.12. Pages were about 763 pixels wide in a 1280 × 850 window. With the pointer over the page arrow, we measured from mouse-down until the first captured frame showing the correct page number and three matching document regions. Next went from page 1 to 2 and Previous reversed it. The target had to persist through a separate check after 570 ms. Frame spacing was about 17 ms. The decimal places preserve the recorded values.

| Task          | App           | Retained times in milliseconds, in pair order  |
| ------------- | ------------- | ---------------------------------------------- |
| Next page     | Adobe Acrobat | 32.236, 32.645, 31.989, 33.564, 32.882, 31.516 |
| Next page     | PdfCraft      | 61.817, 58.792, 72.965, 73.964, 59.148, 58.869 |
| Previous page | Adobe Acrobat | 32.708, 34.275, 35.442, 33.333, 32.64          |
| Previous page | PdfCraft      | 69.787, 76.563, 64.195, 65.114, 63.687         |

After four warmups we kept six of 47 Next pairs and five of 28 Previous pairs. Of 75 starts, 63 failed checks for disk differences (58), load (14), swap-ins (12), repeated input records (10) or interruption (1). Reasons overlap. One Next pair came from a fresh session with both readers warmed again. Each reader went first three times for Next. Previous split three to two.

We also removed both sides of one Previous pair because cleanup lost three key PdfCraft frames. Keeping its recorded 33.749 and 60.599 ms would give medians of 33.541 and 64.6545 ms, with Acrobat still ahead in all 12 pairs. The 11 retained pairs have the key images for both readers. Some intermediate frames survive only as scores and hashes. These results cover warm navigation in one document and say nothing about opening or editing other files.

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
