# Ghostty and iTerm2

December 29, 2026 · Same-session alternate-screen output throughput stress test comparing **Ghostty 1.4.0** and **iTerm2 3.7.11** on an Apple M4 Mac mini (Mac16,10, 16 GB memory, macOS 27.3 build 26C62).

## Method

Both terminals were configured with the exact same font (`Menlo 13pt`), window grid (`128 columns x 47 rows`, verified from `TIOCGWINSZ` on every counted run) and dark color palette. Every job ran inside the alternate screen buffer (`\x1b[?1049h` to `\x1b[?1049l`) with no scrollback so differing scrollback limits did not enter the run.

Three synthetic binary payloads of 8,192 lines each were generated once before Round 1 and written in 64 KB chunks directly to `/dev/tty`:

1. **Server log lines**: 512 repeats (4,194,304 lines, 398 MB of plain ASCII log lines).
2. **Colored test lines**: 256 repeats (2,097,152 lines, 216 MB of ANSI SGR colored test results).
3. **Japanese text**: 256 repeats (2,097,152 lines, 279 MB of UTF-8 Japanese inventory lines).

The timer started immediately before writing the first byte and stopped when the terminal answered a Primary Device Attributes query (`\x1b[c`) sent after the final byte. Both apps ran three counted rounds in alternating order (Round 1: Ghostty then iTerm2; Round 2: iTerm2 then Ghostty; Round 3: Ghostty then iTerm2).

An initial Ghostty Round 1 started before macOS finished resizing the window (`98x38` instead of `128x47`). That start was discarded and Ghostty Round 1 was repeated with a 0.6 second startup settle delay so all 18 counted rows ran at `128x47`.

## Median results (ungraded stress test)

| Job                                                            | Ghostty 1.4.0 | iTerm2 3.7.11 |
| -------------------------------------------------------------- | ------------- | ------------- |
| Alternate-screen throughput: 4.19M server log lines (398 MB)   | 0.83 s        | 11.61 s       |
| Alternate-screen throughput: 2.10M colored test lines (216 MB) | 1.06 s        | 21.87 s       |
| Alternate-screen throughput: 2.10M Japanese lines (279 MB)     | 0.61 s        | 48.38 s       |

[Every counted round](runs.csv).

## Limits

- Because this synthetic test runs in alternate-screen mode with no scrollback and times the Primary Device Attributes reply, the guide presents these numbers ungraded.
- Answering a Primary Device Attributes query confirms parser and screen-buffer completion rather than every intermediate frame drawn on screen.
- Multi-hundred-megabyte continuous streams do not measure everyday interactive responsiveness, typing latency, cold startup time, memory growth or scrollback search speed.
- For the Japanese text payload, we did not verify whether either terminal stayed on its GPU fast path or fell back to software font rendering for CJK glyphs.

## Session restoration verification

We verified both terminals under matched abrupt exit and normal quit:

- **Ghostty 1.4.0** (`window-save-state = always`): both a normal `Cmd+Q` quit (Apple M4 Mac mini, macOS 27.3) and an abrupt `SIGKILL` of the Ghostty process (Apple Silicon Mac, macOS 26.6.2 build 25G83) terminated the running shell process; relaunching restored window state with a fresh shell process rather than reattaching to the prior PID. Keeping shells alive after closing Ghostty requires a multiplexer such as `tmux`.
- **iTerm2 3.7.11** (default Session Restoration): killing the UI process abruptly (`SIGKILL`, Apple M4 Mac mini, macOS 27.3) left `iTermServer-3.7.11` and its daemon socket running in the background, and relaunching iTerm2 reattached the already-running shell session. A normal `Cmd+Q` quit closed the session cleanly. Update-restart survival, the macOS System Settings > Desktop & Dock > Close windows when quitting an application prerequisite, the iTerm2 Settings > General > Startup policy, the Settings > Advanced `Cmd+Q` override and reboot job termination are documented at [iTerm2 Session Restoration](https://iterm2.com/documentation-restoration.html).
