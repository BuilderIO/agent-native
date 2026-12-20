# A second sample from Hacker News

[All 37 matching comments, including exclusions](hn.json)

The [Algolia Hacker News search](https://hn.algolia.com/api) returned 36 exact mentions of PhotoCraft and one of FigCraft in the 30 complete UTC days ending December 18, 2026. We screened the entire matching set. Ten PhotoCraft comments from nine accounts described personal experience. Seven were favorable, one mixed and two unfavorable. The FigCraft mention was a prediction, so there is no FigCraft result to report.

These are comments from a technology forum. They cannot stand in for all designers or users. The sample includes general accounts of switching, even without a named task. Keep it separate from the task-specific Reddit examples. The selection criteria were developed while reviewing the comments. Versions and machines vary.

To repeat the search, request https://hn.algolia.com/api/v1/search_by_date once per product with query=PhotoCraft or query=FigCraft, tags=comment, hitsPerPage=500, numericFilters=created_at_i>=1790812800,created_at_i<1797638400. One page each covered the raw results. Strip HTML, decode entities and require a case-insensitive whole-word product name. Restrict the timestamps to November 19 through December 18 UTC. The exact match matters because fuzzy FigCraft searches also find “aircraft”.

We included the writer’s own reported use, switch, trial or assessment of fit for their own needs. We excluded predictions, general opinions, quoted experiences, development commentary and recommendations without personal use. Missing labels indicate excluded comments. Each included comment counted once regardless of votes. Positive means approval, negative means dissatisfaction and mixed means both. Labels were assigned by one AI reviewer. The data records public links, dates and paraphrases only.

A second retrieval using the narrower UTC window directly returned the same 36 and 1 exact-name counts. This checks retrieval only. It does not validate the sentiment labels.
