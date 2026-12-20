# Editing a coastal bird survey

On December 19, 2026, we ran four trials per editor on an Apple M5 Pro using macOS 27.2 (26B123), Chrome 159.0.8154.110 in headless mode, Playwright 1.66.1, Node 24.14.0 and Poppler 26.10.0. The files describe a fictional survey. The measurements cover scripted workflows in a browser. They include input delays, browser automation and time spent waiting for the interface. They do not measure app launch or isolated computation.

**The M5 was shared.** Other jobs were active, including model training. The fourth trial overlapped part of the preceding batch. These short runs show whether an example worked under those conditions. They cannot establish which product is faster. This batch did not measure Microsoft Office, Acrobat or Pitch. See the [separate Google checks](#google-docs-and-google-sheets) for the two signed-in workflows on another Mac.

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

The same fictional survey supplied the text and counts. The Google and M5 tests used different input paths, delays and machines under variable background load. We keep each set of measurements separate. No Microsoft workflow is included.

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
