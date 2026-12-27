# OpenClaw and Hermes Agent on December 27, 2026

We used one Mac for three rounds of each task. Times are milliseconds from process launch. We made no model requests.

| Task                 | OpenClaw 2026.12.22    | Hermes Agent 0.23.5    |
| -------------------- | ---------------------- | ---------------------- |
| List skills          | 1108.9, 1123.1, 1123.9 | 302.5, 304.3, 358.4    |
| Launch and show help | 2400.3, 2395.0, 2383.2 | 4374.4, 1876.1, 1858.7 |
| Resume conversation  | 1463.7, 1029.3, 1013.7 | 4794.8, 2013.2, 1975.8 |

We checked that the list contained the same test skill when the command exited. OpenClaw went first in round one and Hermes in rounds two and three. The launch and resume tests alternated the first app. We retained every round.

For launch we submitted `/help` at the first ready prompt and waited for the help panel. Hermes had already shown its telemetry choice before timing. Its provider address pointed to an unused local port. OpenClaw used its local chat interface.

For resume we imported the same 5,914,610-byte synthetic conversation with 2,400 request and response pairs. We stopped when the marker in the last message appeared. OpenClaw used a local gateway. Hermes used its chat interface. Earlier practice with a different console, a session export and shorter conversations is excluded.
