# T3 Code vs OpenCode: what we ran

December 29, 2026, on an M4 Mac. T3 Code 0.1.18, OpenCode 2.7.0 and Pi 1.12.0, each with an empty profile. The project was [visionmedia/bytes.js](https://github.com/visionmedia/bytes.js) at `9ddc13b6c66e0cb293616fba246e05db4b6cef4d`, with a separate copy for each app.

The edit, handoff and undo runs on the page used MiMo V2.6 9B through Ollama 0.40.26, with a 32,768-token context, thinking off, temperature 0 and seed 7. T3 Code still shows the word “Thinking” while it waits for any reply.

## Opening hero clips

The two opening clips (`t3-open.mp4` and `oc-open.mp4`) are matched real desktop captures on the same `bytes.js` repo, recorded at 30 fps with a visible cursor and no cuts. In each app, the cursor opens the model picker, picks a local Qwen2.5-Coder model through Ollama 0.40.26 (`qwen2.5-coder:3b` in T3 Code and `qwen2.5-coder:7b` in OpenCode, 16,384-token context), types the same short prompt (`Explain how to format bytes in JS with a 5-line helper and example.`), submits it, and streams the reply live.

## The same request in both apps

This is one example with one small model. It shows how each app feels to use, not which one codes better.

The prompt is in `edit-prompt.txt`. Each app ran it once, and both results are kept. `verify.cjs.txt` is the check we ran afterwards.

An earlier OpenCode take put EB after PB and didn’t finish. We then clarified the prompt, turned thinking off and fixed the model’s settings for both apps. T3 Code never ran the first prompt.

|                     | OpenCode in T3 Code | OpenCode on its own |
| ------------------- | ------------------- | ------------------- |
| Checks passed       | 12 of 14            | 12 of 14            |
| Files changed       | `index.js`          | `index.js`          |
| Project's own tests | Pass                | Pass                |

Both miss the same two checks, for added tests and a README change. The prompt doesn't ask for either.

## Changing agent

We switched the finished T3 Code chat from OpenCode to Pi, then asked: “Without opening any files, what did we just change and why is EB checked first?” T3 Code added a “Context handoff” line. Pi listed all three edits and gave the right reason.

What stays behind comes from [T3 Code's docs](https://github.com/pingdotgg/t3code/blob/v0.1.18/docs/user/portable-handoffs.md). We didn't test it.

## Undo

- **OpenCode:** `/undo` restored `index.js` in the project folder and left an unrelated new file alone. `/redo` brought the edit back.
- **T3 Code, project folder:** “Edit from here” offered “Revert and keep changes”. “Revert files too” was disabled.
- **T3 Code, worktree:** we asked Pi for a one-line edit in a chat with its own worktree. “Revert files too” was enabled there and restored `index.js`.

## Features

`feature-rows.md` lists every row and where it came from. We chose them from the most-wanted requests in both projects and what people comparing the two keep raising, before checking either app. The page shows them in a different order, with the ones that decide between the two first. “Hands-on” marks mean we did it ourselves on this Mac. Everything else comes from the makers’ own pages, read for T3 Code 0.1.18 and OpenCode 2.7.0.

- OpenCode’s free models stopped our first request with “Free usage limit reached”.
- T3 Code 0.1.18 in Auto mode, running OpenCode 2.7.0 on macOS, asked for approval before `git status` and again before `npm test`. [Issue 11458](https://github.com/pingdotgg/t3code/issues/11458) reports the same on OpenCode 1.18.30 under WSL2.
- A project’s `opencode.json` allowed shell commands, except two harmless scripts we made up: one set to `deny` and one to `ask`. OpenCode 2.7.0 on its own refused both, the second because `opencode run` can’t ask. T3 Code 0.1.18 with OpenCode 2.7.0, in a new chat on its default Full access, ran both without asking. Its [OpenCode adapter](https://github.com/pingdotgg/t3code/blob/v0.1.18/packages/provider-opencode/src/server/v2/adapter.ts) adds an allow-everything rule after yours, and OpenCode uses the last rule that matches. We tried each once, and didn’t test the other permission levels with these rules.
- What carries over from Claude Code comes from OpenCode’s docs on [skills](https://opencode.ai/docs/skills/), [instructions](https://opencode.ai/docs/instructions/) and [Claude Agent](https://opencode.ai/docs/claude-agent/). We didn’t test it.
- `t3 thread` can start a chat and send messages from a script. We found no way to type into a chat in the terminal.

## User feedback

The grades use only the published review counts in `../community/december/feedback-counts.json`: 34 good, 1 mixed and 6 bad for T3 Code, and 32 good, 3 mixed and 23 bad for OpenCode.

Feedback is a fifth of the grade, so we checked both with a second, smaller count on Hacker News. It is separate from the published counts, and the two may include some of the same comments. We set one rule before reading. For each app, take Hacker News comments since November 15, 2026 that name it, newest first, one per person, up to 100. Count only firsthand opinions of the app itself. This is one reviewer’s count, from excerpts, and it isn’t part of any grade.

| App      | Comments read | Good | Mixed | Bad | Second count | Grade on the page |
| -------- | ------------- | ---- | ----- | --- | ------------ | ----------------- |
| T3 Code  | 67            | 28   | 2     | 6   | 80.6         | 84.1              |
| OpenCode | 100           | 12   | 1     | 8   | 59.5         | 57.8              |

Both land close to the grade on the page. Most OpenCode comments were about models or its subscription, so only 21 counted. The T3 Code comments counted as bad include three about its usage data.

## Speed

We don’t grade speed. Our site needs three jobs that take at least one app more than a second, and only two of the five new ones did. Reopening the app is a second version of the first job, so we didn’t count it as a third.

### Five jobs, chosen before timing

`speed-jobs.md` is the list we wrote first. Both apps ran OpenCode 2.7.0 with a test model that gives the same fixed answer at once, so waiting for a model isn’t in these times. Every round started by quitting the app and every process it leaves behind. The apps took turns going first. We recorded the window at up to 60 frames a second and stopped the clock when the picture settled. Times are in milliseconds.

| Job                                           | App      | 1    | 2    | 3    | 4    | 5    | Median |
| --------------------------------------------- | -------- | ---- | ---- | ---- | ---- | ---- | ------ |
| Open the app from a full stop                 | T3 Code  | 1432 | 1408 | 1457 | 1400 | 1408 | 1408   |
| Open the app from a full stop                 | OpenCode | 799  | 791  | 816  | 808  | 842  | 808    |
| Send a short message in a new chat            | T3 Code  | 584  | 534  | 500  | 534  | 492  | 534    |
| Send a short message in a new chat            | OpenCode | 809  | 884  | 817  | 809  | 838  | 817    |
| Start a chat in a new copy of a large project | T3 Code  | 1467 | 1341 | 1109 | 1307 | 1942 | 1341   |
| Start a chat in a new copy of a large project | OpenCode | 1142 | 1534 | 1634 | 1600 | 1373 | 1534   |
| Open a change across 400 files                | T3 Code  | 292  | 300  | 285  | 300  | 292  | 292    |
| Open a change across 400 files                | OpenCode | 300  | 275  | 273  | 292  | 284  | 284    |
| Open a chat with 60 long replies              | T3 Code  | 566  | 587  | 591  | 583  | 600  | 587    |
| Open a chat with 60 long replies              | OpenCode | 91   | 91   | 100  | 101  | 91   | 91     |

- The large project is facebook/react, with 7,353 files.
- T3 Code opens to a new chat. OpenCode opens your last one.
- A new worktree in T3 Code starts from the branch on GitHub, which includes a check over the network. OpenCode starts from the local copy.
- In the 400-file job, OpenCode’s rounds 1 to 3 recorded no change to time, because our script closed the panel instead of opening it. Rounds 6 to 8 replaced them, so its five times above are rounds 6, 7, 8, 4 and 5, in that order.

### Two earlier jobs

We timed these before choosing the five jobs above. They’re kept here in full and aren’t in the table above.

We clicked or launched each app, recorded its window at up to 60 frames a second and took the time from that moment until the picture stopped changing. The apps took turns going first, the model was idle and both windows were 1408 × 880. Times are in milliseconds, in the order they ran.

| Step                  | App      | 1    | 2    | 3    | 4    | 5    | 6    | 7    | 8    | Median |
| --------------------- | -------- | ---- | ---- | ---- | ---- | ---- | ---- | ---- | ---- | ------ |
| Quit and reopen       | T3 Code  | 1792 | 1611 | 1550 | 1582 | 1525 | 1549 | 1524 | 1625 | 1566   |
| Quit and reopen       | OpenCode | 658  | 483  | 562  | 483  | 558  | 474  | 566  | 483  | 520.5  |
| Open the changed code | T3 Code  | 417  | 268  | 250  | 267  | 259  | 275  | 259  | 274  | 267.5  |
| Open the changed code | OpenCode | 573  | 550  | 557  | 551  | 542  | 1073 | 568  | 550  | 554    |

- T3 Code reopens to a new chat. OpenCode reopens your last one.
- OpenCode's background process keeps running after you quit, so its reopen isn't a cold start.
- Two trial rounds of the reopen test came first, with T3 Code's debugging port on. T3 Code took 2633 and 1858 ms and OpenCode took 592 and 500 ms. They aren't in the medians.
- The changed code was already the last thing open in each side panel, so opening it took one click in both apps.
