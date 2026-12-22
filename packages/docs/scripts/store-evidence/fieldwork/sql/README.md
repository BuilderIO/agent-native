# From a keyboard shortcut to 20 visible rows

On December 20, 2026, we ran two queries against 100,000 synthetic orders on an Apple M5 Pro. TablePlus showed the complete regional report first in all six pairs. For the 20 highest purchases, each client was first three times. Neither task measures a remote database or a cold connection.

| Task                          | TablePlus 27.5.0 (862) | DBeaver Community 26.3.0 | Valid pairs |
| ----------------------------- | ---------------------: | -----------------------: | ----------: |
| Group by region               |               92.48 ms |                119.08 ms |      6 of 7 |
| Show the 20 largest purchases |               88.76 ms |                 96.01 ms |      6 of 8 |

## Reproduce the queries

Build the database with [fixture.sql](fixture.sql) and connect both Mac apps to identical read-only copies. Use the built-in SQLite 3.54.1 in TablePlus and SQLite JDBC 3.55.0.0 in DBeaver. In each connection run `PRAGMA temp_store=MEMORY` and check that `PRAGMA temp_store` returns 2. We used this setting to avoid uneven temporary file traffic.

Run [the regional query](query.sql) and check [all 20 totals](expected.csv) in order, with 5,000 orders per region. For the second task, compare every ID, region and amount against the [20 expected purchases](expected-largest.csv), from order 82321 to order 46420. We regenerated this reference from the fixture and independently checked the order and values using the formula for each purchase. The reference describes the expected grid, separate from the CSV export study below.

```sql
SELECT id, region, cents FROM orders
WHERE cents >= 75000
ORDER BY cents DESC, id ASC
LIMIT 20;
```

1. Use isolated profiles and 1320 × 1020 point windows. Record a reference for each grid that includes the headings and all 20 rows. Run a one-row reset and replace the SQL while the reset result is still visible.
2. Start the monotonic clock immediately before creating the Command-Return event. Stop at callback entry for the first complete ScreenCaptureKit frame matching the target grid. Verify the latest frame again 180 ms later, outside the timer. Require exact data pixels. TablePlus permits a difference of 3/255 per channel only in its top 29 header rows.
3. Warm up each query once in each app. Start with DBeaver for the aggregate and TablePlus for the filter. Reverse the order after each valid pair. Reject both sides together and keep the same order after an exclusion. Do not trim by elapsed time.

The timer includes dispatch, execution, drawing, compositing and capture. The requested 120 Hz capture can miss frames. These are six paired observations on one host per query, with different SQLite versions. They do not isolate database execution time.

## Controlled runs

The times below are milliseconds in accepted order. The digits preserve the captured arithmetic.

| Query    | Attempt | First client | TablePlus |    DBeaver |
| -------- | ------: | ------------ | --------: | ---------: |
| Regional |       1 | DBeaver      |   91.5625 | 114.899875 |
| Regional |       2 | TablePlus    | 93.687875 | 126.048292 |
| Regional |       3 | DBeaver      |  79.94575 | 119.154291 |
| Regional |       4 | TablePlus    | 93.393166 | 124.677291 |
| Regional |       6 | DBeaver      | 94.087792 | 119.002292 |
| Regional |       7 | TablePlus    | 90.846208 | 115.092958 |
| Filtered |       1 | TablePlus    | 87.721042 |  82.565416 |
| Filtered |       3 | DBeaver      | 88.973042 | 103.289792 |
| Filtered |       4 | TablePlus    | 86.793417 | 102.976709 |
| Filtered |       5 | DBeaver      | 88.712208 |    102.179 |
| Filtered |       7 | TablePlus    | 99.453209 |  89.842959 |
| Filtered |       8 | DBeaver      |  88.80275 |  83.825083 |

The controlled block contains 17 pairs including two warm-ups. We excluded regional attempt 5 and filtered attempts 2 and 6 for unequal disk traffic. The respective TablePlus and DBeaver readings were 1.14 and 0.01 MB, 1.04 and 0.01 MB, and 0.02 and 0.59 MB. The maximum difference in accepted pairs was 0.09 MB.

Reject if either side exceeds 8 MB of disk traffic, the difference reaches 0.50 MB, a timed swap-in occurs, a competing browser test interferes or a host sampling gap exceeds 500 ms. Outside CPU limits at the boundaries were 80% for a single process, 600% combined and a 100 percentage point difference between sides. Memory pressure stayed normal with zero swap activity.

There were ten earlier setup and exploratory records, including warm-ups, reset mismatches, uneven disk activity and a stop before dispatch. We adjusted the TablePlus header tolerance to include the separator and tried an extra 1,100 ms delay before switching both clients to memory temporary storage and dropping the extra delay. No earlier times enter the medians.

### How consistent were the differences?

Subtract the TablePlus time from the DBeaver time in each accepted pair. TablePlus led by 23.34–39.21 ms on the regional report, including all three rounds when DBeaver went first. The largest-purchase results ranged from a 9.61 ms lead for DBeaver to a 16.18 ms lead for TablePlus. A lower median alone would hide the three wins on each side.

As a sensitivity check, leave out one accepted pair per query and recompute the [speed grades](../../README.md) for all 36 combinations. TablePlus stays at 100 (A) and DBeaver ranges from 81.5 to 87.5 (B). The published grades use all six accepted pairs per query. These calculations add no observations.

## Separate CSV export study

For the regional sales report, the three warm TablePlus exports took 25.517884, 18.010369 and 32.676387 ms. DBeaver took 166.485603, 196.85274 and 166.867921 ms. These measure the final save step only. The grid comparison above excludes them.

December 19, 2026 · M5 · macOS 27.2 arm64 · Node 24.14.0 · SQLite reference 3.54.0

The same DBeaver Community 26.3.0 (SQLite JDBC 3.55.0.0) series appears in both guides. We repeated the task in TablePlus 27.5.0 build 862 (SQLite 3.54.1, free edition) and DataGrip 2026.3.2 (SQLite JDBC 3.51.1.0).

Each client reduced 100,000 synthetic orders to 20 regional totals. All twelve exports, including three warm-ups, matched the SQLite reference after trimming, normalizing line endings and removing quotes around header names. The clients wrote different bytes. If a downstream process compares checksums, compare parsed rows instead.

### Verify the recorded exports

From this directory with Node 24 and the sqlite3 command installed, run

```sh
cp verify.ts.txt verify.ts
node verify.ts
```

The verifier rebuilds the reference in memory, checks every file and recomputes timings from raw/exports.json and raw/datagrip-exports.json. The prefixes db, tp and dg denote DBeaver, TablePlus and DataGrip. Preserve the original timestamp records because extracting the archive can change file times.

### Repeat the export

1. Run `sqlite3 -init /dev/null store.sqlite < fixture.sql` in an empty directory containing a copy of fixture.sql. Connect all three desktop clients to that file.
2. In each SQL editor, paste query.sql, run once to warm up, then run five times. Use Command-Return in DBeaver and DataGrip and Run Current in TablePlus. Wait for 20 rows and a fresh elapsed status each time. The DBeaver and TablePlus query log contains only the five timed readings. The DataGrip log also includes the warm-up.
3. Export those results four times with default CSV settings, including headers. Use Export data → CSV in DBeaver and Export → CSV → Export in TablePlus. In DataGrip, use Export Data on the final result with CSV and Add column header selected. Use distinct local filenames. Skip timing run zero.
4. For each remaining run, capture the wall clock with Node’s Date.now() immediately before dispatching the final Proceed or Save click through macOS accessibility automation. Read the original file’s mtimeNs with fs.statSync(path, { bigint: true }). Subtract the start time converted to nanoseconds and divide by one million for milliseconds. Compare all 20 rows and the header with expected.csv.

The shared endpoint includes click dispatch and any extraction after confirmation. It excludes setup, prior wizard work, success dialogs and durable disk flush. The start clock resolves only milliseconds. These tiny, warm exports ran sequentially on a shared Mac with uncontrolled background load and different SQLite versions. They cannot predict large transfers, server performance or overall app speed.

DataGrip recorded the final Export to File click and file modification time in milliseconds. Its five query readings in [the query log](raw/datagrip-query.csv) had a median of 344 ms including retrieval. Screen capture overlapped three runs and a pause separated the third and fourth.

The separate raw/query.csv records the other two apps’ counters. DBeaver reports fetch time within elapsed time and TablePlus supplies a single figure. These counters have no established common boundary, so the comparison chart omits them. DBeaver observations use local Pacific time from screen captures and TablePlus observations use epoch milliseconds from accessibility status. Capture activity overlapped part of the DBeaver series. Interrupted batches and a DBeaver run without a distinct capture were excluded.
