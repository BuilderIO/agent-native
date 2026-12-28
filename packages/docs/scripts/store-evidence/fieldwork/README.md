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
| [Artwork and photos](visual/README.md)          | Check a JPEG rating, an editable text layer and a painted mask.  |
| [CAD and materials](cad/README.md)              | Inspect the outputs of modeling and material workflows.          |
| [Browsers and file sync](files/README.md)       | Restore a draft, verify a download or sync local folders.        |
| [Zen sidebar](zen/README.md)                    | Check whether a pinned tab returns after restarting the browser. |
| [Film and audio](media/README.md)               | Inspect exported audio, video and score files.                   |
| [Finder and RustyFiles](finder/README.md)       | Verify file copies and search results.                           |
| [SQLite reports](sql/README.md)                 | Check regional totals against a reference query.                 |

**What the clock measures.** Each test defines its start, finish and success check. The median is the middle reading after sorting, or the mean of the two middle readings for an even number of trials. Some timings include automated typing, deliberate pauses, startup or waiting for the interface. Tests of individual components cover only that part of the app. A scripted AI provider checks the tool’s behavior without measuring model speed or reasoning.

**When to compare.** The [method page](https://www.agent-native.com/oss-benchmarks/methodology/?utm_source=github&utm_medium=referral&utm_content=store-evidence-readme) says which timings can earn a speed grade. Older Office browser runs document which edits worked. They contribute no desktop performance scores. Look at the versions, hardware and inputs before interpreting a gap. Shared Macs were running other work during some tests. The [whiteboard test](db/README.md) included pauses for typing and the small difference was inconclusive. The [browser tests](files/README.md) used different generations of Chrome and Brave. A single product’s result can show that a workflow finished even when there’s no comparable time for another product. The [MailCraft web demo](comms/README.md) opened the sample message each time. We could not verify the same workflow in Outlook for Mac.

## Community feedback

**Current grades.** The [counts by app and source](../community/december/feedback-counts.json) supersede the earlier samples below. A grade needs 10 firsthand reports. Small samples are less certain. Positive reports earn one point, mixed reports half and negative reports zero. We also leave each source out in turn. If that moves the letter by more than one step, we name the source. Bug trackers and support forums don’t count toward the grade.

**What the report covers.** We count reports about a specific app. A general review of an office suite doesn’t count for any individual app in it. We use the maker’s own listing for Linux app store reviews.

**Who wrote it.** We leave out reports from people who say they make or sell the app or a rival that was already available when they wrote. We exclude automated accounts when the profile makes a clear, serious statement that the account is automated, the site shows a bot badge, or the account is plainly a feed. A joke, a username or the writing style alone isn’t enough. For a post copied by someone else, we check the original and count it once under its own link only if the writer describes their own experience with that app. The same rules apply to praise and criticism.

### Earlier fieldwork

In December 2026 we collected firsthand experiences by searching product names, aliases and tasks in public discussions, reviews and issue trackers. AI-assisted reviewers looked for a concrete outcome, summarized it in their own words and labeled the experience. Each product page in this folder links to the original reports and lists their dates. We use a separate [collection for the design, whiteboard and code editor comparisons](../community/december/README.md).

**What counts.** A positive report describes a benefit, a negative one describes a drawback and a mixed one describes both. A report can cover just one task. We aimed to keep one account per product within each source. A person may use several aliases or post on multiple sites. A single post can discuss several products. We reuse the same product sample across guides, so adding counts from different guides would double-count reports.

**What we left out.** We screened out promotion, secondhand claims and ambiguous product matches. Two reviews removed twelve entries in total, including a vendor pitch attributed to both spreadsheet tools and comments about other products or workplace habits. For Zed, Mermaid, Excalidraw, Compositor and PhotoCraft, the guides and overall report use the [dedicated December samples](../community/december/README.md). The smaller fieldwork samples for those products are archived here and excluded from the totals. We kept two issue reports with the apps they concerned, [PdfCraft](https://github.com/storytold/pdfcraft/issues/10387) and [DeckCraft](https://github.com/storytold/deckcraft/issues/2926), and removed the secondary ratings for Acrobat Reader and PowerPoint. Two more reports concerned a [browser display problem](https://github.com/storytold/photocraft/issues/26415) and a [launcher icon](https://github.com/storytold/artcraft/issues/2894). We could not confidently attribute [one comment](https://news.ycombinator.com/item?id=40638698) to Apple Notes. A [recent post](https://news.ycombinator.com/item?id=47894557) described Ableton Live memory usage from 2011. We also changed one Sibelius report from mixed to negative because it described lost work and difficulty placing notes without identifying a benefit.

**How we scored those earlier samples.** We published a product breakdown only when we had at least five reports and an editorial summary. The earlier calculation required at least 20 reports outside GitHub issues and troubleshooting posts from Super User, Adobe Community, Creative COW and Stack Exchange, with support sources contributing at most half of all reports. Support reports remain visible in the counts and are excluded from scores. A missing score means insufficient evidence. It does not count as zero.

**Who’s missing.** The sample reflects what we could find and read. Hacker News favors technical users and GitHub issues concentrate on problems that may already be fixed. Some Reddit threads were inaccessible. Reports span 2002 to 2026. An older version or a mobile app can behave differently from the current desktop release. Apple review links include review IDs but may open the ratings list instead of a specific review. Use the recurring themes to decide what to check in your own workflow.

### Browser, design and developer tools

On December 20, 2026, we added 270 Hacker News experiences across 11 products. The new sample includes 87 browser reports, 67 about Adobe design tools and AutoCAD, 36 about Lucidchart, 62 about coding tools and OpenClaw, and 18 about desktop Outlook.

A second reader checked the original comments and surrounding discussion. We checked for repeat accounts within each product and left out 18 more candidates at the final review because the edition or the assessment was unclear. The dates are publication dates. Some reports refer to earlier releases. We kept mobile store reviews out of this expansion.

### Terminal clients and whiteboards

The December 20 update also added 19 Hacker News reports about [Claude Code](claude-code.md), 32 about [OpenCode](opencode.md) and 25 about [tldraw](tldraw.md). We checked the original comments and surrounding discussions and screened for repeat accounts within each product. We excluded assessments of the model alone from the client update. The whiteboard sample is skewed toward the launch. Of its 41 Hacker News reports, 23 date to November 2021.

### Desktop database clients

On December 20, 2026, a second review of 142 additional Hacker News observations found 68 with a firsthand outcome and a clear assessment of the desktop app. We added 27 for [DBeaver](dbeaver.md), 22 for [DataGrip](datagrip.md) and 19 for [TablePlus](tableplus.md). We checked the original comments and their parent discussions where necessary, and screened for repeated accounts within each product. One comment qualified for two products. Both guides use the same DBeaver sample.

We excluded 60 App Store reviews from the desktop comparison because the listing was for the TablePlus mobile app. All three desktop samples come from Hacker News and span several releases. Comments about speed describe individual experiences. The CSV export timings come from a separate test.

### CapCut and FilmCraft

On December 20, 2026, we collected [106 CapCut reports](capcut.md) and [44 FilmCraft reports](filmcraft.md). We checked the original links and counted one visible account per product on each site. We classified the experience described in the text, including both benefits and drawbacks even when they concerned different versions. We replaced the earlier 22 CapCut reviews because we could no longer check all their authors for overlap. We excluded all 41 [FilmCraft issue reports](https://github.com/storytold/filmcraft/issues), including the previous 20. A bug tracker attracts problems and we had no comparable source for CapCut.

- **App Store.** We read ten reviews from each of ten [CapCut storefronts](https://apps.apple.com/us/app/capcut-video-editor/id1500855883?see-all=reviews) across the US, UK, Canada, Australia, New Zealand, Ireland, South Africa, the Philippines, Singapore and Malaysia. We kept 59 firsthand accounts after checking review IDs and display names. Apple’s featured reviews reach back to 2020. We found no matching listing for Storytold’s FilmCraft.
- **Reddit.** We searched product names, ArtCraft, competing editors and tasks such as importing, captioning and exporting. We also searched for problems such as crashes and pricing changes. Dates show collection because Reddit displayed relative ages. Of 41 CapCut comments across 15 threads, 11 came from [one complaint thread](https://www.reddit.com/r/CapCut/comments/1hbt08b/i_hate_capcut/). FilmCraft’s nine posts and 31 comments spanned 19 threads, including seven reports from [one videography discussion](https://www.reddit.com/r/videography/comments/1x0miw4/anyone_tried_these_opensource_apps_yet/) and six from [one GPU troubleshooting thread](https://www.reddit.com/r/ArtCraftAI/comments/1xlm56x/).
- **Hacker News.** We searched comments for [CapCut](https://hn.algolia.com/?query=capcut&type=comment) and [FilmCraft](https://hn.algolia.com/?query=filmcraft&type=comment) and checked the original text and publication dates. Six CapCut and four FilmCraft comments described firsthand use.

Apple supplied over half the CapCut sample. Reddit supplied 40 of 44 FilmCraft reports. These different audiences and the concentration of replies in a few threads limit comparisons. The scores describe only these selected reports.
