# How much can a formatter affect saving?

December 19, 2026 · Apple M2 Pro, 16 GiB · macOS 26.5.2 (25F84)

On this offline machine Zed 0.174.6 logged a formatter installation timeout in every default trial. Disabling formatting on save cut the median from 2.10 seconds to 25 milliseconds. This describes an older build under specific network conditions. It is a troubleshooting example, not an estimate for current Zed releases.

## Time until a saved edit was readable

Times in milliseconds, in trial order. Each median covers three successful trials. Different input methods and folder contexts make a single ranking misleading.

| Editor              | Condition                    |   First |  Second |   Third |  Median |
| ------------------- | ---------------------------- | ------: | ------: | ------: | ------: |
| Lapce 0.4.6         | File only                    |   15.19 |   15.02 |   18.07 |   15.19 |
| Zed 0.174.6         | File only, defaults          | 2096.19 | 2034.99 | 2117.97 | 2096.19 |
| Zed 0.174.6         | Format on save off           |   26.81 |   24.38 |   24.59 |   24.59 |
| CodeEdit 0.3.6      | File only, autosave possible | 1902.93 | 1903.00 | 1898.74 | 1902.93 |
| VS Code 1.106.2     | File only, DevTools          |   21.81 |   16.88 |   15.52 |   16.88 |
| VS Code 1.106.2     | Workspace, DevTools          |    9.98 |   12.72 |   20.98 |   12.72 |
| code-server 4.151.0 | Workspace, first series      |   47.03 |   48.23 |   47.86 |   47.86 |
| code-server 4.151.0 | Workspace, matched series    |   51.02 |   52.04 |   54.42 |   52.04 |

## Repeat the experiment

1. Export [this repository revision](https://github.com/BuilderIO/agent-native/tree/8eae1b0c962b011c2e527d7e8e9a472d113dbe04) with git archive. Use a disposable copy of the root pnpm-lock.yaml (1,865,108 bytes, 46,213 newlines). Keep installed dependencies and Git metadata outside it.
2. Open the file directly or use Quick Open in the workspace. Use a fresh profile and no additional extensions. For the paired VS Code runs use Chrome DevTools Protocol. We ran code-server locally in Chrome 159.0.8154.108. Native inputs used macOS CGEvent. All three native VS Code attempts failed verification and were excluded.
3. Insert an ASCII x at the beginning. After 150 ms start a timer immediately before sending Command-S. Check file size roughly every 2 ms and verify the whole file contains x followed by the original bytes. Stop the timer on verification. This includes readback overhead and does not measure durable storage.
4. Restore the input after each trial. Repeat three times. Also try without saving. CodeEdit persisted the edit after 2077.58 ms without a shortcut, compared with 2087.14 ms from the edit with a shortcut. Its explicit save latency remains unresolved.

Caches and background load were uncontrolled. The [M4 plain-text checks](README.md) used a different file and methodology. Keep those results separate.
