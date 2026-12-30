# Running SQLite queries in DataGrip and DBeaver

December 21, 2026 · M4 Max · macOS 27.2. Signed DataGrip 2026.3.2 used SQLite JDBC 3.51.1.0 and DBeaver Community 26.3.0 used SQLite JDBC 3.55.0.0. Both applications opened read-only copies of the same synthetic database. We checked the files again after closing the apps.

## Repeat the two queries

Create the fixture once, close it, and give each client an identical copy.

```sql
CREATE TABLE orders(id INTEGER PRIMARY KEY, region TEXT, cents INTEGER, customer TEXT);
WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<100000)
INSERT INTO orders SELECT i,printf('R%02d',i%20), (i*7919)%100000, printf('Buyer %06d',i) FROM n;
```

In both clients set `PRAGMA temp_store=MEMORY` and check that `PRAGMA temp_store` returns 2. Run each prepared statement from a one-row result.

```sql
SELECT region, count(*) AS orders, sum(cents) AS total_cents
FROM orders GROUP BY region ORDER BY region;

SELECT id, region, cents FROM orders
WHERE cents >= 75000 ORDER BY cents DESC, id ASC LIMIT 20;
```

## What counted

We checked all 20 rows and three columns of each reference against an independent SQLite query. Each window was 1,400 × 1,000 points. The clock ran from Command-Return through the second consecutive capture matching the expected result. We checked the starting grid and verified the result again after a delay outside the clock. The times include JDBC, display and screen capture overhead. They do not measure the database engine alone.

A preliminary series stopped when a toolbar changed below the last DBeaver row. We excluded that entire series, including a pair with uneven CPU load. Both clients used a 568 × 544 point capture. We compared the first 800 device pixels vertically in DBeaver and all 1,088 in DataGrip to cover all 20 rows at their respective row heights.

After one warmup per query we alternated the starting app, aiming for six accepted pairs within twelve attempts. We excluded whole pairs for an incorrect result or reset, focus loss, memory pressure, paging, disk activity above 8 MB or a difference of at least 0.5 MB, total CPU above 600%, another process above 80%, a peak CPU difference above 100 percentage points or a sampler gap above 500 ms.

## Accepted times in milliseconds

| Query             | App      | Pair IDs         | Times                                                                  |  Median |
| ----------------- | -------- | ---------------- | ---------------------------------------------------------------------- | ------: |
| Regional totals   | DataGrip | 1–6              | 411.561375, 412.244875, 404.681541, 398.662917, 404.415875, 402.799375 | 404.549 |
| Regional totals   | DBeaver  | 1–6              | 148.288958, 153.158708, 143.031458, 142.133083, 128.649708, 146.861917 | 144.947 |
| Largest purchases | DataGrip | 1, 2, 4, 5, 6, 8 | 390.740542, 398.709125, 387.405291, 383.753750, 393.045416, 390.351667 | 390.546 |
| Largest purchases | DBeaver  | 1, 2, 4, 5, 6, 8 | 116.908, 112.557167, 107.549208, 113.668, 112.819416, 111.667042       | 112.688 |

We excluded largest-purchase pairs 3 and 7 for unequal CPU load. Pair 3 also exceeded the CPU limit. The [separate CSV test](README.md#separate-csv-export-study) started after query execution.
