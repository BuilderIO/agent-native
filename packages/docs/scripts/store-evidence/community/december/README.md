# Community reports · December 2026

The charts show how many selected reports described a benefit, a drawback or both. People who volunteer a comment are not a random cross-section of customers. Read across the themes and follow individual accounts to their sources. Comparing percentages as product ratings would be misleading.

- [Hacker News selection and verification](hn/README.md) · [Dates, counts and queries](hn/hn-sample.json)
- [PhotoCraft and FigCraft search](../hn-sample.md) covers the available whole-name matches through December 18. A second reading added [an installation experience](https://news.ycombinator.com/item?id=49960226) and [a daily user’s switch](https://news.ycombinator.com/item?id=50234179) to the original 26 PhotoCraft reports. We rechecked all 28 accounts for duplicates. Four other candidates lacked clear evidence of personal use. The three FigCraft mentions yielded no firsthand verdicts.
- [Reddit selection and limitations](reddit/README.md) · [Design discussions](reddit/reports.json) · [Editors and diagramming](reddit/other.json) · [Topics](reddit/topics.json)

Each chart pools the reports for one product. Each report counts once, so larger sources carry more weight. The links under each chart give separate counts and dated examples by source. Report dates can predate current releases. The same person may appear on both forums. We found no qualifying firsthand CodeEdit reports. The Mermaid discussions cover the language across hosts. Excalidraw includes integrations, and code-server is separate from Microsoft VS Code.

The short highlights describe recurring experiences. They are editorial summaries, not exact quotes or measured rankings. Follow the original links below to check context.

[Independent second reading of all Hacker News reports](audit/README.md)

[Reports added December 27, with where the three readers differed](user-reports-dec27.md)

[YouTube reports added December 27, with a link to each](youtube-dec27.md)

[Reports from the NoteCraft and MaterialCraft trackers](trackers-dec27.md)

[Meeting notes apps, December 29, with a link to each report](granola.md)

## Additional searches in December 2026

For Mermaid and Excalidraw we searched Hacker News comments from 2024 through the collection date by product name. We checked the original comment IDs through Firebase, compared authors in memory against each existing product sample and retained one additional report per previously unseen author. This added 12 Mermaid and nine Excalidraw reports. The earlier independent regrade covers the original sample only. Only one of the two OpenPencil comments gave a verdict. Compositor feedback comes exclusively from its issue tracker.

## Reading the forum samples

One photography discussion supplied 13 of the 25 positive Photoshop reports on Reddit. In the PhotoCraft sample, 66 of 77 Reddit reports came from r/ArtCraftAI. One Figma discussion supplied 14 of 19 negative Reddit reports. All four Zed threads came from r/ZedEditor. Some code-server reports date back to 2019. Mermaid covers multiple editors. These concentrations can change the apparent ranking.

## Reading the pooled counts

A positive report describes a benefit, a negative one describes a drawback, and a mixed one describes both. The same person might appear on several sites. A chart with more complaints can reflect where we searched. Compare the experiences behind each bar before drawing conclusions. The summary index, where used, awards one point for each positive report and half for each mixed report, divided by total reports and multiplied by 100. Samples under 20 reports and issue-only samples have no index.

## Supplemental sources

[Read the 63 additional reports](additional.json). Eight come from [Compositor’s GitHub issues](https://github.com/robbietilton/Compositor/issues). We read public issue descriptions from October through December 2026, keeping firsthand experiences. API limits restricted the search. An issue tracker attracts people seeking fixes, so these reports tell us what went wrong without showing how often it happened.

The other 55 reports come from a separate design search on December 19, 2026.

I searched public review sites, design forums, Product Hunt, social discussions, Japanese write-ups and video reviews by product name with terms for trials, Figma import and hands-on use. I kept dated accounts of personal use or a direct attempt to use, purchase or administer the service. I excluded general recommendations, intent to try, secondhand claims, product announcements, apparent maker or promotional posts, issue trackers and results lacking a reliable date or link. This is a purposive sample. No claim of exhaustive coverage or independent verification of customer allegations is intended.

I compared visible reviewer identities within each source and product in memory, counting a reviewer once. Distinct accounts cannot establish distinct people across services. No reviewer names, profile links or verbatim comments are in the files. I coded a reported benefit as positive, a drawback as negative and both as mixed, including when the overall star rating leaned strongly one way. Dates use the displayed publication or update date, not an earlier experience date. Topics distinguish editor use from account, pricing and support experiences.

## Source checks

- Figma — 48 Trustpilot reviews (4 positive, 11 mixed, 33 negative). I read individual reviews on the [figma.com listing](https://www.trustpilot.com/review/figma.com) and [page 2](https://www.trustpilot.com/review/figma.com?page=2), [page 3](https://www.trustpilot.com/review/figma.com?page=3) and [page 4](https://www.trustpilot.com/review/figma.com?page=4). URLs come from each review title. Standalone pages were inaccessible to the reader, so verification used the published listing text, date and link target. The sample skews toward service complaints. It includes Make and MCP experiences and excludes Weave-only reports. Do not treat the 33 negatives as 33 editor complaints.
- OpenPencil — one negative [Open Source Design reply](https://discourse.opensourcedesign.net/t/a-small-tool-for-sketching-uis-wip-concept/3916/27). The preceding recommendation links openpencil.dev, the site listed by [open-pencil/open-pencil](https://github.com/open-pencil/open-pencil). The direct reply also loaded via HTTP. A Product Hunt account of customization lacked a verifiable absolute date and comment permalink. Other searches turned up similarly named projects, tutorials, prospective users and bug reports. A further 2026-11-23 YouTube five-tool ranking record is held without transcript-level evidence of an OpenPencil-specific outcome and is excluded from the counts.
- FigCraft — five YouTube reviews by different channels (1 positive, 4 mixed, 0 negative) and one Bluesky post (1 positive, 0 mixed, 0 negative). I used the indexed author descriptions and dated chapter or test notes for [0.5.1](https://www.youtube.com/watch?v=GViXkqTHVS8) and [0.20.0](https://www.youtube.com/watch?v=5L8L3uVs0es) and the three later desktop trials listed in [figcraft.md](figcraft.md). Both identify ArtCraft and describe specific personal tests. I did not watch the footage or count viewer comments. The Bluesky report rests on the full post text; its embedded video was not counted separately. These are reviewer accounts of particular builds. The later reviewer in the original pair did not test .fig import. A separate 2026-11-01 XDA staff article is a professional editorial reference only: it is not counted in the community totals and its themes are not independent community corroboration.

## OpenPencil count audit

The December index counts stored sentiment labels correctly. The Hacker News file contains two records from two different authors. I checked the [name search](https://hn.algolia.com/api/v1/search?query=openpencil&tags=comment&hitsPerPage=500) and read all six returned matches. The [first account](https://news.ycombinator.com/item?id=49926018) explicitly reports satisfactory use. The [second](https://news.ycombinator.com/item?id=50358710) reports switching after a Figma restriction without evaluating OpenPencil. Calling that positive assumes adoption signals satisfaction. For an explicit verdict sample, keep one positive and exclude the switch as adoption only. Neither comment links the project directly. The other matches concern cloning a repository, a comparison, a creator post and a product description. The index excludes the adoption-only comment and preserves it in the source file with an explanation.

### Lapce follow-up on December 20

[Fourteen further Hacker News reports](lapce-followup.json) supplement the original 21. A second reader checked 21 additional candidates against the original comments and their context. Fourteen described firsthand desktop use with a clear assessment. We held the other seven out and checked accounts against the earlier Lapce sample. Eight further Store63 Hacker News reports (0 positive, 2 mixed, 6 negative), checked against the original comments and parent context with four candidates held out, bring the follow-up file to 22 reports and the Hacker News sample to 43. The earlier query statistics cover the original search. These reports include older builds, especially from 2022, so a reported problem may have changed since then.

### Browser editor follow-up on December 20

The [12 additional code-server reports](code-server-followup.json) describe Coder’s browser editor. A second reader checked 13 comments against their parent discussions and verified the dates and account overlap with the earlier sample. One comment lacked a firsthand outcome. The 42 Hacker News reports include 28 positive, seven mixed and seven negative experiences. We kept these separate from Microsoft’s desktop VS Code sample.
