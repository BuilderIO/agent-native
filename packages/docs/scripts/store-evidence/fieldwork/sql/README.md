# Exporting a regional sales report from SQLite

December 19, 2026 · M5 · macOS 27.2 arm64 · Node 24.14.0 · SQLite reference 3.54.0

The same DBeaver Community 26.3.0 (SQLite JDBC 3.55.0.0) series appears in both guides. We repeated the task in TablePlus 27.5.0 build 862 (SQLite 3.54.1, free edition) and DataGrip 2026.3.2 (SQLite JDBC 3.51.1.0).

Each client reduced 100,000 synthetic orders to 20 regional totals. All twelve exports, including three warm-ups, matched the SQLite reference after trimming, normalizing line endings and removing quotes around header names. The clients wrote different bytes. If a downstream process compares checksums, compare parsed rows instead.

## Verify the recorded results

From this directory with Node 24 and the sqlite3 command installed, run

```sh
cp verify.ts.txt verify.ts
node verify.ts
```

The verifier rebuilds the reference in memory, checks every file and recomputes timings from raw/exports.json and raw/datagrip-exports.json. The prefixes db, tp and dg denote DBeaver, TablePlus and DataGrip. Preserve the original timestamp records because extracting the archive can change file times.

## Repeat on a disposable Mac

1. Run `sqlite3 -init /dev/null store.sqlite < fixture.sql` in an empty directory containing a copy of fixture.sql. Connect all three desktop clients to that file.
2. In each SQL editor, paste query.sql, run once to warm up, then run five times. Use Command-Return in DBeaver and DataGrip and Run Current in TablePlus. Wait for 20 rows and a fresh elapsed status each time. The DBeaver and TablePlus query log contains only the five timed readings. The DataGrip log also includes the warm-up.
3. Export those results four times with default CSV settings, including headers. Use Export data → CSV in DBeaver and Export → CSV → Export in TablePlus. In DataGrip, use Export Data on the final result with CSV and Add column header selected. Use distinct local filenames. Skip timing run zero.
4. For each remaining run, capture the wall clock with Node’s Date.now() immediately before dispatching the final Proceed or Save click through macOS accessibility automation. Read the original file’s mtimeNs with fs.statSync(path, { bigint: true }). Subtract the start time converted to nanoseconds and divide by one million for milliseconds. Compare all 20 rows and the header with expected.csv.

The shared endpoint includes click dispatch and any extraction after confirmation. It excludes setup, prior wizard work, success dialogs and durable disk flush. The start clock resolves only milliseconds. These tiny, warm exports ran sequentially on a shared Mac with uncontrolled background load and different SQLite versions. They cannot predict large transfers, server performance or overall app speed.

DataGrip recorded the final Export to File click and file modification time in milliseconds. Its five query readings in [the query log](raw/datagrip-query.csv) had a median of 344 ms including retrieval. Screen capture overlapped three runs and a pause separated the third and fourth.

The separate raw/query.csv records the other two apps’ counters. DBeaver reports fetch time within elapsed time and TablePlus supplies a single figure. These counters have no established common boundary, so the comparison chart omits them. DBeaver observations use local Pacific time from screen captures and TablePlus observations use epoch milliseconds from accessibility status. Capture activity overlapped part of the DBeaver series. Interrupted batches and a DBeaver run without a distinct capture were excluded.
