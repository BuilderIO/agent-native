# What Hacker News commenters described

Last updated December 2026. These are **selected examples**, not estimates of how many customers like a product. The observations come from different months and years. Compare themes rather than scores. The data contains no star ratings.

| Product                            | Accounts | Discussions | Positive | Mixed | Negative | Dates of selected posts  |
| ---------------------------------- | -------: | ----------: | -------: | ----: | -------: | ------------------------ |
| [Photoshop](hn-photoshop.json)     |       48 |          29 |       19 |     9 |       20 | 2026-08-17 to 2026-12-09 |
| [Figma](hn-figma.json)             |       44 |          21 |       16 |     7 |       21 | 2026-05-21 to 2026-12-16 |
| [VSCode](hn-vscode.json)           |       47 |          35 |       29 |     1 |       17 | 2026-09-24 to 2026-12-15 |
| [Zed](hn-zed.json)                 |       44 |          27 |       26 |     5 |       13 | 2026-08-25 to 2026-12-16 |
| [Lapce](hn-lapce.json)             |       21 |          13 |        8 |     4 |        9 | 2022-03-17 to 2025-07-23 |
| [Miro](hn-miro.json)               |       45 |          40 |       22 |    12 |       11 | 2021-07-14 to 2026-10-28 |
| [Excalidraw](hn-excalidraw.json)   |       44 |          30 |       26 |     5 |       13 | 2023-12-03 to 2026-11-13 |
| [Mermaid](hn-mermaid.json)         |       42 |          30 |       20 |     9 |       13 | 2025-05-24 to 2026-12-11 |
| [code-server](hn-code-server.json) |       30 |          25 |       18 |     5 |        7 | 2023-02-06 to 2026-11-05 |

The code-server sample leans toward remote editing on tablets. Only five reports were from 2026. Browser and operating system limitations affect some experiences. These comments describe code-server, not Microsoft VS Code or the Agent-Native package.

CodeEdit returned 17 exact mentions across 14 accounts. None provided a clear firsthand assessment of the macOS editor.

## How we selected the comments

1. Request the first 1,000 Algolia Hacker News comment hits per product sorted by date before 2026-12-19 UTC. The exact query for each product is in hn-sample.json. Strip HTML, decode entities and retain the product name as a whole word, ignoring case. For Miro, disable prefix search to reduce matches for unrelated words. Some matches still refer to other things.
2. Screen for accounts of using, evaluating, switching or working with the software. Start with a recent slice, then use first-person language near the product and terms about use, change or friction to surface more examples. Exclude hiring posts, unrelated names, bare mentions, requests without experience and purely secondhand claims. Review selected text around the name. This was targeted reading by an AI agent, not exhaustive coding or human adjudication. Some short opinions convey a preference without describing a detailed task.
3. Label the described experience positive when it helped complete work or the writer preferred it, negative for friction, failure or switching away, and mixed when an upside comes with a drawback. A switch can reflect a changed workflow. The labels cover the experience described, including integrations, pricing and past versions. They do not measure current product quality. Paraphrase the outcome, give it a short topical tag for navigation, and link the original comment. Tags are descriptive and may overlap.
4. Keep only the newest _selected_ comment per account per product. Count each account once regardless of votes. The same person may discuss two apps. Threads can cluster around a launch, a bug or a competing product. See the sample dates, discussion counts and largest thread in hn-sample.json. Do not draw population conclusions or compare equal time windows from this sample.

## Recheck the evidence

Run `python3 verify.py` from this folder with Python 3 and network access. It fetches the public queries and checks every selected ID, exact name, date and account uniqueness before recomputing the totals. Deleted or reindexed posts may change what can be retrieved. The per-product JSON files preserve the manual selections so readers can review each judgment. The script cannot verify sentiment or whether a commenter is a customer. To review a label, open its source link and read the context. No raw comment archive or account names are included.

VSCode refers to accounts mentioning that spelling of Visual Studio Code. Do not transfer the results to Code OSS. Mermaid describes the diagramming language and its ecosystem, not just Live Editor. Lapce reports end in July 2025 and should not be presented as current feedback. Miro and Excalidraw have multi-year samples, unlike the more recent Photoshop and Figma samples. Do not use these numbers for PhotoCraft or FigCraft.
