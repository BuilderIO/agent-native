# Diagram and whiteboard checks

December 19, 2026, Pacific time. The [18 measurements](results.csv) use UTC timestamps, so they show December 20. We used isolated web sessions in Chromium 159.0.8154.6 on an Apple M4 Max at 1440 × 900. Each action was repeated three times in a fresh context. All 18 result images were checked visually.

The machine was under heavy, uncontrolled load. Several editors ran concurrently, including a separate SQL typing pilot. We excluded that pilot and measured drawDB’s file import separately. Treat these as examples of how the workflows behaved in this session. Editor scheduling, automation delays and different inputs rule out a general speed ranking. They say nothing about installed versions.

| Editor and observed build                                                                         | From prepared editor to timing endpoint                                                         |   Median | Result                                                       |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | -------: | ------------------------------------------------------------ |
| [dbdiagram.io](https://dbdiagram.io/d) · index-BWfvpMi-                                           | Paste [DBML](fixtures/schema.dbml) until the canvas draws authors, books and author_id          |   528 ms | Two tables and a connector                                   |
| [drawDB](https://www.drawdb.app/editor) · index-amlITnMx                                          | Select [PostgreSQL file](fixtures/schema.sql), import and wait for sidebar counts               |   135 ms | Two tables and one relationship. The label was partly hidden |
| [Graphviz Online](https://dreampuf.github.io/GraphvizOnline/) · [script hash](graphviz-build.txt) | Enter [DOT](fixtures/checkout.dot) until the SVG contains all four nodes and both branch labels | 1,528 ms | Available stock leads to Ship and sold out leads to Refund   |
| [Mermaid Live Editor](https://mermaid.live/edit) · 13.0.0                                         | Enter [Mermaid](fixtures/checkout.mmd) until the SVG meets the same criteria                    |    28 ms | Both paths drawn correctly                                   |
| [tldraw](https://www.tldraw.com/) · index-kjZdSszi                                                | Place [three labels](fixtures/board.json), drag two arrows and deselect                         |   843 ms | Five objects survived reload                                 |
| [Excalidraw](https://excalidraw.com/) · index-9_ZP4zcW                                            | Place the same labels, drag two arrows and deselect                                             |   803 ms | Five objects survived reload                                 |

A build identifier names the served asset when no release was shown. We captured the Graphviz script hash in a separate session within a minute of the tests. The deployed apps can change.

The setup column covers navigation through readiness and excludes subsequent settling. Only action times feed the medians. The SVG check required a width above 100 pixels. Both boards used a 100 ms pause for each label and ten mouse steps per arrow. Screenshots, reloads and visual review happened after timing. No cloud sync or collaboration test was run. Lucidchart required sign-in. OmniGraffle was outside the browser test.

## Repeat the checks

Copy this directory to a new empty working folder. Use Node.js 24 or later with npm. The saved scripts reproduce the original selectors and fixture paths. The default browser installed with Playwright 1.66.1 can differ from our cached headless shell. Record the actual browser in the output before comparing.

```sh
set -eu
for file in package.json package-lock.json run.ts probe.ts version.ts; do
  cp "$file.txt" "$file"
done
mkdir runs
npm ci --ignore-scripts
npx playwright install chromium
node run.ts dbdiagram graphviz mermaid excalidraw tldraw
node run.ts drawdb
node version.ts
```

The runner submits only the supplied synthetic examples to public editors. Review each numbered PNG in runs against the expected result above, including the reload PNGs. A JSON status of `inspect` means the timer completed and visual review is still required. Keep blocked attempts separate. For each editor sort its three valid `actionMs` values and take the middle one. Scripts use the default Chromium install unless CHROME points to a browser executable.

## Does drawDB keep the foreign key?

In four fresh Chromium sessions on December 19 we selected SQLite in drawDB (index-amlITnMx), chose Import from SQL and used File → Export SQL. All four downloads matched byte for byte. We imported [the two tables](fixtures/schema.sql) in drawDB, exported [the generated SQL](fixtures/output.sql) and loaded each script into an empty SQLite database. With foreign keys enabled, both databases joined a book to its author. Both rejected an unknown author, deletion of the referenced author, a duplicate book ID and a missing title.

The diagram displayed VARCHAR(100) and VARCHAR(200), but both became VARCHAR in the download. The declared lengths disappeared. Neither SQLite database enforced those lengths. This test says nothing about how a PostgreSQL export handles them.

Run `cd fixtures && python3 verify.py.txt` to replay the [four rejected writes and the valid join](fixtures/verify.py.txt) in memory. The timed PostgreSQL import above was a different test.

## Matched schema workflows

On December 20, 2026 we ran [dbdiagram.io](https://dbdiagram.io/d) (index-BWfvpMi-.js) and [drawDB](https://www.drawdb.app/editor) (index-Ywcbst1n.js) in Chromium 159.0.8154.6 on a shared M4 Max. We excluded one warmup pair and alternated first app, starting with dbdiagram.io. All 24 measured operations passed. We timed the two hosted editors. Neither has a speed grade, because a grade takes at least three shared jobs and we timed two. The installed Store package was outside this study. The earlier measurements above used other workflows.

1. Prepare the PostgreSQL import dialog. Start the timer when supplying the [same two-table file](fixtures/library-base.sql). Include validation and clicking Submit or Import. Check for the author and book tables, columns and drawn connection.
2. Select the current source in the editor. Time a simulated paste of the [expanded DBML](fixtures/library-expanded.dbml) through the appearance of five tables and their new columns. Verify five references after the edit.

We polled at 10 ms intervals and waited two animation frames after detecting the expected diagram. Detection used canvas text and strokes in dbdiagram.io and SVG nodes and paths in drawDB. Separate checks after 350 ms confirmed the final state. The results include UI waits and automation, so they cannot isolate parser speed. The edit medians differed by less than one polling interval.

| Task and app         | Times in milliseconds, in round order                |
| -------------------- | ---------------------------------------------------- |
| Import, dbdiagram.io | 1319.47, 1653.30, 1393.42, 1300.93, 1354.28, 1301.71 |
| Import, drawDB       | 139.95, 137.79, 139.46, 137.67, 136.71, 131.21       |
| Expand, dbdiagram.io | 557.56, 554.80, 555.47, 554.55, 555.70, 550.24       |
| Expand, drawDB       | 551.91, 568.91, 549.94, 566.44, 558.76, 552.42       |

## Canvas navigation

On December 20, 2026, we opened [Lucidchart’s public example](https://lucid.app/lucidchart/b096281d-5545-42a5-a358-e5264b61d156/view?fromMarketing=true) and recreated its three entities, nine attributes and two relationships in [Mermaid Live Editor](https://mermaid.live/edit), [drawDB](https://www.drawdb.app/editor) and [Graphviz Online](https://dreampuf.github.io/GraphvizOnline/). Their layouts differed. The other builds used app.GEGLDFCl.js, index-Ywcbst1n.js and main.js starting with digest 632895d7 respectively. We used four loaded contexts in Chromium 159.0.8154.6 at 1440 × 900, Playwright 1.66.1 and a shared M4 Max running macOS 27.2. Lucidchart reported 17 setup errors in its anonymous viewer. No error occurred during navigation.

To recreate the diagram, paste the [Mermaid source](fixtures/er-diagram.mmd) or [Graphviz DOT](fixtures/er-diagram.dot) into the corresponding editor, or import the [SQL schema](fixtures/er-diagram.sql) into drawDB. Follow the connections from User to Schedules to Schedule history. The SQL version adds two foreign key columns to represent those connections, so it has eleven columns for the nine attributes.

The anonymous Lucidchart viewer opened page `0_0` at 88% zoom. We recorded script URLs but no document revision. The fit check compared each drawing with its own starting position. It did not establish that every shape fit inside the window. In the Lucidchart warm-up, the right edges of the Description and Status shapes reached the edge of the capture.

The pan timer included pointer press, ten steps left, release and settling. We used the middle button in drawDB and the left button elsewhere. The same pointer travel moved drawDB by 108 pixels, Mermaid and Graphviz by 120, and Lucidchart by 148 to 152 with momentum. The fit timer included menu navigation in Lucidchart and drawDB. Mermaid and Graphviz had direct reset controls. Each diagram returned exactly to its initial position. Only fitting the diagram produced the same outcome in every app. The drag times below describe pointer gestures with different results. We keep them for reference and leave the guide without a speed grade.

After one warmup we ran twelve rounds in six pairs with reversed order. We excluded all eight actions in a round if any action recorded a swap-in, a file pageout, at least 1,000 file page-ins, or failed a position or navigation check. Rounds 3, 4, 6, 8 and 10 survived. Only the first two retained rounds are in reverse order. With L for Lucidchart, M for Mermaid, D for drawDB and G for Graphviz, retained orders were DGML, LMGD, DLMG, GDLM and GDML.

| App                 | Task                             | Milliseconds in round order            |
| ------------------- | -------------------------------- | -------------------------------------- |
| Lucidchart          | Move the pointer 120 pixels left | 338.23, 320.89, 334.96, 337.07, 322.25 |
| Lucidchart          | Fit the diagram back into view   | 588.84, 591.33, 593.28, 589.69, 588.77 |
| Mermaid Live Editor | Move the pointer 120 pixels left | 221.01, 221.33, 221.23, 222.9, 233.21  |
| Mermaid Live Editor | Fit the diagram back into view   | 64.03, 67.52, 65.36, 67.26, 57.99      |
| drawDB              | Move the pointer 120 pixels left | 239.74, 239.4, 238.75, 239.86, 251.94  |
| drawDB              | Fit the diagram back into view   | 318.24, 317.33, 301.93, 317.85, 309.81 |
| Graphviz Online     | Move the pointer 120 pixels left | 235.25, 223.75, 222.67, 223.86, 221.75 |
| Graphviz Online     | Fit the diagram back into view   | 40.64, 48.17, 51.26, 49.83, 42.27      |
