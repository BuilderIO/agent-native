# Browser drafts and file synchronization

## Browser comparison on Chromium 159

December 20, 2026 · M2 Pro · Chrome 159.0.8154.108 and Brave 1.101.67 (Chromium 159.0.8154.113). Four balanced blocks used four fresh profiles per browser and alternating local records. Each timer included checking the record text, downloaded bytes and filename, or restored draft. All 48 checks passed. This measures a local fixture with automation overhead, excluding internet latency.

The table gives each paired round in milliseconds. Use the draft procedure below with these versions. The runner used macOS isolation with outbound connections and personal directories blocked. The nested Chromium sandbox failed in the pilot. The older December 19 series is retained separately and excluded from the browser scorecards.

| Round | Chrome open | Brave open | Chrome download | Brave download | Chrome back | Brave back |
| ----- | ----------- | ---------- | --------------- | -------------- | ----------- | ---------- |
| 1     | 59.827      | 63.114     | 35.720          | 31.784         | 46.931      | 41.496     |
| 2     | 60.698      | 51.101     | 26.174          | 45.380         | 29.029      | 24.041     |
| 3     | 52.179      | 57.326     | 30.464          | 31.719         | 43.626      | 56.511     |
| 4     | 54.511      | 56.769     | 28.832          | 27.797         | 18.456      | 21.188     |
| 5     | 46.555      | 62.674     | 38.350          | 25.460         | 35.466      | 40.878     |
| 6     | 52.781      | 62.281     | 22.872          | 19.878         | 28.661      | 30.084     |
| 7     | 50.409      | 63.187     | 42.758          | 31.118         | 34.426      | 46.487     |
| 8     | 43.019      | 55.467     | 29.618          | 27.640         | 33.729      | 21.758     |

## Find a record and restore a four-field form

[Eight additional pairs](find-and-restore.csv) ran on the same M2 Pro and browser versions on December 20, 2026. We used macOS 26.5.2, Playwright 1.62.1 and Node 24.24.0. Each of the 16 headless processes used a fresh profile at 1160 × 820. Chrome went first in odd pairs. Each browser ran Find before the form test.

1. Load a local 4,000-row page and allow 500 ms to settle. Time a native window.find call for FN-13862 through verification that the selection is correct and row 3,862 has scrolled into view. This excludes opening the Find bar and the final screen paint.
2. Fill four form controls, navigate away and wait 300 ms. Time going back through page load, URL verification and an exact match of all four values.

The Node clock included automation and checks. Startup, initial page load, data entry, outgoing navigation and screenshots were outside the timers. All 32 checks passed. We kept every measured pair after the pilot. Background load was uncontrolled.

## Which browser finished first?

Compare the two times in each row before counting wins. For the last column, take each browser’s median separately, then subtract the smaller median from the larger one.

| Task                | Chrome first | Brave first | Lower median and difference |
| ------------------- | -----------: | ----------: | --------------------------- |
| Open the record     |            7 |           1 | Chrome by 7.32 ms           |
| Download the file   |            2 |           6 | Brave by 0.58 ms            |
| Return to the draft |            5 |           3 | Chrome by 1.40 ms           |
| Find the record     |            8 |           0 | Chrome by 12.51 ms          |
| Restore the form    |            6 |           2 | Brave by 0.61 ms            |

In the fresh profiles, Chrome finished Find first in all four Chrome-first pairs and all four Brave-first pairs. Chrome restored the form first three times in each group. Chrome’s two middle restore times came from pairs 5 and 7, while Brave’s came from pairs 4 and 5. That gives Brave a lower median even though Chrome won more pairs.

The first three tasks used two rounds per profile. The retained table doesn’t identify each profile or which browser ran first, so we only split the last two tasks by browser order. The local download included checking the filename and bytes. These tests cannot predict general browsing speed.

## Earlier browser series and Syncthing trials

December 19, 2026 · Apple M2 Pro · [All 84 observations](operations.csv)

The CSV transcribes the original timing tables in run order. Each source row is split into one line per operation. Milliseconds retain the three decimal places supplied by the runner. Those digits describe recording precision. The timer included automation, waiting and result checks, and background load varied. The displayed values are medians over all observations for each product and task. We retained the slowest runs.

The original observations and automation are linked below. The Syncthing screenshot shows a crop of the local dashboard. Browser history screenshots were unavailable. Use an automated monotonic clock around each operation and its checks to collect comparable timings. Manual repetition can verify the behavior.

## Can I leave a draft and come back to it?

Google Chrome 159.0.8154.108 ran first, followed by Brave 116.1.57.62. Both completed ten rounds with all checks passing. The Brave release was substantially older. These timings on a local test page do not establish which browser is faster today.

1. Open two different synthetic records from local HTML files. Use a start page with an editable draft and links to both records. Give each record distinct text and a download with a known filename and contents.
2. Start a new headless browser profile with an empty download directory. Enter a distinct draft and alternate between the two record links on successive rounds.
3. Time the navigation from opening a record until its expected text is verified.
4. Time the download from clicking its link until the saved filename and all bytes match the expected file.
5. Time Back from triggering history navigation until the original draft is verified. Remove the test download between rounds to avoid filename collisions.
6. Run five rounds, then repeat in a second fresh profile. Repeat both profiles for the other browser. The CSV’s profile number resets for each browser.

## How quickly does a second folder reflect my change?

Syncthing 2.2.0 propagated all 24 changes. The median across all operations was 2.291 seconds. The second deletion in the first pair took 6.501 seconds. No Dropbox account or internet transfer was involved.

1. Start two isolated Syncthing instances with separate configuration, data and folder paths on the same Mac. Use distinct loopback TCP ports. Pair only these two test instances and share a disposable folder. Do not connect either to your own library.
2. Set the watcher delay to one second and the full rescan interval to 30 seconds. Seed unchanged control files and confirm both folders agree.
3. Create a file. Check the receiving folder every 25 ms until the new file appears with the expected contents. Then change its contents, rename it and delete it, allowing each operation to finish before starting the next.
4. Time each local change through verification of the receiving folder. Check new bytes after editing, the new name and absence of the old name after renaming, and absence after deletion. Verify that control files stay unchanged.
5. Run three rounds. Start over with two fresh peers and repeat for another three rounds. The CSV’s pair number identifies each setup.

The 25 ms polling interval limits how closely the observed time can track the actual arrival. Both peers were online throughout. Real devices may have other network, sleep and storage delays.

## Checking the results

[Source readings](raw-operations.csv) keep the original precision and zero-based iteration numbers. Compare [browser run one](browser-bkB0L3/raw.jsonl), [browser run two](browser-nHFQRT/raw.jsonl), [sync pair one](sync.jsonl) and [sync pair two](sync2.jsonl). The normalized CSV above groups rows by product, numbers rounds from one and rounds milliseconds to three decimal places.

To rebuild the source CSV, copy this directory to a scratch folder, remove the final `.txt` extension from [summarize.py.txt](summarize.py.txt) and run `python3 summarize.py` in that folder. The script uses the bundled JSON Lines names and overwrites `raw-operations.csv`. The sync files contain only the operation records.

To repeat the workflows, use a separate, empty scratch directory on an isolated Mac. Copy the [browser driver](browsers.cjs.txt), [launcher](run.sh.txt), [sandbox policy](guard.sb.txt) and [sync driver](sync.py.txt) there and remove each final `.txt` extension. The browser driver expects Node, Playwright, Chrome and Brave. Run `bash run.sh` twice for the two profiles. The test uses local files and can fail at a browser history screenshot after recording its observations.

For sync, place the Syncthing binary in a `syncthing-*` subdirectory and run `python3 sync.py` twice. Keep only the JSON operation lines from standard output in `sync.jsonl` and `sync2.jsonl`. The driver generates isolated configurations, opens the local status page through the browser launcher and clears those configurations afterward. Its dashboard has no login, so keep this test on a trusted single-user machine with the loopback restriction in place. Never publish the generated profiles or uncropped dashboard.
