# TablePlus and DBeaver

We’re checking this test again. Its times don’t count toward any grade for now.

December 24, 2026 · We timed four jobs on the same MySQL 8.4.9 database: running a join, loading 50,000 rows, exporting 2,000,000 rows to CSV and listing 5,000 tables. We didn’t time starting the apps, typing queries, editing data or other databases. TablePlus 27.6.0, in its free version, and DBeaver 26.3.1 ran on a MacBook Pro with M2 Pro, 16 GB, macOS 26.5.2. Three rounds, taking turns to go first. Each time runs from our click or key press until the result is on screen, and for the export until the file is complete. TablePlus ran in its free version, which allows two tabs. We turned off its automatic updates before the test. TablePlus had no row limit and DBeaver was set to load up to 50,000 rows. Both apps were already connected to the database before the job that lists 5,000 tables. Choosing export options and typing the file name aren’t in the times. That left out about 9 seconds per export in TablePlus and about 14 in DBeaver, including our own checks. The export ends when the file is complete, not when the app shows its message. The two files differ by about 2% in size, because DBeaver puts quotes around dates and column names. Both had the right 2,000,000 rows. In rounds 2 and 3, a cover in our check pictures hid a small part of DBeaver’s results, and the first picture reader couldn’t decide on two pictures. A second reader accepted them, as our rules allow. In practice, the pictures around the end of one TablePlus job were too far apart. We repeated the practice for that job, not the counted rounds.

[Every counted round](runs.csv). For each job that takes at least one app a second or more, we divide an app’s median by the shortest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of these results. DBeaver’s grade on the site came from its PostgreSQL test, so it has no score here.

Previously published scores (withdrawn):

| App       | Score    | Leaving out one round |
| --------- | -------- | --------------------- |
| TablePlus | 70.75, C | 70.36 to 71.16        |
