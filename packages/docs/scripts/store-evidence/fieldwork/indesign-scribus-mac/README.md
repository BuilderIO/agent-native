# Scribus and DesignCraft on a Mac

Middle time of three rounds per job · Mac · December 27, 2026

On December 27, 2026, we timed Scribus 1.6.1 and DesignCraft 0.22.0 in Google Chrome 159 on one Mac with an M4 chip, 16 GB of memory and macOS 26.7.4. Both held the same 112-page book. DesignCraft opened the IDML file. Scribus opened its own copy, converted beforehand, so it did no import. Exporting ran from the File menu until the PDF was written, and saving from Save As until the new file was written. Typing file names wasn’t timed. Each app did each job three times, and we alternated which went first. Each app used its own export settings, and DesignCraft’s PDF was about a third of the size. Its export came after that round’s find-and-replace, so one word in the text differed. Scribus can’t replace the book’s 52 separate labels in one pass, so we didn’t time replacing. DesignCraft also ran this book against InDesign, so we used it to put Scribus on InDesign’s scale.

The rented Mac was a Mac16,10. Its macOS version was read at 22:13 and not logged separately for the open and export rounds. Order: DesignCraft first in rounds 1 and 3, Scribus first in round 2. Apps stayed running and the document was closed between jobs. Screen capture at 60 frames a second; each step ran from the input to the last change in the window, and file steps ended when the file was written. A job's time is the sum of its steps.

The book is book-112.idml (SHA-256 starts a04381f9); Scribus opened book-112-scribus.sla, converted with bleed off. All six PDFs had 112 pages of 325.984 × 521.575 pt with four Source Sans 3 fonts. DesignCraft: 21,233,132 bytes, PDF 1.7, compressed images, no bleed. Scribus: 69,484,350 bytes, PDF 1.4, maximum image quality. All six saved copies reopened with 112 pages. There is no separate page-count log for the open rounds.

This replaces the [Linux comparison](../indesign-scribus/README.md) on the site. The raw results are in the test's working folder, scribus-designcraft-m14-1227.

Times in milliseconds, in round order.

| App         | Task                            | Round 1 | Round 2 | Round 3 |
| ----------- | ------------------------------- | ------: | ------: | ------: |
| DesignCraft | Open a 112-page book            |  4263.9 |  4309.3 |  4240.7 |
| DesignCraft | Export all 112 pages as one PDF |  2563.0 |  2566.9 |  2544.6 |
| DesignCraft | Save a native copy              |  1265.1 |  1262.9 |  1258.5 |
| Scribus     | Open a 112-page book            |  6522.4 |  6507.4 |  6527.6 |
| Scribus     | Export all 112 pages as one PDF | 19174.0 | 19092.0 | 19167.9 |
| Scribus     | Save a native copy              |  2798.4 |  2813.6 |  2838.1 |
