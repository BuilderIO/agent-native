# Graphviz Online vs Mermaid Live Editor - Linux speed test

December 27, 2026. Separate test of these two editors only, per Method 3 ruling. Excalidraw was not included. Grades from this test are not pooled with draw.io, Excalidraw or tldraw tests.

## Host and builds

- Linux VM launch-linux-393 (Google Cloud, us-central1-a, c4d-standard-8, 8 cores, 30 GB RAM), Ubuntu 24.04.5.
- Graphviz Online: local copy of dreampuf/GraphvizOnline at ecaf161aade6111e60f49abf03a5442a6f6beec5 (static site, Viz.js 3.17.0 in viz-global.js).
- Mermaid Live Editor: local production build of mermaid-js/mermaid-live-editor at 6a234ae0cdf59f902e4a3e62d209381101502d10.
- Chromium 156.0.8078.159 (keeper Debian build, sandboxed), headless, 1600x1000, fresh profile per app turn. Signed out throughout. No accounts.
- VM offline switch on during timed rounds (external requests also aborted in-browser except loopback; the one CDN script Graphviz Online loads, lz-string 1.5.0, was vendored byte-identical, SRI sha512 qtX0GLM3qX8rxJN1gyDfcnMFFrKvixfoEOwbBib9VafR5vbChV5LeE5wSI/x+IlCkTY5ZFddFDCCfaVJJNnuKQ==, sha256 95f4d1cbf099f57161b664bc048426ec3df92637801a4c79116e83315aa787e7).

## Graph

One made-up flowchart: 300 nodes (N000-N299), 450 connections (299 chain plus 151 deterministic extras), same labels, order and connections in DOT and in Mermaid flowchart text. Graph A labels are "Node ###", graph B labels are "Item ###" at the same size. Sizes settled in the untimed walkthrough by one question: both editors draw the graph completely (300 node groups, 450 edge groups, 300 distinct labels, no parse error). Text sizes: DOT 15,328 chars, Mermaid 13,813 chars, both below Mermaid defaults (500 edges, 50,000 chars).

## Jobs and timing

Clock starts at the first input or navigation for the job and ends at the first poll showing the finished drawing complete, confirmed complete again 120 ms later (charged to the first complete poll). Polls ran every 50-60 ms over CDP. After every job the kit checked the rendered SVG/DOM for 300 nodes, 450 edges and the expected labels, and saved an end screenshot.

1. Open: Graphviz Online navigates to the editor with the DOT in the URL hash. Mermaid Live Editor navigates to the editor with the graph already in its stored state (its saved-diagram reopen path; this build does not apply an initial URL hash on first load, found untimed).
2. Edit label: keyboard editing in the editor text surface (top, arrow down to the N150 line, select line, type the replacement line). Node 150 becomes Changed 150. The editor redraw wait counts.
3. Replace by paste: select all in the editor, then paste graph B. Graphviz Ace accepted inserted text; Mermaid Monaco was pasted through the clipboard (Ctrl+V), after untimed probing showed inserted text corrupts its state.
4. Export PNG: Graphviz format PNG download. Mermaid Export menu, PNG size Width 1216 (matching the Graphviz PNG width exactly), PNG download button (local canvas export). Clock ends when the downloaded file size is stable.

Scoring: median per job over three rounds; ratio = median / (fastest median + 100 ms per job), floored at 1; score = 100 / geometric mean over counting jobs. A job counts only if at least one app median is 1,000 ms or more. Three counting jobs are required for a grade.

## Raw times (ms, rounds 1-3)

| Job                | Graphviz Online  | Mermaid Live Editor |
| ------------------ | ---------------- | ------------------- |
| Open               | 1919, 1933, 1974 | 682, 681, 680       |
| Change one label   | 3248, 3208, 3182 | 466, 470, 466       |
| Replace whole text | 4418, 4467, 4530 | 177, 170, 176       |
| Export PNG         | 304, 304, 304    | 311, 311, 311       |

Medians: Graphviz 1933 / 3208 / 4467 / 304. Mermaid 681 / 466 / 176 / 311. Spread per job and app: at most 3.98%, all others 2.85% or less. No job spread over 15%.

Counting jobs: Open, Change one label, Replace whole text. Export is reported but excluded (under a second in both).

Ratios: Graphviz 2.475 / 5.668 / 16.185. Mermaid 1 / 1 / 1. Scores: Mermaid Live Editor 100.0 (A), Graphviz Online 16.4 (D). An independent recalculation from the raw rounds agrees (16.39 and 100.0).

PNG files: Graphviz 1216 x 28763, 3,787,101 bytes in every round. Mermaid 1216 px wide, 193,174 bytes in every round.

Round order alternated: Graphviz first in rounds 1 and 3, Mermaid first in round 2.

## Faults before counted rounds

Untimed walkthroughs fixed, in order: output selector, Monaco paste method, stale browser profile locks, Mermaid export button (download button, not the external Open-in link), selector quoting, and the offline CDN hang. One timed attempt (timed-run1) produced no completed time and was voided before any counted round; its log is preserved in the evidence tar. No counted round was discarded, repeated or chosen by its value.

## Evidence

Full kit, logs, screenshots and exported PNGs: evidence tar sha256 4404d9a0a5ae3f519356478f38a4319d15ce10a843a13877441dba250b697b36 on launch-linux-293 at ~/speed-evidence/393/tmp/gm-evidence-393.tar.gz (copied off the test VM before deletion, checksum verified on both ends). Kit checksums at freeze are in the tar (kit/SHA256SUMS.txt).
