# Local tools and scripted AI providers

December 19–20, 2026 · Apple M4 Max, macOS 27.2 · Node 26.13.0

The tests used local files and isolated profiles. No language or image model generated these results. We timed a file read and a scripted edit in both clients. We did not measure the Store installation flow, inference speed, coding ability or cost.

## Can the client read a file and return its contents?

The prompt was “Read ticket.txt using the read tool and return only the release tag.” In a fresh directory for each attempt, we wrote a different release tag to the file. A scripted provider requested the client's read tool. It echoed the tag only after seeing it returned in the messages. We checked that the client offered the tool, sent the tag back, printed the correct tag and exited successfully.

[December 20 read trials](tag.csv) used the same serial protocol as the shipping test below. We ran a warmup and six alternating pairs, with a fresh process and profile each time. Each ticket contained one line, starting with Release tag followed by a colon, a space and ORCHID-7111 in round one. The suffix increased by one each round. Both clients returned the exact tag and left the file unchanged in all 12 measured runs. OpenCode made three local requests per run, including a title request. Claude Code made two. The chart uses these serial runs only.

## Apply the same one-line fix

A $54 order with a 10% discount used to qualify for free shipping even though the discounted subtotal was only $48.60. A local script gave each client the exact correction. All 12 measured runs changed only the intended line and passed the shipping checks.

[All timings and checks](shipping.csv) · [Claude Code terminal](../../../../public/store-preview/workflows/claude-code-shipping.webp) · [OpenCode terminal](../../../../public/store-preview/workflows/opencode-shipping.webp)

On December 20, 2026, we ran Claude Code 2.1.353 and OpenCode 1.19.6 on an M4 Max running macOS 27.2 with Node 26.13.0. We excluded one warmup per client (round zero), then ran six pairs in sequence, alternating which client went first. Every invocation got a fresh profile and a new copy of the same five files. Only orders.js could be edited.

1. Send both clients the instruction “Use the discounted subtotal for free shipping in orders.js. Change only that file and reply DONE.”
2. Use a local provider to request a read of orders.js. Check that the read returned the old line once, then request this exact edit. Reply DONE after the client confirms the edit.

```diff
-  const shipping = cents >= 5000 ? 0 : 600;
+  const shipping = cents - discount >= 5000 ? 0 : 600;
```

3. Time each sandboxed process from launch to close. Claude Code ran in bare print mode with the Messages protocol. OpenCode ran with an OpenAI-compatible provider and made one additional local request for a title. The timer includes startup, tool calls, local requests and shutdown. We cannot isolate the cost of the extra request. The host was shared.
4. After timing, check for exit code zero, DONE on standard output, both tool receipts, exactly the expected change and no other file or permission changes. Check that the discounted $54 order costs $54.60 with $6 shipping and a $62.50 order discounted by 20% still qualifies for free shipping at exactly $50.

The screenshots show separate untimed runs. We ran a shell diff after Claude Code printed DONE. OpenCode displayed the change itself. Neither client had to find the bug or choose the fix. These results measure scripted command execution and say nothing about model quality, typing latency or subscription cost.

## Earlier read trials on December 19

| Client                             |    Run 1 |    Run 2 |    Run 3 | Provider requests per run |
| ---------------------------------- | -------: | -------: | -------: | ------------------------: |
| [Claude Code 2.1.353](claude.json) |   134 ms |   129 ms |   275 ms |                         2 |
| [OpenCode 1.19.6](opencode.json)   | 3,657 ms | 2,780 ms | 2,293 ms |                         3 |

The timer started before launching each sandboxed process and ended when it closed. The three values per client include startup and all tool and provider traffic. Claude Code used bare mode. OpenCode made an extra request. The clients ran concurrently, and background load and caches varied. The small sample and different startup paths rule out a general speed ranking.

[OpenClaw 2026.12.16](openclaw.json) also returned all three tags using its local agent with read-only tool access. We did not test Manus, scheduling or messaging.

### Claude Code plugin validation

The [terminal capture](../../../../public/store-preview/workflows/claude-plugin.webp) shows a separate, untimed offline check on December 20. Claude Code 2.1.353 validated a synthetic release-tools plugin. The shell filtered the JSON response to show success and the names of the skill and agent. We replayed the recorded session in a terminal to capture it. Neither the skill nor the agent ran.

### Repeat the December 19 file test

The script below runs the earlier concurrent read test. The December 20 chart uses separate, alternating trials for the release tag and shipping edit. The CSVs record their results, including the checks performed after each process exited.

Use an isolated Apple silicon Mac with Node 26 and the macOS sandbox utility. Use a clean temporary directory outside your home. The [test script](agents.ts.txt) uses only local responses. The fixture strings in its provider settings have no account privileges. No sign-in or API key is needed. The portable script expects the Claude executable in its working directory and omits private process logs.

Start from the directory containing this README, with the matching standalone Claude Code binary installed on your path. Check the installed version first.

```sh
set -eu
src="$PWD"
work=$(mktemp -d /tmp/file-check.XXXXXXXX)
cd "$work"
printf '%s\n' '{"private":true,"type":"module"}' > package.json
cp "$src/agents.ts.txt" agents.ts
cp -L "$(command -v claude)" ./claude
npm install --prefix "$PWD" --ignore-scripts --no-audit --no-fund opencode-darwin-arm64@1.19.6
mkdir claw
printf '%s\n' '{"private":true}' > claw/package.json
npm install --prefix "$PWD/claw" --omit=optional --ignore-scripts --no-audit --no-fund openclaw@2026.12.16 @openclaw/fs-safe-darwin-arm64@0.28.2
node agents.ts opencode claude openclaw
```

Compare the generated JSON with the linked observations. The recorded OpenClaw file omits timings because no matching Manus result was available. Exit code zero, all three boolean fields true and the correct per-run marker are the pass criteria. The clients use disposable home directories and loopback-only connections.

## Editor and terminal checks

Download [the three-order sample](ledger.ts.txt) as `ledger.ts`. Run `node ledger.ts`. The two paid orders should total $34.50, excluding the void order. We used a clean user profile for each app. Isolation affected keychain access and can change onboarding.

- **T3 Code Beta 0.1.15 and Conductor 0.107.0.** Start T3 Code without an agent or project, open the terminal and run the sample three times. All three runs passed. Conductor could not initialize its database in the isolated environment because the default keychain was unavailable. We did not test worktrees.
- **Ghostty 1.4.0 and Warp 0.2026.12.16.08.18.00.** Launch Ghostty without a custom configuration and run the same sample. All three runs passed. We stopped at Warp’s welcome screen.
- **Zed 1.33.0 and Cursor 3.30.14.** Open the file at line eight, column one in a fresh profile. Zed displayed that location in restricted mode on all three launches. Cursor with extensions disabled showed sign-in on each launch. This does not establish that a login is required in other setups.

## Offline file navigation

On December 20, 2026, we compared the signed Mac versions of Cursor 3.13.13 and Zed 0.174.6 (20250220.175127) on one M2 Pro. Both editors opened identical local JavaScript files with 20,000 constant declarations between two marker comments and no trailing newline. Command-Down moved from line 1, column 1 to line 20,002, column 38. Command-Up returned to the first line. The markers were `START ORCHID 781531` and `FINISH COBALT 462907`.

We measured from keyboard dispatch to delivery of the first matching window capture. Each marker region had to match its warm reference within 2 mean absolute RGB levels and differ from the opposite state by at least 5. A second capture at least 300 ms later confirmed the result outside the timer. The file stayed unchanged.

Both process trees ran offline under a macOS sandbox. Cursor ran without extensions, updates or its nested Chromium sandbox, which could not start in this environment. Zed ran without language servers. Capture latency is included and the windows differed in size (Cursor 1,280 × 800 points, Zed 1,024 × 701). We exclude this comparison from speed grades. It covers navigation in an open file only.

Seven setups stopped before warmup. We excluded 12 warmup actions across three blocks. The second block waited for a quiet interval. The third buffered capture writes until both editors finished. We rejected both sides of a pair together for disk throughput, disk transaction rate, pageouts or competing CPU load. Flags can overlap. Six pairs remained, four with Zed first.

To run a similar test:

1. Make a JavaScript file with 20,002 lines. Put a comment with the first marker on line 1, 20,000 constant declarations after it and a comment with the second marker on the last line. Leave out the final line break. We don’t publish our copy, so a rebuilt file will match this description but not every character.
2. Use the versions above on one Mac. Give each editor its own copy, with the network off and the windows at the sizes above. Start Cursor without extensions or updates and Zed without language servers.
3. Warm up both editors first and save a capture of each marker as the reference.
4. Press Command-Down. Stop the timer at the first window capture that shows the last line, and check again at least 300 ms later. Press Command-Up and do the same for the first line.
5. Run several pairs and swap which editor goes first each time. We ran 20 across three blocks and discarded both editors’ results whenever a pair failed our computer activity checks. The table shows why we discarded each pair.

These notes don’t include our capture script, the exact sandbox settings or the numerical limits for the activity checks, so you can repeat the job but not our exact measurement.

Times below are milliseconds. Each row covers both commands in both editors.

| Pair | First editor | Cursor end |    Zed end | Cursor start |  Zed start | Decision                                          |
| ---: | ------------ | ---------: | ---------: | -----------: | ---------: | ------------------------------------------------- |
|    1 | Cursor       |  44.325417 |  94.002083 |    41.190625 |  86.502583 | disk throughput, disk transactions, pageouts      |
|    2 | Zed          |   56.51975 |  83.857791 |     45.53525 |  81.377916 | disk throughput, disk transactions, pageouts      |
|    3 | Cursor       |     42.291 |  151.31075 |       42.887 |  82.956625 | disk throughput, pageouts                         |
|    4 | Zed          |  39.992583 | 121.680667 |    40.266417 |  90.709666 | disk throughput, CPU, disk transactions, pageouts |
|    5 | Cursor       |  62.931459 |  83.968917 |     54.49175 | 128.543416 | disk throughput, disk transactions                |
|    6 | Zed          |  46.831334 |  87.346084 |    48.829917 |  98.429083 | disk throughput, disk transactions, pageouts      |
|    7 | Cursor       |  45.909959 |   82.94425 |    45.340917 |  81.141958 | disk throughput, pageouts                         |
|    8 | Zed          |   46.30825 |  84.037459 |    71.428875 |  55.101167 | pageouts                                          |
|    9 | Cursor       |  49.760959 |  82.279583 |    73.805125 |     64.577 | disk throughput, disk transactions                |
|   10 | Zed          |  45.045542 |  48.484333 |    67.365792 |   100.5315 | disk throughput, disk transactions                |
|   11 | Cursor       |  46.958958 |  82.878708 |    48.021834 | 156.635833 | disk transactions, pageouts                       |
|   12 | Zed          |   44.68925 |  52.110833 |    53.698208 |  60.334125 | Retained                                          |
|   13 | Cursor       |  41.807834 |  87.208791 |    40.345125 |     78.761 | disk throughput, disk transactions, pageouts      |
|   14 | Zed          |  42.054459 |  88.923833 |     44.00875 |  159.86775 | disk throughput, pageouts                         |
|   15 | Cursor       |  46.863209 |    48.6295 |    63.297625 |  52.724458 | pageouts                                          |
|   16 | Zed          |  46.828959 |    61.3225 |    54.317792 |  52.374167 | Retained                                          |
|   17 | Cursor       |  48.667667 |  80.007084 |    53.321167 |  54.152083 | Retained                                          |
|   18 | Zed          |     43.046 |  56.351916 |     56.93775 | 121.977541 | Retained                                          |
|   19 | Cursor       |  40.040334 |  86.548833 |    42.426375 |  53.288208 | Retained                                          |
|   20 | Zed          |  51.738833 |  79.236458 |    46.218958 | 127.642667 | Retained                                          |

## Chat persistence and image processing

- **Open WebUI 0.14.3.** Use a local scripted chat provider with a fixed reply listing the two paid orders and the void order. In one chat send the ledger three times, numbering each turn. Reload the page and verify that the third copy of the reply and all earlier turns remain. We checked the restored conversation visually and located the third reply in the page. ChatGPT was not tested.
- **ComfyUI 0.49.0.** Run [the four-node graph](graph.json) on CPU, changing the input color from red to green to blue. Leave caching enabled. The first color had a warm-up. Decode each saved PNG and check all pixels. [The results](pixels.json) list width, height, expected RGB as a decimal integer and whether all pixels matched. Every 960 × 540 result matched its expected cyan, magenta or yellow. We limited this check to primary colors after a preliminary non-primary sample changed by one channel level. These results cover pixel accuracy only.

### Why there’s no Midjourney speed comparison

[Midjourney’s terms](https://docs.midjourney.com/hc/en-us/articles/32083055291277-Terms-of-Service) prohibit automated interaction with the service. That rules out our scripted input timing method even for edits to an unsent prompt. We recorded no Midjourney timings. The ComfyUI graph above uses no image model and cannot establish how long either app takes to generate an image.

## Prompt editing on December 20

We compared the signed-out Manus composer (web manifest `7069ece56019`) and OpenClaw Control UI Compose 2026.12.13 (`f3484c09`) with its gateway disconnected. No prompt went to a model. Both pages ran in Chromium 156.0.8078.4 on one shared M5 Pro with macOS 27.2. We excluded warmup, earlier separate sessions and interrupted runs. Six alternating pairs remained, with each editor going first three times.

Paste the text “Compare 281 bike orders with 240 last week. Batch A1.” Increment the first number and batch number together through 286 and A6. Select the entire prompt, then press Backspace. We checked two consecutive frames for the pasted text or the restored placeholder and verified the result again after 250 ms.

All 24 checks passed. We tested only the draft text. For the Mac comparison, see [editing an unsent prompt](manus-editing.md).

## Individual local timings on December 19

These three M4 Max checks have no corresponding measurement in the other app. Times include polling and automation on a shared machine.

- Ghostty took 2,354, 709 and 1,016 ms from launching the process to seeing PASS in the result file. The script checked about every 100 ms. We retained all three launches.
- T3 Code took 128, 128 and 128 ms from Enter in its open terminal to detecting PASS in the output file. The check ran every 20 ms in one session.
- Open WebUI took 223, 105 and 85 ms from Enter to the expected scripted reply becoming visible in three successive turns. A reload retained the replies.

## Plain-text navigation

On December 20, 2026 we tested VS Code 1.106.2 and Zed 0.174.6 (20250220.175127) on an M2 Pro running macOS 26.5.2 (25F84). Both editors used Plain Text with 16-point Menlo, 24-point rows and 23 full rows visible. Each 1,024 × 700 point window showed an identical read-only file with 20,001 lines, LF endings and no wrapping (1,060,025 bytes, SHA-256 0f3bfedbdcf9890809e484f358907d1721bacc0f49e3421eae89f20eb6ef9cd5). We excluded the earlier session in which the editors used different syntax highlighting.

1. Start at line 16,001, column 1. Open Find, clear the field and type “qqqq” at a target interval of 65 ms. Check the highlighted match at line 10,001, column 12. Dismiss Find and confirm the four selected characters.
2. Open Go to Line, type “16001” and press Return. Check for JUNIPER at line 16,001, column 1 with the dialog closed.

We measured from the first targeted keydown to the first matching ScreenCaptureKit callback for the editor window using CLOCK_UPTIME_RAW. The confirmation frame arrived 371–440 ms later, outside the timer. The elapsed time includes keyboard pacing, monitoring overhead and capture delivery. Input dispatch varied and the editors had different layouts.

After four warmups, 4 of 24 pairs passed. We added a quiet period before attempts 18–24. The 20 exclusions had overlapping causes. We recorded 15 pageout failures, nine disk throughput failures, five transaction-rate failures and two CPU failures. VS Code went first in attempts 7 and 23. Zed went first in 8 and 22. We kept these observations separate from the four-editor launch and edit grades.

| Attempt | VS Code find (ms) | Zed find (ms) | VS Code go to line (ms) | Zed go to line (ms) |
| ------- | ----------------: | ------------: | ----------------------: | ------------------: |
| 7       |           272.901 |       273.187 |                 378.581 |             456.638 |
| 8       |           289.895 |       273.910 |                 387.676 |             385.137 |
| 22      |           272.880 |       261.506 |                 389.617 |             393.856 |
| 23      |           263.998 |       259.297 |                 394.699 |             431.501 |
