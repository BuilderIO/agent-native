# TablePlus and DbGate on MySQL

**DbGate exported two million rows in under eight seconds. TablePlus took about 23 seconds.** Running a join and browsing 50,000 rows took about as long in both apps. Our screen checks were too far apart to call a winner on those two jobs.

On December 27, 2026, we used DbGate Community 7.4.0 and TablePlus 27.6.0 (build 868) with the same local MySQL 8.4.9 shop database on one Mac running macOS 26.6.2. We used the middle time of three runs, or five for the TablePlus join. For the queries we waited for a stable result on screen, which can add a few seconds. For the grid we also jumped to the last row and clicked a cell. We timed each export from opening the export menu to the last write of the complete CSV file. TablePlus keeps its grade from the separate DBeaver test.

[All counted times in milliseconds](runs.csv)

The shop had 10,000 customers, 5,000 products, 400,000 orders and 2,000,000 order items. The join selected order items up to ID 1,500,000. Each job ran once per round. The join used one input. The grid used four (execute, focus the grid, jump to the end, click a cell). Exporting took three clicks in DbGate and five in TablePlus. We timed the entire sequence once, including the menus.

For queries, we waited for a change from the initial screen and four identical checks in a row. Checks were about 0.24 to 0.66 seconds apart. We used the time of detection. Two extra DbGate join attempts stopped on the editor instead of the result and were excluded. We repeated two TablePlus queries after an export dialog blocked them.

The original export clock stopped on a stable screen, which did not establish file completion. We replaced all six exports. Practice files established the expected sizes. Each round ran DbGate first. We logged the start immediately before the first click and used the last modification time of the complete file. Three stable size checks, hashes and row counts were verified outside the clock. Each file had column headings and 2,000,000 comma-separated records ending at ID 2,000,000. All three files from each app matched its practice file.
