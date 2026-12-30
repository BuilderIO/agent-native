# GenOffice Sheets 0.15.893 and GridCraft 0.20.0 on Mac

December 27, 2026. We ran one app at a time, starting with GenOffice, then GridCraft, then GenOffice. Each cell shows milliseconds in round order.

| Job       | GenOffice Sheets | GridCraft        |
| --------- | ---------------- | ---------------- |
| Open XLSX | 1947, 1928, 1945 | 3961, 4044, 4050 |
| Open CSV  | 4662, 4670, 4667 | 557, 588, 595    |
| Paste     | 7361, 7467, 7460 | 131, 136, 132    |
| Save As   | 5011, 5012, 5015 | 2226, 2211, 2236 |

We checked A120004 and L120004 in the workbook and A120001 in the CSV. GenOffice opened the CSV at launch. GridCraft opened it by command after launching a blank window. We pasted tab-separated text at A120002 with the clipboard in GenOffice and a paste command in GridCraft. A140002 read 120000 in both. Saving included typing the filename in GenOffice, while GridCraft took a filename in its command. Both saved workbooks passed archive checks and spot checks.

An initial run failed because the fixture copy was read-only. The next attempt stopped during the first save. We kept the three completed measurements from that attempt and used the replacement save and remaining runs. Using the complete repeat instead gives the same medians.

## Not graded

The page shows these times without grades. The Excel comparison graded them until [#12562](https://github.com/BuilderIO/agent-native/pull/12562), which removed them and gives no stated reason. They used GridCraft’s Mac app, not the edition Get gives.
