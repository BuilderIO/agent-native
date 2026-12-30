# OpenClaw and Hermes Agent on December 30, 2026

We used one Mac mini (M4, 16 GB, macOS 26.6.2) for three rounds of each task, with OpenClaw 2026.12.22, Hermes Agent 0.23.5 (commit a428f5344f, Python 3.14.11) and Node 24.18.0. Times are milliseconds from process launch. We made no model requests and sent no messages.

| Task                 | OpenClaw               | Hermes Agent           |
| -------------------- | ---------------------- | ---------------------- |
| List skills          | 1083.2, 1104.1, 1082.4 | 393.9, 397.8, 392.1    |
| Launch and show help | 2408.7, 2425.4, 2575.4 | 1650.4, 1549.9, 1580.2 |
| Resume conversation  | 1380.3, 1133.2, 1133.2 | 1648.4, 1560.4, 1633.2 |

A second checker got the same times. In every task OpenClaw went first in rounds one and three and Hermes in round two. Each app did one practice run of each task first.

## When the clock stopped

One Terminal window (180 by 50) held a small relay that ran each app. The clock started when the relay launched the app's process. We recorded every changed screen frame with ScreenCaptureKit. The clock stopped at the first frame from which the window below its title bar matched the final frame, ignoring a blinking cursor, Hermes's elapsed-time counter and luminance differences of 24 or less.

## Jobs

- List skills: `openclaw skills list` and `hermes skills list --source local`, until the finished list with the test skill was on screen. OpenClaw's list also includes its bundled skills, while Hermes's shows local skills only.
- Launch and show help: `openclaw chat --local` and `hermes chat --cli`. The relay sent `/help` as soon as the app showed it was ready. Hermes pointed to an unused local port.
- Resume conversation: `openclaw tui --session` (with its gateway started beforehand) and `hermes chat --cli --resume`, on the same imported 5,914,610-byte synthetic conversation of 4,800 messages.

Helpers that an app started itself stayed running. We paused 13 unrelated processes on the Mac during the counted rounds.

These results replace our December 27 run, whose timer stopped at the first matching text and saved no screen.
