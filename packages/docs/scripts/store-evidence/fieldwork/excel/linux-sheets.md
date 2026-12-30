# GenOffice Sheets and LibreOffice Calc on Linux

Superseded on December 30, 2026 by the [Mac test](genoffice-calc-mac.md). No page uses these times now. They stay here on file.

On December 26, 2026, we compared GenOffice Sheets 0.15.893, the newest release we found, with Ubuntu’s older LibreOffice Calc 24.2.7 (4:24.2.7-0ubuntu0.24.04.7). The results apply to these versions on Linux. The main Excel test used different jobs and Mac apps. Its grades stay separate.

| Job                            | GenOffice Sheets median | LibreOffice Calc median |
| ------------------------------ | ----------------------: | ----------------------: |
| Open and jump to the last cell |                 1.623 s |                 1.573 s |
| Find all 120 matches           |                 1.424 s |                 0.597 s |
| Save an edited copy            |                 2.047 s |                 2.423 s |
| Score and grade                |                  78.8 B |                  96.1 A |

## Workbook and equipment

The Excel test on December 22 used formulas and a PivotTable. GenOffice did not recalculate the total and refused to sort or refresh the PivotTable. It reported that the workbook was too large to load in full. We did not record that version number.

For this comparison we used a workbook without formulas, sorting, filters or PivotTables. We made a single sheet named Stock with a header and 120,000 rows. The eight columns were SKU, Depot, Bin, Units, Price, Lot, Status and Receipt. Row number i after the header held SKU- followed by i padded to six digits, Depot followed by i modulo 12, i modulo 500, i, (i modulo 10000) divided by 100 with two decimal places, Lot followed by the integer part of i divided by 100, OK or NEEDSREVIEW, and END followed by i. Every thousandth record said NEEDSREVIEW, including the last one. The workbook’s SHA-256 was 7c44097f0113bfd0bd1fa385015054f5da4729a611d2d38f797569df63c98ab8.

We used one offline Ubuntu 24.04.5 LTS virtual machine with eight AMD EPYC 9B45 virtual CPUs and 30 GiB of available system memory. We maximized each app on the same 1440 × 900 virtual display at 100% scale. We used the maker’s Debian package for GenOffice and Ubuntu’s archive for Calc. Both ran with their normal sandbox and graphics settings. Each job started with a fresh private profile, a restored file and a new process. We requested no automatic update checks. Ubuntu’s Calc did not keep that setting, and we found no update checker in the installed package. Neither app had network access.

## What the clocks include

- Open began when we confirmed the file in the chooser of an already running app. We pressed Ctrl+End once the new sheet appeared and waited for H120001 to show END120000. In three preliminary checks Ctrl+Down from A1 stopped at row 111 in GenOffice, even after a minute on two fresh opens. A second press from H111 reached H192. Ctrl+End and the address box reached the last cell in both apps. We fixed Ctrl+End for both before restarting practice. We checked the first, middle and last receipt IDs and got 120 matches both after opening and after waiting another 310 seconds.
- Find All began when we started entering NEEDSREVIEW into an empty search field at A1. It included the Find All command and ended with the full list and count on screen. We checked that the last result was G120001. Two preliminary GenOffice clicks showed only a count. We waited for the Find All button to become available in GenOffice and for the query to appear in Calc. That wait counted.
- Save began when we confirmed a new XLSX destination after changing D2 from 1 to 777777. It ended at the later of the last file change and the settled, responsive grid. We excluded only the time between Calc fully drawing its format question and our answer to keep Excel format. We checked the ZIP, sheet name, dimensions, all 960,008 cell values, types and number formats with openpyxl and verified that the original had not changed.

A script sent the keys and clicks. We sampled the screen about every 25 ms against a monotonic clock. The gaps at the endpoints ranged from 23.48 to 29.38 ms. We took the first final picture of the work area that stayed unchanged for two seconds, ignoring the pointer, blinking caret and controls outside the work area. We also required two seconds of unchanged file size and modification time for Save. Those two seconds did not count. We verified responsiveness with a selection change. An independent reader who could not see the times chose the same final frames for all six first-round jobs.

## All counted times in milliseconds

GenOffice went first in rounds 1 and 3, Calc in round 2. Both did Open, Find All and Save in that order. All 18 runs counted.

| App and job                    |     Round 1 |     Round 2 |     Round 3 |
| ------------------------------ | ----------: | ----------: | ----------: |
| GenOffice Open                 | 1674.340157 | 1548.092176 | 1622.925778 |
| GenOffice Find All             |  1424.43118 | 1423.628888 | 1397.188726 |
| GenOffice Save                 | 2047.433622 | 2027.152618 | 2047.729855 |
| Calc Open                      | 1572.931412 | 1598.409911 | 1572.593679 |
| Calc Find All                  |  597.441001 |  597.411356 |  597.328337 |
| Calc Save                      | 2423.144114 | 2404.698486 | 2454.203805 |
| Calc Save before deduction     | 2889.589219 | 2872.365468 | 2924.164097 |
| Calc format question deduction |  466.445105 |  467.666982 |  469.960292 |

Each job took at least one second in at least one app by median, including with any one round left out. The largest difference between a fastest and slowest run for one app and job was 8.16% for GenOffice Open. This stayed below 15%, so no fourth or fifth round was needed.

For each job we divided the app’s median by the fastest median plus 100 ms, using 1 for any smaller ratio. The score is 100 divided by the geometric mean of those three ratios. An independent calculation confirmed both grades. Leaving out rounds 1, 2 and 3 in turn gave GenOffice 79.08, 79.07 and 78.82 and Calc 95.82, 95.85 and 96.02. Neither letter changed.
