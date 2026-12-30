# Reopening a diagram with 1,600 tables (not used)

We excluded every time and grade from this test. Both clocks stopped before the pages were ready to use. In dbdiagram.io, the sidebar listed all the tables while the diagram was still being drawn.

On December 27, 2026 we ran three rounds on an M4 Mac, alternating the first app. Times are milliseconds in round order. We originally used the middle time for each job.

| Job                          | dbdiagram.io     | drawDB           |
| ---------------------------- | ---------------- | ---------------- |
| Import 1,600 tables from SQL | 1499, 1504, 1533 | 4592, 4652, 4655 |
| Delete one table             | 3660, 3791, 3777 | 325, 317, 327    |
| Open a saved diagram         | 2811, 2830, 3176 | 1535, 1529, 1537 |

We used the same generated schema. Import and deletion ran with the network off. We waited for the sidebar count in dbdiagram.io and the displayed table elements in drawDB. Renaming took 153, 155 and 153 ms in dbdiagram.io and 460, 390 and 361 ms in drawDB. Neither median reached a second, so we excluded it.

For the opening test we started at navigation in a fresh browser and stopped when all tables were present. Signed-out dbdiagram.io loaded over the internet and we pasted the saved DBML into the editor. The local drawDB build restored its saved diagram automatically. We kept this test separate from the 2,000-table ChartDB comparison.
