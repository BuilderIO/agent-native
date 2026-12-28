# Typing, deleting and starting in the desktop apps

December 28, 2026 · Hermes Agent 0.23.5 (built from tag v0.23.5, commit a428f534, signed locally) and OpenClaw 2026.12.21 on a MacBook Pro with an M5 Pro chip. Rounds alternated which app went first. No model was connected and nothing was sent.

Times in milliseconds, in round order. Each job uses the median of its rounds.

| App          | Job                              | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 |
| ------------ | -------------------------------- | ------: | ------: | ------: | ------: | ------: |
| Hermes Agent | Type 2,000 characters            |  1012.5 |  1038.3 |  1003.9 |         |         |
| Hermes Agent | Delete 2,000 characters          |  1108.8 |  1072.2 |  1043.4 |         |         |
| Hermes Agent | Start the app until you can type |  4848.9 |  5164.1 |  4452.8 |  4507.7 |  4421.0 |
| OpenClaw     | Type 2,000 characters            |  4143.6 |  3862.5 |  4141.7 |         |         |
| OpenClaw     | Delete 2,000 characters          |  2108.7 |  2393.4 |  2153.3 |         |         |
| OpenClaw     | Start the app until you can type |  4886.7 |  4864.6 |  6567.5 |  4327.4 |  4841.3 |

- A start runs from a fully closed app and backend to the first frame showing the empty message box. The disk cache was warm.
- OpenClaw showed no window until it was opened again, and it opened on its model settings. The script checked every quarter second, reopened it once and clicked the chat icon. From the settings page first showing to the message box took 0.34 to 0.58 seconds (median 0.475), which covers that wait and the page change. Taking the whole gap off changes neither letter grade.
- The start times vary by 16% for Hermes Agent and 46% for OpenClaw over five rounds.
- After OpenClaw's third delete, the clipboard check read 12 characters although the last frame showed an empty box. The round is counted.
- Switching screens seven times was also timed. Both apps took under a second, so it isn't counted.
- The captured areas differ: 1518 by 952 pixels for Hermes Agent and 1230 by 850 for OpenClaw.
