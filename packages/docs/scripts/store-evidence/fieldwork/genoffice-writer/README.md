# GenOffice Docs and LibreOffice Writer on a 2,400-page document

December 26 and 27, 2026. LibreOffice Writer earned an A (100) and GenOffice Docs a D (8.9) on these three jobs. The [illustrated Word test](../word-processors/README.md) uses different jobs and files. Its four grades stand on their own.

| Median of three runs        | GenOffice Docs | LibreOffice Writer |
| --------------------------- | -------------: | -----------------: |
| Open and edit the last line |       34.921 s |            2.736 s |
| Edit the last line and save |        2.327 s |            0.520 s |
| Replace 2,743 matches       |        7.851 s |            0.157 s |

[All 18 measurements in milliseconds](runs.csv)

## Setup

We tested the native Mac versions of GenOffice 0.15.259 and LibreOffice 26.8.4.1 on one Apple M4 with 16 GB of memory and macOS 26.6.2. GenOffice offered 0.15.893. We kept 0.15.259. Both editors ran signed out with separate profiles, automatic update checks off and the network available. GenOffice and its helper made automatic HTTPS connections at startup and between jobs. We couldn’t identify the destinations. We waited for 30 seconds without a new outside connection before each job and recorded none starting during a timed step.

Both editors received fresh copies of the same made-up DOCX with 837,604 words in 2,400 sections. We restarted each app for each turn and alternated the order, starting with GenOffice in rounds one and three. We checked the entire saved text against the expected edit and verified the originals after each job. These checks don’t establish that all formatting survived.

## What we timed

- **Open.** With a different three-page file already open, we timed the Open command, choosing the file, waiting for all 2,400 pages, jumping to the last line and deleting its final digit. We counted the apps’ waits and excluded our own pauses. The clock used the first lasting picture of each result. We saved the edit after timing to check it. GenOffice showed text before the whole document was ready. In practice its counter first showed 1,060 pages. A reader working near the start may have a shorter wait.
- **Save.** In a fully loaded copy we deleted the last digit, waited for that change to appear and clicked Save in the toolbar. Writer asked whether to keep Word format. We included the wait for the question and the wait after choosing Word format. We excluded our delay in answering. We used the later of the last file change and the lasting on-screen response. We watched for changes in file identity, size and modification time, then required six seconds without a change. Those six seconds didn’t count.
- **Replace All.** We returned to the start, typed “sluice” and “floodgate” in the two fields and checked both words on screen before timing. We timed the click through completion and the editor’s response. We checked that all 2,743 matches changed and nothing else did.

## Why we changed two jobs

In both exports of a three-page, 1,051-word test document, GenOffice’s PDF cut through a line of type. The upper part appeared at the bottom of page 2 and the rest at the top of page 3. Extracting the text gave 21 extra words, even though the pictures showed pieces of one line. Writer exported the same file correctly. We chose Replace All in place of PDF export before timing.

After round one, our timer kept rejecting different layouts of the Save As window. Before anyone read the times, we excluded every Save As attempt and switched both apps to saving in place. We kept the first two rounds of Open and Replace All, ran the new Save pairs in their original order from fresh starts and used plain Save throughout round three.

The file watcher aimed to check every 1.5 milliseconds. A practice run failed because the longest gap was 31.29 milliseconds. Before counting any plain Save, we raised the limit from 10 to 50 milliseconds for both apps, half the allowance for one job. We logged every gap and the sample before each change. We checked nine known writes, including replacements of the file. The largest error was 1.5 milliseconds. Both editors passed fresh practice. The longest gaps in the counted checks were 19.01 milliseconds for GenOffice and 6.18 for Writer. Taking the preceding sample or adding and subtracting the largest gaps in either app left both grades unchanged.

## Checks on the result

A second AI reader knew the setup and checked 334 pictures and six file traces in shuffled sequences without seeing times or grades. The reader locked the choices before we opened the timings. An independent calculation reproduced both scores.

We used the middle time for each job. We divided each median by the fastest median plus 0.1 seconds, with a minimum ratio of one, then divided 100 by the geometric mean of the three ratios. GenOffice’s Open ranged from 32.26 to 46.86 seconds (42% of its median). Writer’s Replace All ranged from 0.134 to 0.181 seconds (29%). We would have added two rounds for a spread over 15% if omitting a round could change a letter. No omission did.

The loading waits in round order were 33.436, 45.383 and 30.870 seconds for GenOffice and 1.264, 1.219 and 1.277 seconds for Writer. Subtracting each wait from its own run gives median remaining times of 1.473 and 1.493 seconds. GenOffice would still earn a D (20.6) because of Save and Replace All. The published scores include loading. A separate unscored first Open after switching apps took 33.735 seconds in GenOffice and 2.764 in Writer.
