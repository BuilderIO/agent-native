# Saving a one-word edit in Zed and code-server

December 26, 2026. Ubuntu 24.04.5, Zed 1.33.0 and code-server 4.150.0 (Code 1.150.0) in Chromium 156. Both editors used their default editing settings.

Before testing, we fixed the ten packages below and checked their names and versions against the npm registry. We gave each editor a fresh copy of each folder, opened package.json and inserted the word “Example” followed by one space at the start of the description. We saved once. A project passed only if the saved bytes matched the input plus that insertion and no other file or path changed. We did not run the packages or reopen them in another editor.

Both editors kept the edited description in all ten projects. The other 64 files were unchanged. In agent-base, Zed added one LF byte after the closing brace, consistent with [its default final newline setting](https://github.com/zed-industries/zed/blob/v1.33.0/assets/settings/default.json). No other bytes differed.

| Package           | Version | Expected bytes | Zed bytes | code-server bytes |
| ----------------- | ------- | -------------: | --------: | ----------------: |
| abbrev            | 4.0.0   |           1240 |      1240 |              1240 |
| agent-base        | 7.1.4   |           1067 |      1068 |              1067 |
| aproba            | 2.1.0   |            748 |       748 |               748 |
| archy             | 1.0.0   |            986 |       986 |               986 |
| balanced-match    | 4.0.4   |           1604 |      1604 |              1604 |
| bin-links         | 6.0.2   |           1486 |      1486 |              1486 |
| binary-extensions | 3.1.0   |            835 |       835 |               835 |
| brace-expansion   | 5.0.9   |           1559 |      1559 |              1559 |
| cacache           | 20.0.4  |           1973 |      1973 |              1973 |
| chalk             | 5.6.2   |           1648 |      1648 |              1648 |
