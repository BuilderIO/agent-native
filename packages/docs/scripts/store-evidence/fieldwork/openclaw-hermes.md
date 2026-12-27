# OpenClaw and Hermes Agent on December 27, 2026

We used one Mac for three rounds of each task. Times are milliseconds from process launch. We made no model requests.

| Task                 | OpenClaw 2026.12.22    | Hermes Agent 0.23.5    |
| -------------------- | ---------------------- | ---------------------- |
| List skills          | 1108.9, 1123.1, 1123.9 | 302.5, 304.3, 358.4    |
| Launch and show help | 2432.8, 2352.8, 2359.9 | 4418.2, 1914.7, 1895.6 |
| Resume conversation  | 1330.1, 1015.4, 1008.2 | 4976.6, 1986.3, 1974.8 |

We checked that the list contained the same test skill when the command exited. OpenClaw went first in round one and Hermes in rounds two and three. OpenClaw went first in every launch and resume round. Hermes took more than twice as long to launch and to resume in round one as in either later round.

A backup overlapped the earlier launch and resume tests. We kept the skills list from before the backup and replaced all three rounds of both other jobs after the backup stopped. The following start times are Pacific time on December 27, 2026.

| Job    | Round | OpenClaw start | Hermes start |
| ------ | ----- | -------------- | ------------ |
| Launch | 1     | 09:17:27.082   | 09:17:30.137 |
| Launch | 2     | 09:17:34.561   | 09:17:37.535 |
| Launch | 3     | 09:17:39.455   | 09:17:42.437 |
| Resume | 1     | 09:18:06.233   | 09:18:07.571 |
| Resume | 2     | 09:18:13.153   | 09:18:14.176 |
| Resume | 3     | 09:18:16.768   | 09:18:17.784 |

For launch we submitted `/help` at the first ready prompt and waited for the help panel. Hermes had already shown its telemetry choice before timing. Its provider address pointed to an unused local port. OpenClaw used its local chat interface.

For resume we imported the same 5,914,610-byte synthetic conversation with 2,400 request and response pairs. We stopped when the marker in the last message appeared. OpenClaw used a local gateway. Hermes used its chat interface. Earlier practice with a different console, a session export and shorter conversations is excluded.
