# MarkText, Typora and Zettlr on a Mac

December 27, 2026. MarkText 0.24.0, Typora 1.14.18 and Zettlr 4.11.1 on one Mac mini (Apple M4, 16 GB, macOS 26.6.2), with the same 1,828,228-byte Markdown book (two public-domain novels by Herman Melville in one file, Moby-Dick and Typee, with three added lines; the copy for cutting also had a final line, "End").

MarkText and Typora were timed first. Zettlr ran later the same evening; a repeat run of Typora then came within 3% of its earlier times for cutting (1,680 ms), PDF (4,976 ms) and opening (578 ms).

Cut and save: Command-X, a fixed 0.23 s pause (about 0.31 to 0.33 s between the keys as measured), then Command-S. The counted time is the midpoint between the time from Command-X until the saved file held only "End" and that time less the key gap. Zettlr's file was complete between 40 and 370 ms after Command-X. At either end the three letters are the same.

Opening runs from `open -a APP book.md` to the first recorded frame where the title and first paragraph stay. The end of the book was checked about 4.9 s later.

The first MarkText and Typora round stopped when MarkText's HTML export failed, before Typora ran and before any PDF. Its MarkText cut (2,633 ms) was valid but has no Typora pair, so the counted rounds are 2 to 5, alternating which app went first. With it, MarkText's cut median would be 2,618.5 ms instead of 2,612; the grade is the same.

PDF uses each app's own export (Zettlr: Simple PDF, which shows no save window). Time spent in a save window is left out. All PDFs are A4: MarkText 592 pages, Typora 362, Zettlr 453. Opening can read up to 100 ms quicker than it was because of the interval between captured frames.

## Times in milliseconds

| App      | Job          | Rounds | Times                        |
| -------- | ------------ | ------ | ---------------------------- |
| MarkText | Cut and save | 2–5    | 2605.5, 2627, 2618.5, 2606   |
| MarkText | PDF          | 2–5    | 1468, 1511, 1564, 1466       |
| MarkText | Open         | 1–3    | 3188, 3161, 3177             |
| Typora   | Cut and save | 2–5    | 1731, 1714.5, 1727.5, 1712.5 |
| Typora   | PDF          | 2–5    | 4926, 5002, 4984, 4941       |
| Typora   | Open         | 1–3    | 574, 576, 573                |
| Zettlr   | Cut and save | 1–3    | 207, 206, 211                |
| Zettlr   | PDF          | 1–3    | 3826, 3800, 3786             |
| Zettlr   | Open         | 1–3    | 664, 654, 675                |
