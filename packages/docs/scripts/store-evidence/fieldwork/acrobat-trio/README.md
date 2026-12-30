# Adobe Acrobat, PdfCraft and ONLYOFFICE Document Editor speed test

December 28, 2026

We timed three page-organization jobs in a 600-page PDF across Adobe Acrobat 26.003.22210 (Mac app, generative AI features off, local saving enabled without online storage prompts), PdfCraft 0.23.2 (web edition served locally in Google Chrome 159.0.8154.113, signed out, separate clean profile, no outside network) and ONLYOFFICE Desktop Editors 10.0.0 (build 564, Mac app, signed out). All three ran on the same Mac with an Apple M4 chip, 16 GB of memory, macOS 26.6.2 and a 1920 x 1080 display.

[All 27 times in milliseconds](runs.csv)

## Files

- `atlas-copy.pdf`: 600-page PDF built from three copies of NASA’s 200-page _Earth at Night_ (SHA-256 `f04cd21798b5dfe88367520c8f53851037fc7f38ae058746d6518fcd88e7d82b`).
- `roman.pdf`: 31-page PDF from NASA’s _Expanding Our View_ (SHA-256 `0b7301e70c840f3ea36a7884bee03cc0529c53fc53064baf0c7c6cb06812a330`).

NASA does not endorse this test.

## Jobs and round order

Each counted run started with a fresh launch of the tested app and the 600-page PDF already open, with neither of the other two apps running. Rounds rotated app order:

- Round 1: PdfCraft, ONLYOFFICE, Acrobat
- Round 2: ONLYOFFICE, Acrobat, PdfCraft
- Round 3: Acrobat, PdfCraft, ONLYOFFICE

1. **Save 56 of 600 pages as a new PDF (extract):** save pages 444 to 499 (56 pages) to a new PDF.
2. **Add a 31-page PDF at the end of a 600-page PDF (merge):** pick and open `roman.pdf` inside the clock in all three apps (Acrobat Insert Pages from File, PdfCraft Organize pages -> Insert, ONLYOFFICE Cmd+O then copy and paste pages), append all 31 pages after page 600 (631 pages total) and save.
3. **Turn, delete and move pages in a 600-page PDF (organize):** delete pages 4 to 33, rotate original page 3 by 90 degrees clockwise, move what are then pages 20 to 39 to the front (570 pages total) and save.

## Results in milliseconds

| Job (rounds 1 to 3, **median**)                | Adobe Acrobat               | PdfCraft                        | ONLYOFFICE Document Editor      |
| ---------------------------------------------- | --------------------------- | ------------------------------- | ------------------------------- |
| Save 56 of 600 pages as a new PDF              | 3468, 3327, 3250 (**3327**) | 2449, 2346, 2423 (**2423**)     | 72278, 71606, 72595 (**72278**) |
| Add a 31-page PDF at the end of a 600-page PDF | 5866, 5870, 5853 (**5866**) | 4700, 4659, 4456 (**4659**)     | 8792, 9298, 9001 (**9001**)     |
| Turn, delete and move pages in a 600-page PDF  | 5784, 5811, 6140 (**5811**) | 11543, 12033, 11963 (**11963**) | 21591, 21362, 21011 (**21362**) |
| Score                                          | **85.05**                   | **79.06**                       | **17.22**                       |
| Grade                                          | **B**                       | **B**                           | **D**                           |

Scoring: for each job, divide an app’s median by `(fastest median + 100 ms)`, clamping values below 1 to 1; the score is `100 / geometric mean` across all three jobs (A >= 90, B >= 75, C >= 50, D < 50). Every job took at least one app over a second. The largest spread across rounds `(max - min) / median` was 6.55% (Acrobat extract), well under the 15% repeat threshold, so no extra rounds were needed.

## How we timed and checked it

- Scripted clicks and keys ran against each app while the screen was recorded at 30 fps (1920 x 1080). Before the first input of each run, six white-and-black calibration flashes synchronized wall time to video time; the calibration patch was removed before timing started.
- Each action’s time runs from input to the last real screen change in the app window before the next input, including late UI changes and excluding typing, pointer travel and idle settle waits (up to 30 s settle windows after page deletes or moves).
- The final save step ends at the later of the last real save screen change and the completed output file’s modification time on disk.
- Every saved PDF (27 of 27) was checked page by page with macOS PDFKit (script below) against `atlas-copy.pdf` and `roman.pdf` for page count (56, 631 and 570), normalized page text, page dimensions and rotation. All 27 passed with 0 mismatches and 0 invalid runs.

## Notes, sensitivity checks and limits

- **Opening and file picking:** The 600-page PDF was already open before the clock started in all three apps. Picking and opening the 31-page PDF (`roman.pdf`) during merge is inside the clock for all three apps (ONLYOFFICE opened it via Cmd+O rather than preloading it). Opening the 600-page PDF itself, jumping between pages and deleting one page are timed separately in the [four-app PDF test](../pdf-editors/README.md) and are not pooled with these grades.
- **App workflow differences:** In ONLYOFFICE we widened the thumbnail pane (timed for extract and organize), zoomed out and deleted the remaining 544 pages in batches. For Acrobat, we counted scrolling while dragging. Once the page stopped scrolling, the script waited before moving the pointer again. We subtracted 4,166, 4,167 and 4,100 ms from the original 9,950, 9,978 and 10,240 ms. An independent reader measured 4,150, 4,133 and 4,100 ms. Using those intervals also gives PdfCraft a B (79.2). The intervals used for scoring, in seconds, were 97.467 to 101.633, 97.633 to 101.800 and 97.700 to 101.800. PdfCraft’s merge selects all pages before inserting so the 31 pages append at the end.
- **Independent blind endpoint review:** An independent review read step endpoints from the screen recordings without seeing the timer’s numbers (keeping the timer’s end on the final save step when disk write completion was later, since file writes are not visible in video). That review produced medians of 2374 / 4641 / 11130 ms for PdfCraft (B), 3485 / 5819 / 6077 ms for Adobe Acrobat (B) and 72176 / 8919 / 21096 ms for ONLYOFFICE Document Editor (D) after the same idle-time adjustment, keeping every letter grade unchanged and covering PdfCraft’s slow UI fades. Differences over 250 ms came mainly from tooltips in PdfCraft’s organize run and ONLYOFFICE’s pane-widening step; the automated timer’s values stay the published ones.
- **Frame-rate sensitivity check:** Adding 17 ms per step (half a 30 fps frame) changes no letter for any subset of apps. Adding 57 ms per step moves Acrobat to an A (91.53) only if PdfCraft alone is charged; charging both or all three leaves all letters unchanged.
- **Independent 201-page extraction failure:** In two separate Chrome tests with PdfCraft web 0.23.2, saving pages 100 to 300 (201 pages) of a 600-page PDF produced no file and no error message within 90 and 300 seconds, respectively. See the [separate extraction observation](../../../../app/components/store-site/guides/comparisons/acrobat.ts).
- **Relation to earlier tests:** This three-app test replaces the December 26 two-app [Acrobat and PdfCraft test](../acrobat-pdfcraft/README.md) as the source of the main Acrobat comparison speed grades. The December 28 [four-app PDF test](../pdf-editors/README.md) (PdfCraft, ONLYOFFICE, Stirling PDF and Preview) covers different jobs and remains separate.

## Reproducible output verifier

Run on macOS from a directory containing `atlas-copy.pdf` and `roman.pdf` with `osascript -l JavaScript check.js <extract|merge|organize> <output.pdf>`:

```javascript
ObjC.import("PDFKit");
function run(argv) {
  const [job, file] = argv;
  const kit =
    ObjC.unwrap($.NSFileManager.defaultManager.currentDirectoryPath) + "/";
  const load = (p) => {
    const d = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(p));
    if (d.isNil()) throw new Error("cannot open " + p);
    return d;
  };
  const sig = (d, i) => {
    const p = d.pageAtIndex(i);
    const t = ObjC.unwrap(p.string) || "";
    const b = p.boundsForBox(1);
    return {
      k:
        t.replace(/\s+/g, "") +
        "|" +
        Math.round(b.size.width) +
        "x" +
        Math.round(b.size.height),
      r: ((p.rotation % 360) + 360) % 360,
      t,
    };
  };
  const A = load(kit + "atlas-copy.pdf");
  const R = load(kit + "roman.pdf");
  const O = load(file);
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  let exp;
  if (job === "extract") exp = range(444, 499).map((n) => [A, n]);
  else if (job === "merge")
    exp = range(1, 600)
      .map((n) => [A, n])
      .concat(range(1, 31).map((n) => [R, n]));
  else {
    let l = [1, 2, 3].concat(range(34, 600));
    const m = l.splice(19, 20);
    exp = m.concat(l).map((n) => [A, n, n === 3 ? 90 : 0]);
  }
  let bad = [];
  const n = Number(O.pageCount);
  for (let i = 0; i < Math.min(n, exp.length); i++) {
    const [d, p, turn] = exp[i];
    const s = sig(d, p - 1);
    const o = sig(O, i);
    if (s.k !== o.k || (s.r + (turn || 0)) % 360 !== o.r) bad.push(i + 1);
  }
  return (
    job +
    " pages=" +
    n +
    " expected=" +
    exp.length +
    " mismatched=" +
    bad.length +
    (bad.length ? " first=" + bad.slice(0, 8) : "") +
    (n === exp.length && !bad.length ? " PASS" : " FAIL")
  );
}
```
