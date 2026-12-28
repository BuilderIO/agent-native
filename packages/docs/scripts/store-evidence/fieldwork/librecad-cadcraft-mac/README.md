# LibreCAD and CADCraft on a Mac

Middle time of five rounds per job · Mac · December 27, 2026

On December 27, 2026, we timed LibreCAD 2.2.1.7 and the web edition of CADCraft 0.21.0 on one Mac with an M4 chip, 16 GB of memory and macOS 26.6.2. Both used a drawing with 300,000 objects. Each app did each job five times, we alternated which went first, and the middle time counts. Opening includes the extra click LibreCAD needs to fit the drawing on screen. For moving, we added up the waits after each step, from selecting everything to confirming the new place. The PDF is one A3 page showing the whole drawing. Zooming out took under a second in both, so it doesn’t count. Each app gets a tenth of a second per job without a deduction.

The order was LibreCAD first in rounds 1, 3 and 5 and CADCraft first in rounds 2 and 4. All ten exports were one vector A3 page with the whole drawing, and each saved drawing kept 300,000 objects on the same layers, moved as one piece.

Times in milliseconds, in round order.

| App      | Task                                |      1 |      2 |      3 |      4 |      5 |
| -------- | ----------------------------------- | -----: | -----: | -----: | -----: | -----: |
| LibreCAD | Open a drawing with 300,000 objects | 2135.2 | 2121.1 | 2161.6 | 2148.6 | 2135.4 |
| LibreCAD | Zoom out to all 300,000 objects     |  278.5 |  267.5 |  265.6 |  270.8 |  263.1 |
| LibreCAD | Move all 300,000 objects            |   1832 |   1834 |   1839 |   1881 |   1824 |
| LibreCAD | Export the drawing as an A3 PDF     | 1450.3 | 1443.2 | 1441.5 | 1437.5 | 1434.8 |
| CADCraft | Open a drawing with 300,000 objects | 1292.8 | 1302.0 | 1315.9 | 1289.5 | 1313.2 |
| CADCraft | Zoom out to all 300,000 objects     |  166.9 |  157.6 |  153.1 |  175.3 |  169.9 |
| CADCraft | Move all 300,000 objects            |   2522 |   2576 |   2477 |   2563 |   2493 |
| CADCraft | Export the drawing as an A3 PDF     |  545.0 |  560.7 |  548.7 |  567.3 |  552.5 |
