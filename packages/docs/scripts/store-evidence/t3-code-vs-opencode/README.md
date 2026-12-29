# T3 Code vs OpenCode: what we ran

December 29, 2026, on an M4 Mac. T3 Code 0.1.18, OpenCode 2.7.0 and Pi 1.12.0, each with an empty profile. The project was [visionmedia/bytes.js](https://github.com/visionmedia/bytes.js) at `9ddc13b6c66e0cb293616fba246e05db4b6cef4d`, with a separate copy for each app.

Every run on the page used MiMo V2.6 9B through Ollama 0.40.26, with a 32,768-token context, thinking off, temperature 0 and seed 7. T3 Code still shows the word “Thinking” while it waits for any reply.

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

`feature-rows.md` lists every row and where it came from. We chose them from the most-wanted requests in both projects and what people comparing the two keep raising, before checking either app. The page shows them in a different order, with the ones that decide between the two first. “Tested” marks mean we did it ourselves on this Mac. Everything else comes from the makers’ own pages, read for T3 Code 0.1.18 and OpenCode 2.7.0.

- OpenCode’s free models stopped our first request with “Free usage limit reached”.
- T3 Code 0.1.18 in Auto mode, running OpenCode 2.7.0 on macOS, asked for approval before `git status` and again before `npm test`. [Issue 11458](https://github.com/pingdotgg/t3code/issues/11458) reports the same on OpenCode 1.18.30 under WSL2.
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
