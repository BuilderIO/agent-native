# drawDB · Community feedback

One developer imported all the SQLite tables but saw none of the views. Others hit errors with primary keys or PostgreSQL defaults. Most reports came from the issue tracker, so they tell us little about how often imports succeed.

[How we selected reports](README.md#community-feedback)

| Date       | Source                                                       | Assessment | Experience                                                                      |
| ---------- | ------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------- |
| 2026-12-18 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1250)    | Negative   | Reports losing changes when zooming in an older tab triggered autosave.         |
| 2026-12-06 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1235)    | Negative   | Reports a failed Docker build.                                                  |
| 2026-11-17 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1206)    | Negative   | Saw a PostgreSQL check constraint lose its column reference on import.          |
| 2026-11-15 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1202)    | Negative   | Saw display problems with multiline Chinese comments.                           |
| 2026-10-22 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1177)    | Negative   | Reports slow dragging and zooming with over 700 tables.                         |
| 2026-10-11 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1166)    | Negative   | Found that copying a link from the sharing dialog left the clipboard unchanged. |
| 2026-09-26 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1155)    | Negative   | Saw Save As rename the current diagram instead of creating a copy.              |
| 2026-09-17 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1149)    | Negative   | Could not save an edited diagram after JSON import.                             |
| 2026-09-17 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1147)    | Negative   | Saw the color picker close when the pointer crossed its boundary.               |
| 2026-09-12 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1144)    | Negative   | Saw valid PostgreSQL text defaults flagged as problems.                         |
| 2026-09-10 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1141)    | Negative   | Found imported PostgreSQL enums changed together when edited.                   |
| 2026-08-28 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1128)    | Negative   | Could not scroll to all 87 tables entered.                                      |
| 2026-08-14 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1108)    | Negative   | Could not scroll horizontally with Shift and the wheel in Chrome.               |
| 2026-08-03 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1086)    | Negative   | Had to zoom repeatedly to navigate a complex schema.                            |
| 2026-07-31 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1085)    | Negative   | Could not import PostgreSQL inheritance syntax.                                 |
| 2026-07-09 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1070)    | Negative   | Found imported foreign keys listed but missing from the canvas.                 |
| 2026-06-24 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1051)    | Negative   | Reports MySQL export errors after importing DBML with field lengths.            |
| 2026-06-19 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1045)    | Negative   | Saw misaligned relationship labels in Firefox.                                  |
| 2026-06-05 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1036)    | Negative   | Saw the home page briefly appear and then go blank.                             |
| 2026-05-20 | [GitHub](https://github.com/drawdb-io/drawdb/issues/1021)    | Negative   | First export used a generic filename instead of the diagram name.               |
| 2026-04-17 | [GitHub](https://github.com/drawdb-io/drawdb/issues/996)     | Negative   | Saw a broken table structure in Markdown output.                                |
| 2025-04-10 | [Hacker News](https://news.ycombinator.com/item?id=43642408) | Mixed      | Liked the app but hesitated when copying a table prompted for clipboard access. |
| 2025-04-09 | [Hacker News](https://news.ycombinator.com/item?id=43635494) | Negative   | A roughly 150-table MySQL project became slow and unreadable from overlaps.     |
| 2025-04-09 | [Hacker News](https://news.ycombinator.com/item?id=43628402) | Mixed      | Imported the SQLite tables correctly but saw none of the views.                 |
| 2025-04-09 | [Hacker News](https://news.ycombinator.com/item?id=43629313) | Negative   | Hit a primary key error importing an Entity Framework table from SQLite.        |
| 2025-04-09 | [Hacker News](https://news.ycombinator.com/item?id=43630452) | Negative   | Hit errors importing PostgreSQL array defaults and a unique index.              |
| 2025-04-09 | [Hacker News](https://news.ycombinator.com/item?id=43632416) | Negative   | Hiding the sidebar left no tabs for relationships or notes in the popover.      |
| 2024-04-07 | [Hacker News](https://news.ycombinator.com/item?id=39957790) | Negative   | Lost six or seven tables when Flush Storage ran without confirmation.           |
| 2024-04-07 | [Hacker News](https://news.ycombinator.com/item?id=39957981) | Negative   | Found the relationship labels confusing and wondered if 1 and n were reversed.  |
