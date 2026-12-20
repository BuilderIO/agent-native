# What survived an Office file round trip?

[All 60 files and their results](cases.csv) · December 2026 · Apple M5 Pro

Each editor preserved the fields we checked in all 20 of its files. But **two files kept the right text and showed the wrong characters**. WordCraft displayed boxes for 東京 in W10 (“São Paulo — 東京 · €35”). DeckCraft did the same in P15 (“Montréal · 東京 · São Paulo”) and reported a Calibri substitution. The boxes appeared on import and again after reopening. The saved XML still contained 東京. We couldn’t tell whether the font environment or the app caused the problem. Check a page or slide with your own fonts before sharing it.

The cases are synthetic and share templates. They exercise selected features, so 20 of 20 does not predict the percentage of your files that will work. We ran the web builds locally in headless Chromium. We didn’t test Microsoft Office, cloud services or the packaged desktop installer. A blank visual note means no finding was recorded. It does not certify a visual match.

## What counted as a pass

We opened each source file and exported an unedited copy. Then we edited the original in memory, saved it, opened that save in a fresh browser context and exported again. We checked all three outputs against the original file or the expected edit. The first export tests reading and writing together. It cannot tell us which step caused a difference.

| App              | Edit                                                   | What we checked                                                                                                                                                                                                                                                             |
| ---------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GridCraft 0.20.0 | Set C6 to 158 in each XLSX workbook.                   | Cell labels, inputs, eight formulas per file and their stored results. [Python calculations](grid.py.txt) supplied independent answers for 20 formula patterns. We allowed a relative or absolute error of 1 in 10 billion. MIN and COUNT intentionally kept their results. |
| WordCraft 0.21.0 | Add “Final ” to each DOCX title.                       | Paragraph and table order, text, headings, list levels, breaks, tabs, links, bookmarks, alignment and selected text styles. We ignored ordinary splitting of text into separate XML runs.                                                                                   |
| DeckCraft 0.20.0 | Delete the middle slide of each three-slide PPTX deck. | Slide order, text, shapes, dimensions and positions rounded to a tenth of a point, selected styles, links, tables, notes and chart data where present. We used PowerPoint export because the default save creates a native project.                                         |

The [checker](check.py.txt) caught all [six deliberate changes](controls.py.txt), including a wrong formula, a wrong cached value and a changed shape. A separate [package audit](audit.py.txt) checked archive integrity, XML parsing and internal link targets in 60 sources and 180 outputs. These checks do not cover every Office feature, page layout or every pixel.

## Repeat the checks

Start here in a checkout on macOS with Bash, Python 3.10 or newer and Node.js 22 or newer. The harness uses Mac keyboard shortcuts and English menus at 1440 × 920. Setup needs internet access. The [browser harness](guest.mjs.txt) serves each build over loopback, blocks external page requests and disables service workers. Use a fresh directory for each run so older downloads can’t mask failures.

```bash
set -eu
work=$(mktemp -d)
for file in *.txt; do cp "$file" "$work/${file%.txt}"; done
cp ../pins.json cases.csv "$work/"
mkdir "$work/fixtures"
cp ../fixtures/counts.xlsx ../fixtures/brief.docx "$work/fixtures/"
cd "$work"
npm install --ignore-scripts
npx playwright install chromium
python3 fetch.py
bash replay.sh
```

[Package versions](package.json.txt) pin Playwright and PptxGenJS. [Release pins](../pins.json) supply the three downloads and SHA-256 checksums. The generators build [workbooks](grid.py.txt) from [counts.xlsx](../fixtures/counts.xlsx), [documents](docs.py.txt) from [brief.docx](../fixtures/brief.docx) and [decks](slides.cjs.txt) from scratch. The [runner](run.mjs.txt) uses fixed waits and click positions. If automation misses a control, inspect the screenshots before attributing a failure to the app.

Compare the first six columns of `cases.csv` with `replay.csv`. A missing output is a skip. For mismatches, `diff.json` lists the expected and observed fields. The original CSV’s last column records a human-readable visual check from the first run only. Inspect the new W10 and P15 screenshots in `shots/` yourself because installed fonts can change what appears.

## Can someone else edit the export?

We used separate Python libraries to make a second edit to each of the 60 final exports. We saved those changes in memory and opened them again with the same library. All 60 passed. These libraries read and write Office formats. They do not run Microsoft Office or test how it draws a slide or page.

- **GridCraft.** We changed C6 from 158 to 200. All 160 formulas remained intact. This second pass checks the expressions only. openpyxl does not recalculate their results. The original GridCraft test above checked calculated values.
- **WordCraft.** We replaced “Final” with “Approved” in all 20 headings and read each revised heading back.
- **DeckCraft.** We edited 40 slide titles. In P12 and P13 we also replaced the data series in four charts and read back the revised values (50, 25, 39). In P17 both retained slides kept their link destinations but lost the explicit hyperlink color setting. Compare hlinkClr in the source and exported slide XML. We did not determine whether the appearance changed.

Download the three export archives from the report, or use the copies in `packages/docs/public/store-preview/samples/office`. Run this [check](handoff.py.txt) from that directory in a fresh virtual environment.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install python-docx==1.2.0 openpyxl==3.1.5 python-pptx==1.0.2
.venv/bin/python ../../../../scripts/store-evidence/fieldwork/office/fidelity/handoff.py.txt
```
