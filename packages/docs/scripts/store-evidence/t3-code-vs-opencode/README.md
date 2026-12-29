# T3 Code vs OpenCode: what we ran

December 29, 2026, on an M4 Mac. T3 Code 0.1.18, OpenCode 2.7.0 and Pi 1.12.0, each with an empty profile. The project was [visionmedia/bytes.js](https://github.com/visionmedia/bytes.js) at `9ddc13b6c66e0cb293616fba246e05db4b6cef4d`, with a separate copy for each app.

Every agent used MiMo V2.6 9B through Ollama 0.40.26, with a 32,768-token context, thinking off, temperature 0 and seed 7.

## The same request in both apps

The prompt is in `edit-prompt.txt`. Each app ran it once on camera. `verify.cjs.txt` is the check we ran afterwards.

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

## Speed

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
