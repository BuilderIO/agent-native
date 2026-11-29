# Signed-in 50,000-element Design sweep

Design application source at [9c5a6730a18f](https://github.com/BuilderIO/agent-native/commit/9c5a6730a18fb05847a032fd13aa79b0092a5379). This QA branch contains the replay and measurements. The application files used to serve the fixture match that commit.

The repository generator produced ten 1440 × 1000 HTML screens, each with 100 sections and 4,900 paragraphs, plus a board file. No images or authored animation loops. The source JSON SHA-256 is `b16614d25caea1a5d943b418994e8c0b80f9906ea72339dccbf076072838dacb`. The app's create-file and update-design actions seeded the disposable PostgreSQL database as a registered and signed-in user. An independent get-design read found all 50,000 elements in ten screen sources totaling 4,257,633 bytes after annotation.

## Cold open and pan

Headed Chromium 153.0.8010.12, Ubuntu GitHub-hosted runner, Xvfb virtual display, 1280 × 720 CSS pixels at DPR 2. The three trials per action each started with a fresh browser context, a warm server and the same signed-in user's session cookie. The first load and first pan each also started in a newly launched Chromium process. The in-page focus check passed every trial. The harness lacks a Linux OS-level focus check. Both raw reports set `numbersValid: true` and contain zero load or pan failures. [First run](https://github.com/BuilderIO/agent-native/actions/runs/46216558607) · [Load](load.json) · [Pan](pan.json)

| Trial | Canvas mounted | First visible screen drawn | Four visible screens ready | Pan p95 / p99 | Worst pan frame | Estimated missed refreshes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 2.615 s | 6.700 s | 7.332 s | 16.7 / 16.8 ms | 116.7 ms | 11 / 655 (1.68%) |
| 2 | 2.052 s | 5.893 s | 6.515 s | 16.7 / 16.8 ms | 116.7 ms | 10 / 655 (1.53%) |
| 3 | 1.753 s | 5.376 s | 5.648 s | 16.8 / 16.8 ms | 333.3 ms | 31 / 678 (4.57%) |

Each pan traveled 12,000 CSS pixels in total, had 4/4, 2/2 and 4/4 visible screens loaded at the start, forward and end checkpoints, and returned to its starting position with zero measured error. Across the three runs, 52 of 1,988 estimated refresh slots were missed (2.62%). The adaptive denominator uses each run’s idle median (16.7 ms) and rounds each frame interval to its nearest refresh count, with a minimum of one. The <1% criterion failed in each trial. The first two worst intervals fell at a gesture edge, while the 333.3 ms interval in trial 3 occurred in the steady portion. Physical-display frame delivery and 120 Hz remain unmeasured.

The 60-second development timeout reported on PR #10042 did not reproduce on this production build. Fleet’s earlier fixture/readiness and process conditions differ, so this run does not establish a causal before/after speedup. [PR #10042](https://github.com/BuilderIO/agent-native/pull/10042) · [Earlier production results](https://builder-internal.slack.com/archives/C0CF4KS0RCL/p1795824329164129)

## Usable layer selection

The first run's probe confirmed screen 1. It then matched both a static preview and its live editor during transitions on screens 5 and 10. The subsequent run targeted only the live editor. On each of the three screens it counted all 5,000 mounted authored elements, performed a Ctrl-click on paragraph 25 of the first section, matched the selected source ID and containing filename, and observed the editor’s Typography details control. The trace recorded the expected synthetic text as well. Each screen's lookup and selection is scoped to its file so identical generated IDs on different files are distinguished. [Completed replay](https://github.com/BuilderIO/agent-native/actions/runs/46217293297) · [Selection receipts](selection.json) · [First selected paragraph](selection.png)

| Screen | Requested paragraph | Click command to matching event | Click command to confirmed inspector |
| --- | --- | ---: | ---: |
| 1 | Item 1.0.24 lorem ipsum dolor | 352 ms | 596 ms |
| 5 | Item 5.0.24 lorem ipsum dolor | 323 ms | 667 ms |
| 10 | Item 10.0.24 lorem ipsum dolor | 339 ms | 668 ms |

The first confirmed selection occurred 6.530 s after navigation in this new browser process. The second and third selections were sequential in the same editor. The command durations include Playwright dispatch and assertions. The screenshot shows the expected canvas outline, selected layer and Typography inspector. A separate configuration notice is visible in the isolated environment.

## What occupied the longer frames

A separate instrumented browser replay recorded `devtools.timeline`, renderer/compositor tasks, and timestamps for sampled rAF intervals above 80 ms. Attribution below uses the union of trace intervals per event on each thread. Nested events overlap. [Diagnostic run](https://github.com/BuilderIO/agent-native/actions/runs/46217293297) · [Pan attribution](traced-pan.json) · [Load attribution](traced-load.json)

- During the 99.9 ms pan gap, the editor renderer's main thread spent 99.84 ms inside two posted-message deliveries. The same host JavaScript listener occupied 99.36 ms inside those dispatches. Minor garbage collection accounted for 18.45 ms inside that work. The renderer compositor thread recorded 1.05 ms of task time. The first run’s 333.3 ms interval was untraced.
- During cold open, 820.09 ms of an 849.9 ms interval occurred inside one host JavaScript callback, including 155.99 ms of minor GC. A different callback occupied 448.41 ms of a 466.6 ms interval. These timings include work nested inside those callbacks. They establish a host main-thread startup cost on this fixture.

- A third run attached a lightweight, top-level message-type marker after editor initialization. Two `element-hover` dispatches took 113.96 and 57.76 ms. The 113.96 ms dispatch covered the full 99.9 ms sampled pan interval. Both source excerpts and trace positions identify the receiver as DesignCanvas's message listener. The sender posts light element info or a clear notification, and the screen handler consults gesture activity before projecting or clearing the hover. The trace identifies the expensive event path. It does not isolate which payload, source-projection call or nested JS operation dominated that dispatch. The other 333.3 ms baseline outlier remains a separate investigation. [Message attribution](message-dispatches.json) · [Minified source excerpts](listener-excerpts.txt) · [Diagnostic run](https://github.com/BuilderIO/agent-native/actions/runs/46218008314) · [Receiver on main](https://github.com/BuilderIO/agent-native/blob/9c5a6730a18fb05847a032fd13aa79b0092a5379/templates/design/app/components/design/DesignCanvas.tsx#L4730) · [Screen hover handling](https://github.com/BuilderIO/agent-native/blob/9c5a6730a18fb05847a032fd13aa79b0092a5379/templates/design/app/pages/design-editor/domains/use-editor-selection-and-styles.ts#L627)

## Reproduction

Dispatch the branch's Design E2E workflow at the indicated checkout for each protocol: `68c407cb05` runs the three uninstrumented load/pan trials; `451a0a07b7` runs the live selection and one diagnostic trace per action; `07900e3035` labels incoming host message deliveries. Each starts an isolated PostgreSQL service and a fresh production build. Raw trace files are in the associated GitHub Actions artifacts. All checks ran only against disposable fixtures. The QA-only ref carries no application source changes.
