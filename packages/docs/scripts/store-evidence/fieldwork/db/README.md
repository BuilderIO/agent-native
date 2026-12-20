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
