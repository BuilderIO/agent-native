# Browser drafts and file synchronization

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
