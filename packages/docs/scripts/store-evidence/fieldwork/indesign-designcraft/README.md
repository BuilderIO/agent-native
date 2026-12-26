# InDesign and DesignCraft speed test

We’re checking this test again. Its times don’t count toward any grade for now.

December 25, 2026. We timed each app on its own Mac mini of the same model (M4, 10 cores, 16 GB of memory, macOS 26.6.2). The two Macs were within 5% of each other in our standard speed check. We used Adobe InDesign 2027 (22.0.1.10) and DesignCraft 0.22.0 in Google Chrome 159 with an empty profile.

The book is a 69.8 MB IDML file with its pictures inside, made from a 28-page booklet repeated four times. These results cover only this one book. We haven’t timed InDesign’s own INDD format.

- **Opening:** from the first click on File > Open until the first page has finished appearing.
- **Replacing:** from the first click on Edit > Find/Change until the app has reported 52 replacements, its window is closed and the page has stopped changing.
- **Exporting:** from the first click on File > Export until the PDF of the book with the replaced word is completely written.

Starting the apps wasn’t timed. Each app did every job three times and the middle time counts. We’re rechecking how the pictures were assessed. [All 18 counted times in milliseconds](runs.csv)

| Job                             | InDesign      | DesignCraft  |
| ------------------------------- | ------------- | ------------ |
| Open a 112-page book            | 11.39 seconds | 4.21 seconds |
| Replace a word in 52 places     | 1.18 seconds  | 0.62 seconds |
| Export all 112 pages as one PDF | 14.60 seconds | 2.49 seconds |

For each job, we divide an app’s median by the fastest median plus a tenth of a second. If the result is below 1, we use 1. The score is 100 divided by the geometric mean of the three results. A job only counts if at least one app needed a second or more.

Previously published scores (withdrawn): DesignCraft A (100) and InDesign D (34.6). The letters compare these two apps only. We haven’t timed Scribus.

## Details

- InDesign needs two extra clicks, and they count: OK after replacing (about 0.24 seconds) and Continue to Export in its Check Document window (about 0.9 seconds). Without them InDesign gets 38.1, still a D.
- Counted per click instead of per job, with 0.3, 0.5 and 0.4 seconds free, InDesign gets 42.1, still a D.
- The apps ran on two Macs. With either app 5% faster or slower, InDesign gets 32.9 to 36.4, still a D, and DesignCraft stays an A.
- Without any one round, InDesign gets 34.4 to 34.5. Without any one job, it gets 25.9 to 48.2. Both are always a D.
- Our clock ignores a picture change of up to 6 of 255 color levels. We set that before InDesign’s first round, when DesignCraft’s rounds were done but nobody had seen a time. With the older limit of 1 level InDesign gets 34.1, the same letters. With the readers’ slightly earlier end points it gets 34.3 to 34.7.
- We watched the Open and Save windows of macOS without their button row, in both apps, because the blue of the button can change by itself.
- We checked every PDF: 112 pages, all 52 replaced labels, texts, fonts and pictures. Pictures were compressed but not made smaller, and the PDF wasn’t tagged.
- Both apps had opened a 28-page file once before the clock started.
- Other programs’ load was 1.2 to 3.1% in the middle rounds, inside our limit. Our own checks took at most 0.7% of a job.
- We set aside two attempts per app, all through our own setup or clicks. InDesign: our setup failed twice before the first step of a round. DesignCraft: our operator stopped one, and in one our script’s click missed the “Case sensitive” box, so DesignCraft also replaced 12 lowercase words, as that setting tells it to. That attempt’s times weren’t opened or counted.
