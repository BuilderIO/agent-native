# drawDB and ChartDB: speed with one large database

We timed the open-source versions of both, running locally on a rented Mac. ChartDB’s website asks you to sign in partway through longer work. We used drawDB 1.9.0 and ChartDB 1.21.0, both built from their public source code, on Dec 26, 2026, in Chrome 159 without a visible window, on the same Mac mini (M4, 10 cores, 16 GB of memory, macOS 27.0.1), without an internet connection. Both got the same made-up database with 2,000 tables, 7,999 columns and 1,999 links. Each app did every job three times; the middle time counts. Each app gets a tenth of a second per job without a deduction. We timed drawDB’s own public version 1.9.0, not the slightly changed copy that Get installs.

dbdiagram.io wasn’t in this test.

- **Turn an SQL file with 2,000 tables into a diagram:** from the click on Import until the page is ready to use again.
- **Reload the page with the saved diagram:** from the reload until the page is ready to use again.
- **Arrange all 2,000 tables automatically:** from the first click until the page is ready to use again.

Ready to use again means: the finished diagram is there, the page reacts, and no freeze of more than one second starts within the next two seconds. If one starts, its end counts.

[All 18 counted times in milliseconds](runs.csv)

## Times that decide the grades, in seconds

| Job                                               | drawDB           | Median | ChartDB          | Median |
| ------------------------------------------------- | ---------------- | ------ | ---------------- | ------ |
| Turn an SQL file with 2,000 tables into a diagram | 31.5, 32.6, 32.2 | 32.2   | 10.2, 10.1, 10.1 | 10.1   |
| Reload the page with the saved diagram            | 24.7, 25.5, 25.7 | 25.5   | 34.3, 35.3, 34.4 | 34.4   |
| Arrange all 2,000 tables automatically            | 6.9, 6.9, 6.9    | 6.9    | 32.3, 30.1, 28.0 | 30.1   |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: drawDB C (68.3) and ChartDB C (55.7).

Both speed grades are close calls, and we changed a rule after the test. At first we stopped the clock when the diagram was there and the page reacted for the first time. Then we saw that drawDB’s page stops reacting again after an import, for about 22 seconds. We checked that this also happens without our recording. Now the clock stops only when no long freeze follows within two seconds, for both apps and all three jobs. An AI model that knew neither the apps nor the times recommended that rule. By the first rule drawDB would get an A and ChartDB a D. If we waited only one second for another freeze, drawDB would get an A and ChartDB a C.

## When the finished diagram appeared, in seconds

These medians don’t count toward the grades.

| Job                                               | drawDB | ChartDB |
| ------------------------------------------------- | ------ | ------- |
| Turn an SQL file with 2,000 tables into a diagram | 1.5    | 10.1    |
| Reload the page with the saved diagram            | 1.7    | 34.4    |
| Arrange all 2,000 tables automatically            | 1.3    | 29.7    |

## Details

- drawDB’s page stops reacting after the diagram is there: for about 6 and then 22 seconds after an import, about 24 after a reload, about 5 after arranging.
- ChartDB’s page also stops reacting for more than 20 seconds, on a reload and when arranging, before its diagram is finished.
- After a reload, ChartDB shows the table boxes after about 12 seconds, still without their columns.
- Arranging didn’t start from the same picture. drawDB started from the 2,000 tables in disorder, ChartDB from its own long strip after the SQL import, because it can’t load a saved layout. drawDB needs one click, ChartDB two.
- We measured the diagram area and whether the page reacts. Selection outlines, tooltips and status texts don’t count.
- Without internet, a few of drawDB’s icons and ChartDB’s web font were missing. Tables and links were complete.
- Separate AI readers compared the pictures without knowing apps or times.
