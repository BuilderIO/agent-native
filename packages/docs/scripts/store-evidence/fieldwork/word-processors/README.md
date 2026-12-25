# Word processor speed test

December 25, 2026. We timed three jobs in long illustrated Word documents in Microsoft Word 16.118.1, WordCraft in Chrome 159.0.8154.113, LibreOffice Writer 26.8.4.1 and ONLYOFFICE 10.0.0. Each app ran three times on its own Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2.

- **Opening:** four copies of The Range of Light in one document. We added the waits for the Open command, file selection, opening the file and seeing Return take effect on the first page.
- **Replacing:** eight copies in one document. We timed the click on Replace All through the last visible change: 5,168 times “mountain” became “icefield”.
- **Saving:** we timed the final confirmation until the new Word file was complete. LibreOffice’s three saves come from a repeated series after another login disturbed the first one.

[All 36 counted times in milliseconds](runs.csv)

Median times:

| Job                                   | Microsoft Word | WordCraft    | LibreOffice Writer | ONLYOFFICE           |
| ------------------------------------- | -------------- | ------------ | ------------------ | -------------------- |
| Open a long illustrated book and type | 8.44 seconds   | 2.62 seconds | 1.83 seconds       | 6.20 seconds         |
| Replace a word throughout the book    | 4.32 seconds   | 1.54 seconds | 3.12 seconds       | 5 minutes 37 seconds |
| Save as a Word document               | 1.09 seconds   | 0.47 seconds | 0.26 seconds       | 1.65 seconds         |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: WordCraft B (82.63), LibreOffice Writer B (80.67), Microsoft Word D (30.48) and ONLYOFFICE D (6.89).

The test says nothing about how well formatting survives. In LibreOffice the new word was on the page after about half a second. Our timer waited longer because LibreOffice then drew its red spell-check line under it, and we count until the last visible change. Counted to the new word alone, LibreOffice would get an A and WordCraft a C, so both B grades are close calls.

We left GenOffice Docs out because we couldn’t reliably time any of the three jobs in practice.
