# Workflow tests and community feedback

Updated December 2026 · [How we grade comparisons](../README.md#reading-the-alternatives-scorecards) · [Feature tables and source links](../../../app/lib/store-fieldwork.server.ts)

A feature table answers whether a tool supports a task. The tests below show what happened with one particular input. Community reports add context about what went well or broke for other people, sometimes on older versions.

## Workflow tests

Choose a test to see its setup, measurements and checks on the result.

| Task                                            | What we checked                                                  |
| ----------------------------------------------- | ---------------------------------------------------------------- |
| [Office documents](office/README.md)            | Edit a survey, calculate totals or export slides.                |
| [Whiteboards and diagrams](db/README.md)        | Reopen a sketch and inspect a diagram or database relationship.  |
| [Development tools](dev/README.md)              | Run local commands and read files with a scripted provider.      |
| [Notes and tasks](notes/README.md)              | Render Markdown, open a timeline or add tasks.                   |
| [Mail, calendars and captions](comms/README.md) | Inspect a sample message, search events or export subtitles.     |
| [Artwork and photos](visual/README.md)          | Check exported graphics, documents and compressed images.        |
| [CAD and materials](cad/README.md)              | Inspect the outputs of modeling and material workflows.          |
| [Browsers and file sync](files/README.md)       | Restore a draft, verify a download or sync local folders.        |
| [Zen sidebar](zen/README.md)                    | Check whether a pinned tab returns after restarting the browser. |
| [Film and audio](media/README.md)               | Inspect exported audio, video and score files.                   |
| [Finder and RustyFiles](finder/README.md)       | Verify file copies and search results.                           |
| [SQLite reports](sql/README.md)                 | Check regional totals against a reference query.                 |

**What the clock measures.** Each test defines its start, finish and success check. The median is the middle reading after sorting, or the mean of the two middle readings for an even number of trials. Some timings include automated typing, deliberate pauses, startup or waiting for the interface. Tests of individual components cover only that part of the app. A scripted AI provider checks the tool’s behavior without measuring model speed or reasoning.

**When to compare.** The scorecard uses a shared task only if every product has at least three measurements. Look at the versions, hardware and inputs before interpreting a gap. Shared Macs were running other work during some tests. The [whiteboard test](db/README.md) included pauses for typing and the small difference was inconclusive. The [browser tests](files/README.md) used different generations of Chrome and Brave. A single product’s result can show that a workflow finished even when there’s no comparable time for another product. We withheld unstable [MailCraft timings](comms/README.md) even though the message opened each time.

## Community feedback

In December 2026 we collected firsthand experiences by searching product names, aliases and tasks in public discussions, reviews and issue trackers. AI-assisted reviewers looked for a concrete outcome, summarized it in their own words and labeled the experience. Each product page in this folder links to the original reports and lists their dates. We use a separate [collection for the design, whiteboard and code editor comparisons](../community/december/README.md).

**What counts.** A positive report describes a benefit, a negative one describes a drawback and a mixed one describes both. A report can cover just one task. We aimed to keep one account per product within each source. A person may use several aliases or post on multiple sites. A single post can discuss several products. We reuse the same product sample across guides, so adding counts from different guides would double-count reports.

**What we left out.** We screened out promotion, secondhand claims and ambiguous product matches. Two reviews removed twelve entries in total, including a vendor pitch attributed to both spreadsheet tools and comments about other products or workplace habits. For Zed, Mermaid, Excalidraw, Compositor and PhotoCraft, the guides and overall report use the [dedicated December samples](../community/december/README.md). The smaller fieldwork samples for those products are archived here and excluded from the totals. We kept two issue reports with the apps they concerned, [PdfCraft](https://github.com/storytold/pdfcraft/issues/10387) and [DeckCraft](https://github.com/storytold/deckcraft/issues/2926), and removed the secondary ratings for Acrobat Reader and PowerPoint. Two more reports concerned a [browser display problem](https://github.com/storytold/photocraft/issues/26415) and a [launcher icon](https://github.com/storytold/artcraft/issues/2894). We could not confidently attribute [one comment](https://news.ycombinator.com/item?id=40638698) to Apple Notes. A [recent post](https://news.ycombinator.com/item?id=47894557) described Ableton Live memory usage from 2011. We also changed one Sibelius report from mixed to negative because it described lost work and difficulty placing notes without identifying a benefit.

**How to read the numbers.** We published a product breakdown only when we had at least five reports and an editorial summary. The [sentiment calculation](../README.md#reading-the-alternatives-scorecards) requires at least 20 reports, with at least half from outside GitHub issues. A missing score means insufficient evidence. It does not count as zero.

**Who’s missing.** The sample reflects what we could find and read. Hacker News favors technical users and GitHub issues concentrate on problems that may already be fixed. Some Reddit threads were inaccessible. Reports span 2007 to 2026. An older version or a mobile app can behave differently from the current desktop release. For example, all the [CapCut](capcut.md) reports came from mobile reviews. Apple review links include review IDs but may open the ratings list instead of a specific review. Use the recurring themes to decide what to check in your own workflow.
