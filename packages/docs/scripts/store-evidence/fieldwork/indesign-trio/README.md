# Opening, exporting and saving a 112-page book on a Mac

On December 28, 2026, we compared Adobe InDesign 2027 (22.0.1.10), DesignCraft 0.22.0 in Chrome and Scribus 1.6.1 on the same Mac. [All five rounds](runs.csv) give the three times in milliseconds for each app and round.

| App            | Open (ms) | Export PDF (ms) | Save a native copy (ms) |    Speed |
| -------------- | --------: | --------------: | ----------------------: | -------: |
| DesignCraft    |    4265.7 |          2741.8 |                  1557.7 | A (92.4) |
| Adobe InDesign |   11778.1 |         12864.8 |                  1127.2 | D (43.4) |
| Scribus        |    5648.8 |         18698.7 |                  2422.8 | D (39.0) |

## What differed

InDesign and DesignCraft imported the same IDML book. Scribus cut off text on import. We opened a native Scribus file corrected by hand, with the document fonts alongside it. The conversion and corrections are outside its time. Compared with the DesignCraft PDF, the Scribus PDF still lacked page and list numbers, some bold and red text and gray highlights. Line spacing and heading capitalization also differed.

We exported every page without bleed. InDesign used maximum image quality with no downsampling (11.3 MB). DesignCraft used Desktop Printing with image compression on and no choice of quality or resolution (21.2 MB). Scribus used PDF 1.4, maximum image quality and no resolution cap (69.3 MB). Export times cover these settings. They do not establish equal output quality.

## How we timed the jobs

The first round ran InDesign, Scribus, DesignCraft. We moved the first app to the end each round and used each job’s median. We excluded launch, menu navigation, naming, settings and pauses between actions. Opening ran from confirming the file to the last visible window change, including status indicators and scrollbars. For PDF export and saving a local editable copy, we summed the waits for dialogs and the interval from final confirmation to the later of the last write and the completed file appearing at its destination. We confirmed stable sizes. InDesign used local storage.

We recorded all 15 runs with screen timestamps and checked for dropped frames. An independent reader checked the screen changes without seeing the timer results. All screen endpoints agreed within 150 ms. Keeping the file completion times and using the independent screen readings gave DesignCraft 92.7, InDesign 43.4 and Scribus 39.0. Substituting each app’s fastest or slowest runs also left the letters unchanged.

Each PDF matched its own app’s practice render on all 112 pages. All 15 editable copies reopened. Only the recorded five rounds count. The [earlier InDesign test](../indesign-designcraft/README.md) includes find and replace. The [earlier Scribus test](../indesign-scribus-mac/README.md) covers two apps. Neither contributes to these grades.
