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

### Repeat the file test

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

## Chat persistence and image processing

- **Open WebUI 0.14.3.** Use a local scripted chat provider with a fixed reply listing the two paid orders and the void order. In one chat send the ledger three times, numbering each turn. Reload the page and verify that the third copy of the reply and all earlier turns remain. We checked the restored conversation visually and located the third reply in the page. ChatGPT was not tested.
- **ComfyUI 0.49.0.** Run [the four-node graph](graph.json) on CPU, changing the input color from red to green to blue. Leave caching enabled. The first color had a warm-up. Decode each saved PNG and check all pixels. [The results](pixels.json) list width, height, expected RGB as a decimal integer and whether all pixels matched. Every 960 × 540 result matched its expected cyan, magenta or yellow. We limited this check to primary colors after a preliminary non-primary sample changed by one channel level. We did not test image generation or Midjourney.

## Prompt editing on December 20

We compared the signed-out Manus composer (web manifest `7069ece56019`) and OpenClaw Control UI Compose 2026.12.13 (`f3484c09`) with its gateway disconnected. No prompt went to a model. Both pages ran in Chromium 156.0.8078.4 on one shared M5 Pro with macOS 27.2. We excluded warmup, earlier separate sessions and interrupted runs. Six alternating pairs remained, with each editor going first three times.

Paste the text “Compare 281 bike orders with 240 last week. Batch A1.” Increment the first number and batch number together through 286 and A6. Select the entire prompt, then press Backspace. Start at the keydown for Command-V or Backspace. Require two consecutive frames with the correct text or restored placeholder in a visible, focused, unobscured editor. Verify again 250 ms later. Clipboard setup, selection and the final verification fall outside the timers.

| Task in milliseconds |    1 |    2 |    3 |    4 |    5 |    6 |
| -------------------- | ---: | ---: | ---: | ---: | ---: | ---: |
| Manus paste          | 29.5 | 27.3 | 29.8 | 30.1 | 29.4 | 30.1 |
| OpenClaw paste       | 30.2 | 28.8 | 30.4 | 30.2 | 30.4 |   30 |
| Manus clear          | 23.1 | 26.8 | 25.5 |   19 |   21 | 31.5 |
| OpenClaw clear       | 17.7 | 25.2 | 23.8 | 22.5 | 30.9 | 27.4 |

All 24 results passed. Differences this small can come from frame timing alone. This test says nothing about sending, task execution or response quality.

## Individual local timings on December 19

These three M4 Max checks have no corresponding measurement in the other app. Times include polling and automation on a shared machine.

- Ghostty took 2,354, 709 and 1,016 ms from launching the process to seeing PASS in the result file. The script checked about every 100 ms. We retained all three launches.
- T3 Code took 128, 128 and 128 ms from Enter in its open terminal to detecting PASS in the output file. The check ran every 20 ms in one session.
- Open WebUI took 223, 105 and 85 ms from Enter to the expected scripted reply becoming visible in three successive turns. A reload retained the replies.
