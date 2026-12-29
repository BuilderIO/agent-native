# Ghostty and iTerm2

December 29, 2026 · Same-session terminal output throughput test comparing **Ghostty 1.4.0** and **iTerm2 3.7.11** on an Apple M4 Mac mini (Mac16,10, 16 GB memory, macOS 27.3 build 26C62).

## Method

Both terminals were configured with the exact same font (`Menlo 13pt`), window grid (`128 columns x 47 rows`, verified from `TIOCGWINSZ` on every counted run) and dark color palette. To compare terminal parsing and rendering like-for-like without differing scrollback limits skewing results, every job ran inside the alternate screen buffer (`\x1b[?1049h` to `\x1b[?1049l`).

Three synthetic binary payloads of 8,192 lines each were generated once before Round 1 and written in 64 KB chunks directly to `/dev/tty`:

1. **Server log lines**: 512 repeats (4,194,304 lines, 398 MB of plain ASCII log lines).
2. **Colored test lines**: 256 repeats (2,097,152 lines, 216 MB of ANSI SGR colored test results).
3. **Japanese text**: 256 repeats (2,097,152 lines, 279 MB of UTF-8 Japanese inventory lines).

The timer started immediately before writing the first byte and stopped when the terminal answered a Primary Device Attributes query (`\x1b[c`) sent after the final byte. Both apps ran three counted rounds in alternating order (Round 1: Ghostty then iTerm2; Round 2: iTerm2 then Ghostty; Round 3: Ghostty then iTerm2).

An initial Ghostty Round 1 started before macOS finished resizing the window (`98x38` instead of `128x47`). That start was discarded and Ghostty Round 1 was repeated with a 0.6 second startup settle delay so all 18 counted rows ran at `128x47`.

## Median results

| Job | Ghostty 1.4.0 | iTerm2 3.7.11 |
| --- | --- | --- |
| Work through 4.19 million server log lines (398 MB) | 0.83 s | 11.61 s |
| Work through 2.10 million colored test lines (216 MB) | 1.06 s | 21.87 s |
| Work through 2.10 million lines of Japanese text (279 MB) | 0.61 s | 48.38 s |

[Every counted round](runs.csv).

## Limits

- Answering a Device Attributes query confirms the terminal processed the byte stream, not that every intermediate frame was drawn on screen.
- Multi-hundred-megabyte continuous streams exaggerate throughput differences relative to everyday short shell commands.
- We did not time interactive keystroke latency, cold startup time, memory growth or scrollback search speed.

## Session restoration verification

On the same Mac, we verified both terminals' restart behavior:

- **Ghostty 1.4.0** (`window-save-state = always`): quitting with `Cmd+Q` terminated the running shell process; relaunching restored window state with a fresh shell process rather than reattaching to the prior PID.
- **iTerm2 3.7.11** (default Session Restoration): killing the UI process abruptly (`SIGKILL`) left `iTermServer-3.7.11` and its daemon socket running in the background, and relaunching iTerm2 reattached the already-running shell session. A normal `Cmd+Q` quit closed the session cleanly.
