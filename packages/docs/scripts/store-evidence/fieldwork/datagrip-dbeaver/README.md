# DataGrip and DBeaver

We’re checking this test again. Its times don’t count toward any grade for now.

December 24, 2026 · We timed four jobs on the same PostgreSQL 16.4 database: running a join, loading 50,000 rows, exporting 2,000,000 rows to CSV and listing 5,000 tables. We didn’t time starting the apps, typing queries, editing data or other databases. DataGrip 2026.3.2 and DBeaver 26.3.1 ran on a MacBook Pro with M2 Pro, 16 GB, macOS 26.5.2. Five rounds, taking turns to go first. Each time runs from our click or key press until the result is on screen, and for the export until the file is complete. DataGrip loaded 500 rows at first in the join and DBeaver up to 50,000. For the 50,000-row job both were set to 50,000. Listing 5,000 tables includes connecting to the database, in both apps. Choosing export options and typing the file name aren’t in the times. That left out about 8 seconds per export in DataGrip and about 14 in DBeaver, including our own checks. The export ends when the file is complete, not when the app shows its message. The two files differ by about 3% in size, because DataGrip writes times with six decimal places and DBeaver with three. Both had the right 2,000,000 rows. DataGrip’s bundled AI plugin was turned off. After three rounds, DBeaver’s slowest export was 17% (1.0 seconds) above its fastest. Over 15% and over 0.25 seconds, our rule asks for two more rounds. All five count. We ordered the two extra rounds after seeing the first three rounds’ times. The rule itself was written before round 1. Between rounds 3 and 4, we ran another database test on the same Mac. Two earlier rounds stopped because of a fault in our own test kit. We dropped both for both apps without looking at their times. A cover in our check pictures hid a small part of DBeaver’s results. The picture readers still accepted all 40 pictures.

[Every counted round](runs.csv). For each job that takes at least one app a second or more, we divide an app’s median by the shortest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of these results.

Previously published scores (withdrawn):

| App      | Score    | Leaving out one round |
| -------- | -------- | --------------------- |
| DataGrip | 54.81, C | 54.60 to 55.22        |
| DBeaver  | 61.89, C | 61.80 to 61.92        |
