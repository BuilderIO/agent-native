# VS Code, Zed and VS Code (OSS) large-file test

December 24, 2026. The times, grades and method are in `app/components/store-site/guides/vs-code-performance.ts`. These are the checks behind them.

- The test took no pictures. An independent reader checked the practice report instead, and a script checked every saved file against the expected one.
- We decided that this test replaces the December 23 grades before we had any time from it.
- The test was stopped and restarted five times before the first counted round: a lost connection, a start time read one second differently, a save shortcut that didn’t work while the search box was open, a check of the key counter that was too strict, and a load reading that held up our own checks. All five came from our setup, and we fixed them before any time counted.
- We set the 0.1-second allowance before the first counted round.
- A round counted only if other programs used at most 40% of the Mac’s computing power in every job, and if that share differed by at most 10 points between the apps in the same job. The highest was 1.5%.
- After three rounds, VS Code’s slowest time for changing 10,000 matches was 52% (0.6 seconds) above its fastest. Over 15%, our rule asks for two more rounds, so five rounds count.
- One round was void for all three apps, because macOS corrected its clock during a job. We repeated it without looking at any time.
- In round 4, a management program on the Mac asked macOS for its update settings. macOS didn’t look for or download updates during a counted round.
