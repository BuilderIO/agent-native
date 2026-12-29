# TablePlus, DBeaver and DbGate on PostgreSQL

December 28, 2026

We used TablePlus 27.6.2 in its free version, DBeaver 26.3.1 and DbGate Community 7.4.0 on one Mac mini with an M1, 16 GB of memory and macOS 26.6.2, with the same local PostgreSQL 16.16 database. It held made-up shop data with 10,000 customers, 5,000 products, 400,000 orders and 2,000,000 order items, and a second database with 5,000 empty tables. We timed four jobs: listing the 5,000 tables, running a join that returns 2,880 rows, loading 50,000 rows and exporting 2,000,000 rows to CSV. Each time runs from our click or key press until the result is on screen, and for the export until the file is complete. The apps took turns going first, and we used the middle time of three rounds. DBeaver needed three steps to show the list of tables, and we added up its waits. We repeated the first export and load rounds in all three apps, so those first rounds aren’t counted. TablePlus showed its free trial notice and we met none of its limits. We ran DBeaver in UTC, because at Pacific time its export changed 233 timestamps that fall in the hour skipped for daylight saving. TablePlus and DbGate kept them. All three apps’ exported files had the right rows.

Milliseconds in round order.

| App       | Task              | Times               |
| --------- | ----------------- | ------------------- |
| TablePlus | List 5,000 tables | 798, 765, 783       |
| TablePlus | Run a join        | 690, 689, 690       |
| TablePlus | Load 50,000 rows  | 256, 246, 242       |
| TablePlus | Export to CSV     | 20546, 20603, 20608 |
| DBeaver   | List 5,000 tables | 1296, 1291, 1293    |
| DBeaver   | Run a join        | 3265, 3234, 3285    |
| DBeaver   | Load 50,000 rows  | 11726, 11493, 11591 |
| DBeaver   | Export to CSV     | 4847, 4720, 4795    |
| DbGate    | List 5,000 tables | 633, 627, 617       |
| DbGate    | Run a join        | 1003, 1026, 986     |
| DbGate    | Load 50,000 rows  | 653, 654, 658       |
| DbGate    | Export to CSV     | 6873, 6875, 6866    |
