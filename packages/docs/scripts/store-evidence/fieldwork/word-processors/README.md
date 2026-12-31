# Word processor speed test

## December 28, 2026

All five apps ran the same three jobs on one Mac with an M4 Max chip, 48 GB of memory and macOS 27.2: Microsoft Word 16.118 (16.118.26121439), LibreOffice Writer 26.8.4.1 (5c56e20b), ONLYOFFICE 10.0.0, GenOffice 0.15.893 and the WordCraft 0.21.0 web edition that Get installs (wordcraft.zip, 44,150,261 bytes). Five rounds each. These results set the grades on the site.

Every app opened the same file, four.docx: 836,392 words, 49 pictures, 1,330 pages as Word counts them (GenOffice and Writer also show 1,330, ONLYOFFICE 1,334, WordCraft 1,607) and 5,831,357 bytes. It repeats the illustrated book The Range of Light. Each job started with a fresh start of the app, at a load below 40%.

- **Opening:** from the Open click in the file window until page one was completely drawn.
- **Replacing:** “mountain” to “icefield” 2,584 times, matching case, from the click on Replace All until the later of the final page text and the app’s finished message. Spelling underlines and the cursor are ignored.
- **Saving a copy:** the wait for the save window, plus Writer’s question about the format, plus the wait from the Save click to the complete file. Typing and clicking aren’t in the time. Every saved file was checked for the full text, all 2,584 changes and all 49 pictures.

Runs that were interrupted by real input or other load were repeated and aren’t counted. [All 75 counted times in milliseconds](runs-1228.csv)

Median times:

| Job                                               | Microsoft Word | WordCraft    | LibreOffice Writer | ONLYOFFICE    | GenOffice Docs |
| ------------------------------------------------- | -------------- | ------------ | ------------------ | ------------- | -------------- |
| Open an 836,000-word document                     | 2.74 seconds   | 3.24 seconds | 1.46 seconds       | 6.78 seconds  | 3.60 seconds   |
| Replace 2,584 matches in an 836,000-word document | 1.37 seconds   | 1.42 seconds | 0.24 seconds       | 98.62 seconds | 22.69 seconds  |
| Save an 836,000-word document as .docx            | 5.23 seconds   | 1.22 seconds | 1.31 seconds       | 3.57 seconds  | 2.38 seconds   |

Speed grades, with the site’s usual rule: LibreOffice Writer A (100), WordCraft D (48.78), Microsoft Word D (32.99), GenOffice Docs D (15.38) and ONLYOFFICE D (6.66).

That Writer was soonest to open the document also holds under our 5% rule: with any one round left out, Word, the next app, still took at least 36.1% longer.

Word’s opening times fall into two groups: 1380 and 1409 ms in two rounds, and 2740 to 3256 ms in the other three. The difference is a wait before its window appears. We saw this in the frames of one slow run, and the frame times of the others match. We don’t know the cause.

## December 25, 2026 (earlier test, not used for grades)

December 25, 2026. We timed three jobs in long illustrated Word documents in Microsoft Word 16.118.1, WordCraft in Chrome 159.0.8154.113, LibreOffice Writer 26.8.4.1 and ONLYOFFICE 10.0.0. Each app ran three times on its own Mac mini with an M4 chip, 16 GB of memory and macOS 26.6.2.

All four apps used the same illustrated book, The Range of Light (209,128 words and 13 pictures). We repeated it to make unusually long documents, so the differences are big enough to time.

- **Opening:** a version built by repeating the book, with 836,392 words, 49 pictures and about 1,300 pages. We added up four waits: for the Open command, for choosing the file, for the first page to be complete, and for a typed Return to show on it.
- **Replacing:** a version built by repeating the book, with 1,672,744 words. We changed “mountain” to “icefield” 5,168 times, matching case and including words such as “mountains”. Both words were already filled in. We timed from the click on Replace All to the last change on screen, then checked the saved file for all 5,168 changes.
- **Saving:** a version built by repeating the book, with 418,216 words and 25 pictures, after 708 untimed replacements of “glacier”. We saved it under a new name as a .docx file. We timed from the last click or key that starts the save until the finished file was complete. Choosing the name and folder isn’t in the time. WordCraft’s web edition saves through Chrome’s save window. We checked the text, the replacements and the number of pictures, but not the formatting. LibreOffice’s three saves come from a repeated series after another login disturbed the first one.

[All 36 counted times in milliseconds](runs.csv)

Median times:

| Job                                                  | Microsoft Word | WordCraft    | LibreOffice Writer | ONLYOFFICE           |
| ---------------------------------------------------- | -------------- | ------------ | ------------------ | -------------------- |
| Open an 836,000-word document                        | 8.44 seconds   | 2.62 seconds | 1.83 seconds       | 6.20 seconds         |
| Replace 5,168 matches in a 1.7-million-word document | 4.32 seconds   | 1.54 seconds | 3.12 seconds       | 5 minutes 37 seconds |
| Save a 418,000-word document as .docx                | 1.09 seconds   | 0.47 seconds | 0.26 seconds       | 1.65 seconds         |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results.

Scores: WordCraft B (82.63), LibreOffice Writer B (80.67), Microsoft Word D (30.48) and ONLYOFFICE D (6.89).

The test says nothing about how well formatting survives. In LibreOffice the new word was on the page after about half a second. Our timer waited longer because LibreOffice then drew its red spell-check line under it, and we count until the last visible change. Counted to the new word alone, LibreOffice would get an A and WordCraft a C, so both B grades are close calls.

Our timing tool didn’t support GenOffice Docs for the three jobs in this test. It has a [separate older test on a 2,400-page document](../genoffice-writer/README.md).
