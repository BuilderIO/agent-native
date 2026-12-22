# What people reported on Hacker News

Checked December 19, 2026, using comments posted through December 18 UTC. Each row links to the original comments. The counts describe what those accounts reported about their own use. They cannot tell us how satisfied all users are.

| Product                          | Mentions screened | Accounts with a verdict | Threads with a verdict | Positive | Mixed | Negative |
| -------------------------------- | ----------------: | ----------------------: | ---------------------: | -------: | ----: | -------: |
| [PhotoCraft](hn-photocraft.json) |               123 |                      26 |                     16 |       15 |     3 |        8 |
| [Photoshop](hn-photoshop.json)   |               200 |                      10 |                      3 |        4 |     2 |        4 |
| [FigCraft](hn-figcraft.json)     |                 3 |                       0 |                      0 |        — |     — |        — |
| [Figma](hn-figma.json)           |               200 |                      19 |                      9 |        6 |     1 |       12 |

## How to read this

The same number of mentions can cover very different periods and topics. Six of the ten Photoshop reports came from [one discussion](https://news.ycombinator.com/item?id=50792816), and some describe Photoshop 4, CS3 or CS6. Seven of the 19 Figma reports came from [one thread](https://news.ycombinator.com/item?id=50322603). FigCraft has too little discussion to draw a conclusion. Treat these as leads for what to try in your own files, and avoid ranking products by the percentages.

## How we counted

1. Search the [Hacker News index by date](hn-sample.json) with typo tolerance disabled. Strip HTML tags, decode entities and match the product name as a whole word regardless of case. Take the latest 200 matches per name or all available if fewer. Mentions can include unconnected products with the same name. This extends the earlier PhotoCraft sample. The two overlap.
2. An AI reviewer screened mentions in context, checking possible reports against the original comments and reusing the earlier PhotoCraft labels. Include personal or team experiences with an identifiable outcome, preference or rejection. Exclude quotes of other people, job listings, speculation, generic advice, project promotion, bare mentions of use and reports that do not indicate how the product worked for that person. Entries without a label or a superseding link were excluded.
3. Count one verdict per account per product. Keep the latest qualifying report and link older ones to it with `supersededBy`. A positive report describes a useful result or endorsement. A negative report describes an obstacle or rejection. Mixed reports describe both benefits and drawbacks. Leaving a tool for a preferred alternative can be a negative report about fit without implying any defect.
4. Labels are editorial judgments, without independent double coding. Accounts are self-selected, and one person could have several accounts. The linked data preserves comment dates and URLs alongside short paraphrases of qualifying reports. Run [gather.py](gather.py) with Python 3 to recheck the indexed sample, account counts and totals. The script does not generate or verify the editorial judgments. Search results can change after edits or deletions.
