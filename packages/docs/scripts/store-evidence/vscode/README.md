# Opening and editing large text files in VS Code

[Recorded run](results.json) · [Test](test.cjs) · [Launcher](run.sh)

On a Mac with Node.js and Visual Studio Code installed in Applications, run `bash run.sh` from this directory. The launcher creates a temporary profile, disables user extensions and starts a hidden extension test session. It writes `local-results.json` beside the recorded results. Allow about 400 MiB for temporary files.

On December 19, 2026, we used Microsoft's VS Code 1.148.0 on an Apple M4 Max. We created plain text files in three sizes with identical 128-byte lines, including the newline. Each opening used a new path. The files had just been written and may have been cached. We rotated the order of the sizes and discarded the first run for each.

| Plain text | Open, median of 5 | Insert one character, median of 55 |
| ---------- | ----------------: | ---------------------------------: |
| 1 MiB      |          16.05 ms |                            0.32 ms |
| 10 MiB     |          70.82 ms |                            1.33 ms |
| 50 MiB     |         401.74 ms |                            8.45 ms |

**Opening** starts just before the extension calls `openTextDocument` and ends when `showTextDocument` resolves. The application is already running. The test checks the language and line count.

**Editing** measures how long `editor.edit` takes to insert a single character at the start of the document. We repeated that operation 11 times after each open and verified the version and inserted text each time.

These timings stop at API completion. They exclude screen paint and keyboard input. They tell us little about long lines, syntax highlighting or an active software project with extensions. See individual runs for variation. The five measured opens at 50 MiB ranged from 260 to 445 ms.
