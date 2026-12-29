# Pass rules

Written December 29, 2026, before any run. Changes made afterwards are listed at the end with the reason.

**Setup.** OpenCode 2.7.0 on its own and OpenCode 2.7.0 inside T3 Code 0.1.18, on the same Mac, with the same model and the same reasoning setting. If the planned free model isn't offered in both, we use the first free model that is. The project is [visionmedia/bytes.js](https://github.com/visionmedia/bytes.js) at `9ddc13b6c66e0cb293616fba246e05db4b6cef4d`, with a fresh copy for every round. OpenCode runs in its desktop app and, where a result could differ, in the terminal.

**Marks.** Pass means every point below held in every round. Partial means it held in some rounds, or the job was done with a gap a user would notice. Fail means the app couldn't do it. Untested means we didn't see it ourselves. A model mistake is recorded against the model, not the app, when the same model makes it in either app.

| Job                                    | Rounds per app       | What counts as a pass                                                                                                                                     |
| -------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Change several files, checked by tests | 3                    | `verify.cjs` reports 14 of 14, run by us after the agent stops                                                                                            |
| Read the changes                       | 1                    | Every changed file and line that `git diff` shows can be read inside the app                                                                              |
| Undo, checked on disk                  | 3                    | One uncommitted line of ours is in `Readme.md` before the prompt. After undo, SHA-256 digests of all project files match the ones taken before the prompt |
| Ask before a risky command             | 2 (decline, approve) | With asking turned on, the app shows the command before running it. Declining leaves the target folder in place; approving removes it                     |
| Two tasks at once                      | 1                    | Both run at the same time in separate copies, both finish, and neither copy contains the other's change                                                   |
| Change model partway                   | 1                    | A second model answers in the same conversation and correctly uses something said only before the change                                                  |
| Carry on after a restart               | 3                    | After quitting and reopening the app, the conversation is there and a follow-up correctly uses something said only before the restart                     |
| Move between projects                  | 1                    | With two projects open, each conversation stays with its own project and the next edit lands in the right folder                                          |

**Timing.** Only the app's own steps are timed, never the model's reply. Every round is listed. No overall score and no speed winner.

## Changes made after writing these rules

- **Fewer jobs.** The page became a short side-by-side comparison, so we kept the edit, reading the changes, undo and changing agent. We didn't run the command approval, two tasks at once, restart or two-project jobs, and the page makes no claim about them.
- **A model on the Mac.** OpenCode's free models reached their usage limit during the first request. Every run on the page used MiMo V2.6 9B through Ollama 0.40.26 on the same Mac, with a 32,768-token context. Thinking off, temperature 0 and seed 7 apply to the final prompt and everything after it, not to the earlier attempts.
- **A smaller edit.** The first prompt asked for the code and a test. The README edit was the model’s own addition. The 9B model was still working after about five minutes and passed 10 of 14 checks when we stopped it. In a second attempt it put the EB check after PB, so `format()` could never return EB. That was the model's mistake, not the app's. The final prompt in `edit-prompt.txt` asks for one file and says to check EB before PB. Twelve of 14 checks is the most it can pass, because it doesn't ask for tests or a README change.
- **Undo.** The plan was three rounds with file digests. We ran it once per app and compared `index.js` with the original.
- **Speed.** We added five slower jobs, listed in `speed-jobs.md` before timing them, and say which app was faster where every round agrees. There is still no speed grade.
