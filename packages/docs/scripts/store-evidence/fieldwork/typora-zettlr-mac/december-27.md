# Typora and Zettlr with the same Markdown book on December 27, 2026

In a separate three-round test, Zettlr cut and saved the book faster. Typora finished the HTML export sooner. When we pasted at the very end, Typora dropped a line break and the “# ” that marked a heading. We replaced that job in both apps with pasting over a selection. The main grades still use the six-round test.

We used Typora 1.14.18 and Zettlr 4.11.1 on a Mac with the same 1,828,228-byte book. Zettlr’s copy also had a marker line. Typora went first in rounds one and three. We kept the cut results and replaced the short opening task with HTML export. Both apps had the same pause before Save, 250 ms after cutting and 300 ms after pasting. For HTML we timed from the final confirmation and checked the end of the file. Each measurement included a fixed one-second wait to make sure the app had finished. We subtracted it from both apps. File checks were about 12 ms apart.

Raw measurements in milliseconds before subtracting the one-second check.

| App    | Task                            | Round 1 | Round 2 | Round 3 |
| ------ | ------------------------------- | ------: | ------: | ------: |
| Typora | Cut the whole book and save     |  3051.4 |  3037.1 |  2614.5 |
| Typora | Paste over a selection and save |  1921.6 |  1937.7 |  1919.2 |
| Typora | Export the book as HTML         |  1808.9 |  1817.8 |  1808.8 |
| Zettlr | Cut the whole book and save     |  1695.1 |  1719.1 |  1728.9 |
| Zettlr | Paste over a selection and save |  2188.9 |  2161.7 |  2163.6 |
| Zettlr | Export the book as HTML         |    4261 |    4317 |  4234.6 |
