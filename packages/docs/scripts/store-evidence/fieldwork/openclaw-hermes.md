# OpenClaw and Hermes Agent on December 30, 2026

We used one Mac (M4, 16 GB, macOS 27.3.1) for five rounds of each job and took the middle time, with OpenClaw 2026.12.22, Hermes Agent 0.23.5 (commit a428f5344f, Python 3.14.11) and Node 24.18.0. Times are milliseconds from process launch.

| Job                                  | OpenClaw                               | Hermes Agent                           |
| ------------------------------------ | -------------------------------------- | -------------------------------------- |
| List installed skills                | 671.8, 670.0, 672.6, 672.6, 666.7      | 379.6, 378.4, 383.7, 390.1, 372.4      |
| Launch and show help                 | 1046.9, 1023.5, 1060.7, 1056.7, 1045.9 | 3295.2, 3329.1, 3311.3, 3297.3, 3316.6 |
| Reopen a saved conversation          | 1239.5, 1245.4, 1233.7, 1230.8, 1234.7 | 3258.2, 3263.7, 3258.3, 3248.9, 3273.5 |
| Ask one question and read the answer | 850.4, 765.5, 800.4, 767.1, 782.8      | 2743.6, 2745.9, 2756.0, 2767.0, 2765.1 |

Listing skills took under a second in both apps, so it isn’t graded. Hermes Agent was quicker at it.

## State before each job

OpenClaw’s login service was running, which its quickstart setup installs. None of Hermes Agent’s processes were running. That’s how each installs.

## When the clock stopped

One Terminal window (180 by 50). The clock started when the app’s process was launched and stopped at the first frame matching the final frame, ignoring luminance differences of 24 or less.

## Jobs

- List skills: `openclaw skills list` and `hermes skills list --source local`.
- Launch and show help: each app opened a new conversation (`openclaw tui --session <new>`, `hermes chat --cli`). By default OpenClaw reopens your last conversation.
- Reopen a saved conversation: `openclaw tui --session <key>` and `hermes chat --cli --resume <id>`, the same 4,800 messages.
- Ask one question: `openclaw agent --agent main --session-id <new> --message "What is the capital of France?"` and `hermes -z "What is the capital of France?"`, a new conversation each. For this job only, a stand-in model on the same Mac gave one fixed reply at once, so real answers take longer. We changed Hermes Agent’s provider setting to the stand-in’s address, and gave OpenClaw a provider entry for it as its default model (it had none). Other settings stayed at their defaults. Each try sent one question request.

The launch times for both apps come from the rounds that opened a new conversation. Before the counted question rounds we made extra uncounted tries, two for OpenClaw and three for Hermes Agent. Both apps were warm by the counted rounds. A second checker agreed on all four jobs.

These results replace our earlier December 30 run.
