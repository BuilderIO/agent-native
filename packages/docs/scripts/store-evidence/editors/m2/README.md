# When did the edit appear?

December 19, 2026 · Apple M2 Pro · macOS 26.5.2 (25F84) · arm64

Each editor opened the same [pnpm-lock.yaml](https://github.com/BuilderIO/agent-native/blob/8eae1b0c962b011c2e527d7e8e9a472d113dbe04/pnpm-lock.yaml) in a fresh profile. The file contains 1,865,108 bytes and 46,213 line breaks. Once it was open, a [Swift probe](kit/probe.swift.txt) sent an `x` to the editor process and captured the top of its window repeatedly. We timed from immediately before dispatch to completion of the first capture showing `xlockfileVersion`.

Each value is an **upper bound**. The character may have appeared between captures. Capturing the window takes time, and the probe sleeps 2 ms between captures. This cannot establish physical keyboard latency or reliably separate small differences. We took three successful trials per editor. No caches were flushed and system load was uncontrolled.

| Editor              | Trial 1 (ms) | Trial 2 (ms) | Trial 3 (ms) | Median (ms) |
| ------------------- | -----------: | -----------: | -----------: | ----------: |
| VS Code 1.106.2     |       65.945 |       66.703 |       70.531 |      66.703 |
| code-server 4.151.0 |       62.036 |       59.599 |       61.971 |      61.971 |
| Lapce 0.4.6         |       98.211 |       55.952 |       60.355 |      60.355 |
| CodeEdit 0.3.6      |      134.400 |      129.595 |      131.406 |     131.406 |
| Zed 0.174.6         |       57.918 |       57.911 |       58.678 |      57.918 |

## Check a reading

[All timings](times.csv) · [Raw capture clocks](raw.jsonl) · [Chart medians](medians.json) · [Frame pairs](frames)

The trial IDs start with vs, web, lap, ce or zed in table order. In the [last capture before the edit](frames/vsZ18-prior.png) and [first capture showing it](frames/vsZ18-visible.png), look at the first character. For this trial, the earlier capture finished at 47.849 ms and the next at 66.703 ms. Each pair uses the ID from the CSV. Only edit frames for the 15 charted runs are included.

To regenerate the CSV, copy [summarize.py.txt](summarize.py.txt) and raw.jsonl into a scratch folder and run `python3 summarize.py.txt`. The two zero-based indices in each raw record identify the first readable file body and the first frame with the edit. Compare columns edit_prior_ms and edit_ms. For each editor take the middle edit_ms after sorting its three trials. Exclude ceControl, a separate autosave check.

## Why we chart only the visible edit

- Native apps launched with a file argument. The browser edition used a local code-server in Chrome 159.0.8154.108. Its body timer started only after preparing Quick Open, just before Enter. Window and server startup, file appearance and editing use different clocks.
- After sampling the edit, the probe waited until roughly 150 ms had elapsed since input, then sent Command-S and checked for an exact match to the original bytes prefixed by x. CodeEdit reached the same bytes in about 2.06 seconds **even without Command-S**. The persistence readings cannot isolate its explicit save action. These readings are separate from the [10 MiB M4 Max save test](../save/README.md).
- VS Code ran with extensions disabled and Zed with format on save disabled. Their trials came from an earlier batch with the identical fixture and probe. Lapce used 9-point editor text. A blocked plugin notice clipped some values but left the initial character visible. Two earlier browser attempts stayed on the welcome screen. Initial Lapce and browser captures with obscured text were also excluded. None supplied an edit time.

## Repeat the capture

Use a disposable, trusted single-user Mac session with Accessibility and screen recording enabled. Run one editor at a time. The scripts send input, write to a disposable file and stop their own processes. The local browser test uses an unauthenticated loopback server. Keep other users and personal profiles out of the session.

1. For each trial prepare a fresh scratch directory outside the home folder, with an empty repo subdirectory. Save the linked fixture as original. Its SHA-256 is `2ea20231a121240f922dd0d88dc6cc72890b9608bf4d52c126f1f66034e6538a`.
2. Copy the [kit](kit) sources into that directory, stripping the final .txt from each. In policy.in replace USER_HOME with the real home directory to exclude from the sandbox and save as policy. Compile with `swiftc monitor.swift -o monitor` and `swiftc probe.swift -o probe`. For the autosave control also compile `swiftc control.swift -o control`.
3. Copy the listed app version into the scratch directory. Run `python3 run.py lap trial` or `python3 run.py ce trial` for Lapce or CodeEdit. For the no-shortcut control run `python3 run.py ce control`. For the web edition copy Google Chrome.app and the extracted code-server-4.151.0-macos-arm64 folder there and run `python3 run.py web trial`. The first web trial used initial.mjs as open.mjs. The other two used open.mjs with longer focus checks before opening.
4. For VS Code or Zed, replace run.py with [the original launcher](matched/run.py.txt) and include [front.mjs](matched/front.mjs.txt). Use a Node version with WebSocket support on PATH. Run `python3 run.py vs Z17 file` or `python3 run.py zed Z17 file`. The VS Code launcher uses an isolated profile without the extra sandbox. Repeat in fresh directories with Z18 and Z19.
5. Inspect the resulting numbered l and f frames in order, recording the indices above. Add those as an indices pair and a unique id to each raw record before combining the records into raw.jsonl. Reject trials with an obscured first character, wrong focus or failed byte verification. Keep missed attempts separate.
