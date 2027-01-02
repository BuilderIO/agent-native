---
name: dashboard-management
description: >-
  Create, lay out, organize, or share Analytics dashboards and panels: sources, placement, folders, verification, chart markers. Use to create a dashboard, to move, reorder, or lay out panels, to add a key date or data note, or to give a table subtotals or totals; a small edit of one existing panel needs no skill.
---

# Dashboard Management

Dashboards are the canonical SQL-backed Analytics resources. New dashboards, saved analyses, reports, and bespoke extensions are represented as dashboard artifacts—not as separate user-facing Analytics objects. Legacy analysis tables and actions remain available only for compatibility.

## Storage

Current storage:

| Table                     | Purpose                                      |
| ------------------------- | -------------------------------------------- |
| `dashboards`              | Explorer and SQL dashboard records           |
| `dashboard_folders`       | Personal and shared SQL dashboard folders    |
| `dashboard_views`         | Saved filter presets per dashboard           |
| `dashboard_shares`        | Standard framework share grants              |
| `dashboard_folder_shares` | Standard folder share grants                 |
| `dashboard_revisions`     | Bounded dashboard history snapshots          |
| `analyses`                | Saved ad-hoc analysis records                |
| `analysis_revisions`      | Bounded analysis history snapshots           |
| `analysis_shares`         | Standard framework share grants for analyses |

Legacy settings keys such as `u:<email>:dashboard-*`, `u:<email>:sql-dashboard-*`, `o:<orgId>:sql-dashboard-*`, and `adhoc-analysis-*` are still read as a fallback and copied into SQL on access. Do not create new dashboard settings rows.

## Dashboard folders

Dashboard folders are SQL-backed, access-scoped containers for organizing SQL
dashboards from `/dashboards`:

- `personal` folders are private to their owner.
- `shared` folders are organization-visible and require an active organization.
- Use `list-dashboard-folders`, `create-dashboard-folder`, and
  `set-dashboard-folder` for folder reads and membership changes.
- A folder never expands dashboard access. A personal folder can contain only
  an owned private dashboard; a shared folder can contain only an org-visible
  dashboard. Use the normal dashboard sharing actions separately.

For organization-wide consolidation, use `migrate-analytics-artifacts` first
with `dryRun: true`. The write requires an organization owner/admin and the
exact confirmation token `MIGRATE_ANALYTICS_ARTIFACTS`. It materializes
organization-scoped legacy settings, creates dashboard blocks for saved
analyses and standalone extensions, archives exact duplicates, copies shares,
and removes legacy settings keys only after SQL rows are materialized. Source
rows remain recoverable. Private member-only rows are intentionally outside
this organization-scoped operation.

Use `mutate-dashboard` for existing dashboard edits. It resolves the current
user/org context, validates the resulting config, writes the SQL-backed record,
syncs collab, and returns a compact result with a `verified` flag. Use
`update-dashboard` for new full-config saves, UI full-config saves, or explicitly requested low-level
JSON-pointer edits.

Every meaningful dashboard save snapshots the previous state into
`dashboard_revisions`. Use `list-dashboard-revisions` to inspect available undo
points and `restore-dashboard-revision` to restore one; restore snapshots the
current state first, then syncs open dashboard editors.

Each revision's `changes` names what the save that left it behind changed
(`panel-added`, `column-resized`, `filter-changed`, `version-restored`, and so
on), so restoring it undoes that change and every later one. To answer "undo
the column I widened", pick the revision whose `changes` match instead of
guessing from times. `changesStatus` is `absent` for revisions saved before
changes were recorded and `unreadable` when the stored list is corrupt; say you
can't tell what those changed rather than treating them as empty.

On the page, an editor's own saves show a toast that names the change its Undo
takes back, says "Saved for everyone" (org or public visibility; "Saved" when
private), and counts the others who have the dashboard open. That Undo
restores the revision its save left (a full-config `update-dashboard` save
returns it as `revisionId`), but only while the dashboard is as that save left
it: once someone else has saved, it fails rather than taking their change back.
For "undo my last change" in chat, restore the newest revision from
`list-dashboard-revisions`. The History panel shows each revision's first
change with "+N more".

Saved analyses follow the same undo model with `analysis_revisions`,
`list-analysis-revisions`, and `restore-analysis-revision`.

Dashboards open in View mode. An editor switches the header toggle to Edit
before drags, panel resizing, renames, column edits, and adding, editing, showing or hiding key
dates and data notes on the page save for everyone; the chat context reports the current
mode. A table column width dragged in View mode is
stored only in that person's browser, so "widen this column for me" is a drag
in View mode, not a dashboard change. `config.columns[].width` is the shared
width everyone sees; set it only when asked to change the dashboard itself.

Never use `db-patch`, raw SQL, or settings-key edits to create or modify a
dashboard config. Those bypass the dashboard action's access checks, SQL
validation, collab sync, and verification. If a dashboard action fails
because the argument shape was wrong, fix that action's arguments and retry
once — do not switch to db-patch or raw SQL.

### GitHub folder sync

A linked folder mirrors its SQL dashboards to `<path>/<dashboardId>.json` in a
GitHub repo. Read `docs/dashboard-github-folder-sync.md` before changing or
explaining it.

- Run `preview-dashboard-folder-github-sync` before any sync. It writes nothing.
- `apply-dashboard-folder-github-sync` pulls from GitHub. It writes only the
  panels, order, and settings that changed on the GitHub side.
- `export-dashboard-folder-to-github` opens one PR with the app's changes. It
  refuses while an earlier export PR is still open.
- `configure-dashboard-folder-github-sync` links or unlinks a folder. It stores
  no credentials.
- A unit changed on both sides is a conflict. It is reported and not applied.
  Do not resolve it by overwriting either side without asking the user.
- Explorer dashboards, sharing, and deletions never sync. A synced dashboard
  cannot be permanently deleted; archive it or unlink its folder first.

## Valid Panel Sources

`panel.source` is a backend selector, not a table name. It must be one of:

| Source        | Query shape                                                                                              |
| ------------- | -------------------------------------------------------------------------------------------------------- |
| `bigquery`    | Literal warehouse SQL. Table names belong inside the SQL string.                                         |
| `ga4`         | JSON descriptor for the Google Analytics Data API.                                                       |
| `amplitude`   | JSON descriptor for an Amplitude query.                                                                  |
| `first-party` | Read-only SQL over this template's `analytics_events` table, usually via `query-agent-native-analytics`. |

Do not use `app-db` as a dashboard source. For first-party events collected through `/track`, use `source: "first-party"` or the `query-agent-native-analytics` action rather than raw internal `db-query`.

Per-article content metrics also read through `first-party`:
`analytics_content_items` (one row per article, with author and publish date),
`analytics_content_metric_snapshots` (one value per item, day and metric), and
`analytics_content_collection_runs` (one row per daily collection step). A
daily job fills them, so a panel over them never calls BigQuery or a provider.
A missing snapshot means "not collected", never zero: show a step's latest run
status (`failed`, `cost_limited`, `not_configured`) instead of rendering a gap
as 0. These tables cannot be joined with `analytics_events` in one query. Turn
collection on with `configure-content-collection`, check it with
`get-content-collection`, and rerun a step with `run-content-collection`.

Metrics are `ga4_pageviews` (per blog article) and `search_console_clicks` /
`search_console_impressions` (per article, plus non-article pages stored as
`search_console` items). GA4 reads the collection's `ga4.propertyId`, set with
`configure-content-collection --ga4PropertyId <numeric-id>`; it never falls back
to the shared `GA4_PROPERTY_ID` used by other dashboards. An unset property
reports `not_configured` without querying. Changing the property starts a fresh
90-day backfill; its first successful save replaces the previous property's
pageview history, including dates outside that window. Failed replacements
keep the saved history. Pass `ga4PropertyId: null` to clear it; omitted settings keep
their saved values. Search Console data is two to three days late, so the
newest days have no row yet; read them as still arriving. Search Console
collection stays off until a property owner adds the service account that
`get-content-collection` returns as `serviceAccount.email`; then set its
`searchConsoleSites` and turn it on.

Search Console also writes `search_console_position_weighted`: average
position times impressions, so a range's average position is
`SUM(position_weighted)` over the impressions of the same pages and days,
never an average of daily averages. Days collected before position was stored
have impressions but no position, so leave them out of the divisor, as the
Content view's Articles table does. Each run fills about 90 more days of
history backward, up to `searchConsoleHistoryMonths` (1 to 16, default 16,
all Search Console keeps).
The `search_console_ai` step writes `search_console_ai_clicks` and
`search_console_ai_impressions` per page and day from May 18, 2026: AI
Overviews and AI Mode together, which Google doesn't separate, and with no
position or queries. The `search_console_*` totals already include this
traffic, so never add the two. A day without a row had no reported AI traffic
only when it falls inside a succeeded run's window; otherwise it wasn't
collected. It runs only while Search Console runs (turn it off alone with
`searchConsoleAi: false`).
The `search_console_queries` step writes `analytics_content_search_queries`:
each article's top `searchConsoleQueriesPerPage` queries (default 25) per
Monday-to-Sunday week, with `clicks`, `impressions` and `position_weighted`.
It runs only while Search Console runs (turn it off alone with
`searchConsoleQueries: false`), rereads the newest two finished weeks each run
and fills a few older weeks a run. Search Console leaves rare and private
queries out, so an article's queries add up to less than its clicks. A run's
`detail` notes a day that hit Search Console's daily row limit. Until the
page-level step has succeeded under the current properties, the queries step
stops as `not_configured`, waiting for the daily page numbers that say which
weeks are final. A week arrives some days after its Sunday, so a panel over a
rolling range should reach back to the newest stored week, as the Search
queries panel does, or a 7-day range can come up empty.

The `signups` step writes `signups_first_touch` per article: people who
first landed on the article and later signed up, on the day of that first
visit, so a window's days add up to its total. It reads the warehouse. It
stays `not_configured` until `configure-content-collection` sets its `signups`
tables, `signupSource`, `signupsSince` and `maxBytesBilled`. Measure the cap
with `estimate-content-signups-cost` (a dry run, free) and get the spend
approved before turning the step on. Each run dry-runs first, stops as
`cost_limited` without querying when the estimate is over the cap, and runs the
join with that cap as BigQuery's billing limit.

The `agent_native_signups` step writes `agent_native_signups` per article:
signups in the organization's own first-party analytics (the Agent-Native
apps' signups) whose link has `utm_source` set to the blog's host and
`utm_content` set to the article's handle, on the signup day. A tag that names
no collected article, such as `/hackathon`, is never credited, and test
identities don't count. It reads the warehouse behind the same dry run and cap:
set `agentNativeSignups.eventsTable` and `maxBytesBilled` with
`configure-content-collection`, and measure the cap with
`estimate-content-signups-cost` and `step: "agent_native_signups"`, which
prices the first run's 90-day backfill. Later runs read back three days.

The `daily_dev` step writes `daily_dev_sessions` per article: GA4 sessions
that landed on it with daily.dev's `via=dailydev` tag or from a daily.dev
session source, read from the collection's GA4 property, so it needs nothing
else and reads back three days like pageviews. Like pageviews, it writes a 0
for each article on each day it reads, so a count GA4 later drops is cleared.
The `youtube` step stores every video on `youtube.channels` (channel IDs or
`@handles`, set with `configure-content-collection --youtubeChannels`) as a
`youtube` item and writes `youtube_views`, `youtube_likes` and
`youtube_comments`: counts to date, dated the day they were read, with the
channel's ID in the item's `metadata.channelId`. A count the channel hides has
no row, so the Videos table shows only counts from a video's newest read.
Views gained is the difference between two reads, and a video first read
after its channel's first read (by channel ID) starts from 0, as the YouTube
tab does. A successful read stamps every video it returns with an
`updated_at` after the run started, so the tab takes the videos stamped since
the newest successful `youtube` run started as that read: its chart shows only
channels that read covered, and its Videos table only videos it covered, so a
channel taken off `youtube.channels` or a deleted video drops off while its
rows stay stored. It needs
`YOUTUBE_API_KEY` under Data Sources → YouTube, stays off until turned on,
reports `not_configured` without channels or a key, and costs about one
quota unit per 25 videos of the key's free 10,000 a day. A run whose channels
have more than 10,000 videos in all fails rather than storing part of them.

The `x` step reads posts through a TwitterAPI.io-compatible X data provider,
defaulting to Xanguard (`https://api.xanguard.tech`, configurable via
`X_API_BASE_URL`, replacing discontinued `api.twitterapi.io` which shut down on
19/12/2026). The API key is saved as
`TWITTER_BEARER_TOKEN` under Data Sources → X / Twitter; the key name predates
the switch from X's own API and stays so saved keys keep working.
Set it with `configure-content-collection --x --xAccounts --xLinks --xTerms`:
each account is `{ handle, allPosts }`, listed once in any case, and a post
counts when its account has `allPosts`, when a link's expanded address is
under one of `xLinks` (a host, or a host and path such as
`builder.io/blog`), or when its text, with link addresses taken out, names one
of `xTerms` as a whole word (a term with anything besides letters and spaces
in any case, others only in their own case, with U+2010 and U+2011 read as
hyphens; a term that is a valid X handle, such as `@builderio`, also matches a
link to exactly that account's profile or one of its posts, and a quoted post
counts as a link to it, so quotes of its posts count). Reposts and replies are
read and paid for but never stored. Every post kept is stored as an `x` item
with `relevance` `counted` or `not_counted` and `metadata.countedBy`; each
account is an `x` item with `relevance` `account` whose metadata holds its
newest-read mark (`sinceId`, `sinceAt`, or the `startTime` of an unfinished
first read) and, in `coveredRunId`, the newest successful run that covered
it, written only as that run succeeds. A run covers an account it finished
reading (back to the mark or the read's start, to the end of its timeline, or
to the 40-page limit), and an account an earlier run covered even when it
stopped partway, so a run at the month's end that reads nothing doesn't empty
the panels; an account never finished stays uncovered. The X panels read only
the accounts the newest successful `x` run covered, so a failed or stopped run
never changes what they show. Only counted posts get `x_views`, `x_likes`, `x_reposts`,
`x_replies`, `x_quotes`, `x_bookmarks` and `x_age_hours` snapshots (from
TwitterAPI.io's `viewCount`, `likeCount`, `retweetCount`, `replyCount`,
`quoteCount` and `bookmarkCount`), when first seen and once more in the 30
hours after each of 1, 3, 7 and 30 days old.

TwitterAPI.io has no `since_id`, so each run reads an account's timeline
from the newest page (20 posts) and follows `next_cursor` until a page's oldest
post, leaving out the pinned post, is at or before the mark, keeping only
posts newer than it and skipping posts already stored. The mark moves to the
newest post seen only when the read reached it; a run that stops partway keeps
the old mark, so the next run reads again from the newest. A run reads at most
40 pages of an account; past that it moves the mark anyway and its detail says
which posts went unread. Re-reads look posts up 50 at a time; a post
TwitterAPI.io doesn't return is held back and tried again while its window is
open, since TwitterAPI.io doesn't say whether it was deleted or made private.
Each page is saved as it is read.

TwitterAPI.io bills $0.15 per 1,000 posts ($0.00015 a post) and up to $0.00018
an account lookup, at least one post's worth a request, so an empty page still
costs one post. Before each request a run reserves the request's most in its
`cost_usd` (21 posts for a timeline page, pinned post included), then lowers it
to what the answer returned (for a re-read, every post it asked for, returned
or not), or to nothing when TwitterAPI.io refused the
request (401, 402, 403 or 429); any other failure, including an answer that
reports a problem, keeps its reservation, since it doesn't show what was
billed. A 402 means TwitterAPI.io is out of credits
and stops the run as `cost_limited` (`x_spending_limit_reached`). Runs stop as
`cost_limited` (`x_monthly_cap`) before the `x` runs' spend this UTC calendar
month would pass $25, skipping 30-day re-reads first when the month-end
projection would pass it. That cap covers only this collection; anything else
using the same key spends the same TwitterAPI.io credits. A run sends nothing
in the last 2 minutes of a UTC month, and each request gives up after 60
seconds, so its reads are billed in the month that reserved them; the Sources
table counts the month in UTC whatever the database's time zone. A post
without all six counts fails the run as `x_fields_missing`. The first run
reads back 30 days, and a retried first read never reads back further. It stays off until turned on and reports `not_configured`
without accounts, a counting rule or a key. A changed rule applies only to
posts read after the change, and a run whose settings change midway keeps the
pages it saved before and stops as `content_config_changed`.

The catalog's "Content" dashboard (`content-view`) is the reference for these
tables: start from its panels before writing new content SQL. Its Missing
data callout has no `tab`, so it shows on every tab. It joins the expected
sources to their latest run in the last 30 days, so it names each source whose
run failed, hit the cost cap or isn't connected, and each one with no run in
that window; keep that pattern rather than letting a missing row read as
"nothing missing". YouTube and X, which are off by default, are named only
once they have run; a run row can't show X was turned off since, so a failed
X run stays named for 30 days. Its YouTube and X panels show only the
channels and accounts whose items were updated since the newest succeeded run
started. The
first-party SQL policy rejects functions outside its allow-list (for example
`concat_ws`) and reads `CASE (` as a function call, so join a status column
instead of a scalar subquery inside `CASE`. Its parser also rejects `VALUES`
lists and `IS DISTINCT FROM`: list fixed rows with `SELECT … UNION ALL` and
compare with `COALESCE(x, '') <> …`. Its daily signups chart uses wide
rows (`yKeys`), not `pivot`: a pivot fills a missing series with 0, so an
uncollected day would draw as a zero instead of a gap. Pivot only where a
missing row is a real zero, like an author's week without signups. A pivoted
daily line or area is also filled through today; the YouTube chart is stacked
bars, which aren't filled, because its days end before today. Each daily
chart's "Since collection began" starts at the first day of its own metric, so
16 months of search history doesn't stretch the signups charts. Its Search tab
has clicks per full month since collection began, each article's clicks
against the same 28 days a year before, top queries for the time range, and
queries close to page one or seen near the top but rarely clicked. Content is a
built-in: turning collection on with `configure-content-collection` lists it
in the organization's Dashboards at `content-view` (`contentDashboardId` in the
result). It is read-only; build on it with `duplicate-dashboard`.

There is no dbt Semantic Layer panel source. For a Semantic Layer metric, answer in chat with `query-dbt-semantic-metric`; build a warehouse panel only on a table the owner names.


AI-generated first-party panels are dashboard-time-bound by default. Set
`config.timeScope` to `"dashboard"` and include the matching dashboard time
filter in the SQL. The allowed values are:

- `dashboard`: use the dashboard-selected time range; the default for ordinary metrics.
- `fixed-window`: use an explicit bounded window independent of the dashboard filter.
- `cohort-history`: use the bounded history of an explicitly defined cohort.
- `all-time`: scan all available history; use only when the user requests it and
  put `all-time`, `lifetime`, or `historical` in the title or description.

`{{timeRange}}` requires an explicit matching `filters` entry with
`id: "timeRange"` and `type: "select"`. `{{<id>Start}}` and `{{<id>End}}`
require a matching `filters` entry with that id and `type: "date-range"`.
Do not rely on undeclared time variables. Server validation rejects unbound
first-party SQL, so declare the filter or choose an explicit non-dashboard
scope before saving.

**A bound anywhere in the SQL is not the same as every CTE having its own
bound.** If a panel has multiple top-level CTEs (`WITH a AS (...), b AS
(...)`) and more than one of them reads `analytics_events`, EVERY one of
those CTEs needs its own `{{timeRange}}`/`{{<id>Start}}`/`{{<id>End}}`
reference or literal date bound — not just the final `SELECT` or one sibling
CTE. A CTE that computes something like "this user's first-ever active day"
by scanning `analytics_events` with no bound at all will full-table-scan on
every render even though the panel _looks_ time-bound overall (root cause of
a 2026-07-25 production incident: several dashboards had exactly this shape).
Server validation checks each top-level CTE independently now, so this fails
at save time — but write it right the first time: bound every CTE, or use
`config.timeScope: "cohort-history"` only for a CTE that is genuinely
defining a cohort (e.g. a first-seen date), never as a way to skip bounding
an ordinary activity scan.

## Creating A Dashboard

When the user asks for a dashboard:

1. Start from the preloaded `<resource scope="analytics-catalog">` references (catalog-first), else one `find-data`. If a relevant entry exists, use its `table`, `columns`, `queryTemplate`, and gotchas verbatim.
2. If a metric definition, date range, or grain is ambiguous and the choice would change the panel's numbers, use the `ask-question` clarifying tool once before building. Skip it when the dictionary or the user already settled it.
3. If a metric is not documented, do not guess column names and do not ask the user for them. Find the table and columns with `search-bigquery-schema` (or the provider's own schema action), then propose a dictionary entry with `save-data-dictionary-entry`.
4. Build a complete `SqlDashboardConfig` with `name` and `panels`. Optionally set top-level `columns` (1–6, default 2) to control how many grid columns the panels before any section use.
5. Every panel needs `id`, `title`, `source`, `chartType`, `width`, and `sql`. `width` is the number of grid columns the panel spans (1..6, clamped to the active section's column count). `height` is optional; when set, it is 1–6 units of 180px, and when omitted the panel sizes to its content. Section panels skip `source` and `sql` and may set their own `columns` (1–6) to override the dashboard default for the panels following the section. Extension panels (`chartType: "extension"`) also skip `source` and `sql`; use `config.extensionId` for ordinary author-selected shared embeds. Use `config.extensionSlotId` only when the user explicitly asks for a personal/per-viewer slot (see "Embedding An Extension As A Panel").
6. Persist with `update-dashboard` (load it with `tool-search` — it is not on the
   initial tool surface), not raw SQL or settings writes. For a large first-party
   dashboard, load `compose-dashboard` the same way in one `tool-search` call.
7. Navigate to it with `pnpm action navigate --view=adhoc --dashboardId=<id>`.

An explicit dashboard request authorizes the complete non-destructive build in
the same turn. After querying or scaffolding, continue through extension-data
seeding/refresh, dashboard save/embed, and navigation; do not ask whether to
proceed or leave an empty Custom Block shell. Ask only when metric scope/grain
is materially ambiguous, the change is destructive, or it has an external side
effect such as sending email or outreach.

Layout is always **1 column when the available content width is below the `md` threshold** (panels stack), then expands to the configured column count at/above it. The grid uses a container query, so it also stacks when the agent sidebar narrows the content pane — not only at narrow viewports. So picking 3 or 4 columns is fine — the renderer keeps narrow layouts readable automatically.

In Edit mode, drag a panel's right edge to change its grid width and its bottom edge to set a fixed height. Width is saved as grid columns; height is saved in 180px units. Existing panels without `height` keep content-based height until resized.

```bash
pnpm action update-dashboard --dashboardId weekly-metrics --config '<full json>'
pnpm action navigate --view=adhoc --dashboardId=weekly-metrics
```

The save path dry-runs BigQuery panels before persisting. If validation returns a provider error, fix the query and retry. A `sql_validation_unavailable` error (status 503) means the validator could not run, not that the SQL is wrong: retry the same write, or report the outage, without rewriting the query. Never work around validation by writing directly to a table.

### Replicating Or Adapting Another Dashboard

When the user asks to replicate, clone, or adapt an existing dashboard into a new
one, call `search-dashboard-references` with focused terms first. It searches
accessible active saved dashboards (ids, names, descriptions, serialized config),
including legacy ones. Inspect each result with `get-sql-dashboard` when `kind`
is `sql`, or `get-explorer-dashboard` when it is `explorer`. A result is a
reference, not proof its source is authoritative for the new request: check the
provider and scope the user asked for before copying its source semantics, and do
not route a replication request to first-party Analytics by default. This applies
to a new dashboard, not to editing the dashboard that is already open.

## Dual-Axis Charts

`line`, `area`, and `bar` panels can plot series against two y-axes. Reach for
this whenever series share an x-axis but not a unit — a count next to a rate, or
revenue next to a conversion percent. On a single axis the smaller series
flattens into the baseline and reads as "no data."

```json
{
  "id": "signups-vs-conversion",
  "title": "Signups vs conversion rate",
  "source": "first-party",
  "chartType": "line",
  "width": 1,
  "sql": "SELECT day, signups, conversion_rate FROM ...",
  "config": {
    "timeScope": "dashboard",
    "xKey": "day",
    "yKeys": ["signups", "conversion_rate"],
    "yFormatter": "number",
    "rightYKeys": ["conversion_rate"],
    "rightYFormatter": "percent"
  }
}
```

- `rightYKeys` names series from `yKeys`; everything unnamed stays on the left.
- `rightYFormatter` defaults to `yFormatter` when omitted.
- Each axis is labelled with its series names (up to two per side), and tooltip
  values use the formatter of the axis the series belongs to.
- At least one series must remain on the left. If `rightYKeys` names every
  series, or names a column the query never returned, the panel falls back to a
  single axis and shows a config warning rather than dropping the series.
- Scheduled email reports render the same two scales, so a dual-axis panel is
  safe to put on a subscribed dashboard.

## More Chart Types

Pick the type by the question's shape, and make the SQL return the columns it
reads. Missing keys fall back to the first suitable column.

| Question | `chartType` | SQL returns | Config |
| --- | --- | --- | --- |
| Does one measure move with another? | `scatter` | two number columns per row (a date column also works for x) | `xKey`, `yKey`; `sizeKey` makes bubbles; `seriesKey` colors groups |
| How do categories compare across several measures? | `radar` | one row per spoke (`xKey`) and a number column per series | `xKey`, `yKeys` |
| How far is each item toward a target? | `radial-bar` | one row per ring | `xKey`, `yKey`, `maxValue` (the full ring; largest value by default) |
| What share does each part of a whole take, nested? | `treemap` or `sunburst` | one row per leaf with a positive value | `pathKeys` (outermost level first), `yKey` |
| Where does a quantity flow from and to? | `sankey` | one row per flow | `sourceKey`, `targetKey`, `yKey` |
| What added up to a total, step by step? | `waterfall` | one row per change, in order; a starting value goes in the first row | `xKey`, `yKey` (a signed change); the chart adds the total bar; `colors` is `[increase, decrease, total]` |

Display settings on existing types:

- `orientation: "horizontal"` on `bar` for long category names or ranked
  lists. It has one value axis, so `rightYKeys` and `events` are ignored.
- `stackMode: "percent"` on `bar` or `area` stacks every series to 100%
  (it implies `stacked`). Tooltips still show the raw values.
- `curve: "linear" | "step" | "smooth"` on `line` or `area`; use `"step"` for
  values that change in jumps (plan tiers, prices).
- `donut: true` on `pie`.
- `brush: true` on `line`, `area` or `bar` adds a zoom slider for long ranges.
- `errorKeys: { "<yKey>": "<error column>" }` on `line` or `bar` draws ± error
  bars from that column. A percent stack plots shares, so it draws none.

Rows a chart cannot draw (a non-numeric scatter point, a zero or negative
treemap value, a Sankey row with a blank endpoint, or the smallest Sankey flow
that would close a loop) are left out and counted under the chart and in the
panel check; fix the SQL rather than accepting the note. When a waterfall has
more rows than the chart draws, its last bar is a subtotal of the drawn steps.
A treemap or sunburst opens a drill-down on click only when it has one level
keyed on `xKey`. Emailed reports show these seven types as their rows with a note, draw
horizontal bars upright, and draw percent stacks as plain stacks.

## Key-Date Event Markers

Key dates mark a launch, release, or product change on `line`, `area`, `bar`,
and `combo` charts with a date x-axis. Do not add a fake series or an extension
for this. They live in two places:

- **Key-date sets** hold moments that matter across charts, such as Launches or
  Product changes. A set belongs to the organization (to the user when there is
  no organization) and draws on every time chart of every dashboard. Read sets
  with `list-key-dates`, passing `dashboardId` for the ones a dashboard draws;
  add or edit a date with `save-key-date` (name the set
  with `setName` and it is created if missing); rename or create a set with
  `save-key-date-set`; remove with `delete-key-date` or `delete-key-date-set`.
  Prefer a set to copying one date into many panels.
- **Panel events** in `config.events` hold a date that matters to one chart
  only, in the same shape:

```json
"config": {
  "events": [
    { "date": "2026-10-14", "time": "00:01", "timeZone": "America/Los_Angeles", "label": "Product Hunt live" },
    { "date": "2026-10-14", "time": "12:00", "timeZone": "America/New_York", "label": "Launch posts on X, LinkedIn" }
  ]
}
```

A dashboard leaves sets off its charts with `config.annotations`, set through
`mutate-dashboard`'s `setDashboard({ annotations: { hiddenKeyDateSets: [setId, ...] } })`.
The list replaces the sets already hidden, so include those that stay hidden;
the hidden data notes are kept. In Edit mode, people do the same from the dashboard
header's Annotations menu, which also adds and edits key dates and sets.

- Each event is `{ date: "YYYY-MM-DD", label, time?: "HH:MM", timeZone?, color? }`;
  `color` accepts SVG-safe hex values: `#RGB`, `#RGBA`, `#RRGGBB`, or
  `#RRGGBBAA`. Numeric x-axis timestamps use Unix epoch milliseconds.
  multiple are allowed. `date` is the calendar date in the event's own zone.
  Give `time` when the moment matters (a launch hour); `timeZone` is an IANA
  zone and needs a `time`. Without a zone, the time is UTC.
- A badge sits on the x-axis at the date with a faint dashed guide line.
  Hovering the badge lists every event on that day with its time, shown in the
  event's own zone ("12:01 AM PT"). It adds no legend entry and does not change
  the series tooltip.
- Events on the same day share one badge; on an hourly axis each timed event
  sits in its own hour, and an event without a time sits on the first hour
  shown for its date.
- On a daily or coarser axis, a date missing from the data snaps to the nearest
  x value. On an hourly axis, an event without a time whose date has no hours
  shown is hidden. A date outside the visible range is hidden; a non-date
  x-axis shows nothing.
- A set's date that a panel also lists in `config.events` draws once.
- `mutate-dashboard` rejects malformed events and other chart types.
- Scheduled email reports draw key dates and panel events: the guide line,
  badge, and label text, including on combo charts. Labels sit in rows above the
  plot: same-day labels join, a long one wraps at words, and days that find no
  room are counted, not cut.
- A dashboard and its report emails draw the key dates of its owner's
  organization, minus the sets it hides, even for a viewer or reviewer in
  another organization. There `list-key-dates` returns `editable: false`,
  without member emails or, unless you can edit the dashboard, the hidden sets,
  and no sets at all when no chart there draws key dates: a date you save lands
  in your own organization's sets, not on that dashboard. For a Human Review
  preview, pass `list-key-dates` and `list-data-notes` the `dashboardId` and the
  same `reviewPreview` and `reviewOrgId` as `get-sql-dashboard`.

## Data Notes

A data note says the numbers on a chart are wrong or unusual for a stretch of
time: an incident (`kind: "incident"`) or a tracking problem (`kind: "data"`).
Use one instead of a key date whenever the point is "don't trust this range".
Notes belong to the organization, like key-date sets, and a dashboard draws
its owner organization's. Read them with `list-data-notes`, passing
`dashboardId` for the ones a dashboard draws; add or change one with
`save-data-note` (pass `id` to change only the fields given); remove with
`delete-data-note`.

- `matchEvents` lists the event names the problem affects. A note shows on every
  chart whose SQL filters on one of them: either side of `=` (in `WHERE` or
  `CASE WHEN`), an `IN (...)` item, or a simple `CASE event WHEN` value,
  matched exactly and case-sensitively; or a `LIKE` pattern (`ILIKE` in any
  case). A name the SQL only selects as a label, returns from `THEN`/`ELSE`,
  excludes (`!=`, `<>`, or a `NOT` over its comparison or parentheses), or
  writes in a comment does not count, and neither does `= ANY(ARRAY[...])` or
  `IN UNNEST([...])`. `unlessEvents` skips charts that also filter on the
  corrected event. Pin a note to specific charts with
  `panels: [{ dashboardId, panelId }]` when no event filter identifies them.
- `startDate` and `endDate` are `YYYY-MM-DD`. Leave out `endDate` while the
  problem is ongoing, and `startDate` when it has been wrong since before
  tracking began. Marking a note `status: "fixed"` needs an `endDate`; say what
  fixed it in `fix`. Pass `null` to clear a date or the fix.
- Time charts shade the note's range, with an edge only where it starts or ends
  inside the chart, and a hoverable title. Rows sorted by something other than
  date shade each run of the note's rows, never a row between them, under one
  title. Incidents are red; open data problems amber; fixed data problems grey.
  Other charts, and a time chart whose x values aren't dates, flag the note by
  the title and write it under the chart when its dates overlap the chart's
  time range: the panel's own range if it overrides the dashboard's. A chart
  whose SQL has no time range, or one the app can't read such as a quarter its
  SQL works out, does so while the note is ongoing or ended in the last 30 days.
- A dashboard hides a note on one chart with
  `setDashboard({ annotations: { hiddenDataNotes: [{ noteId, panelId }, ...] } })`,
  listing the notes already hidden that stay hidden; `hiddenKeyDateSets` is kept.
- In Edit mode, people add a note from a chart's menu ("Add data note", pinned
  to that chart) or the Annotations menu; a note's hover card offers Edit, Mark
  fixed, and Hide on this chart, and the chart's menu offers Hide for each of
  its notes.
  On a dashboard from another organization they can hide its notes and sets
  but not add or change them.
- Scheduled email reports shade the same ranges, title each note once in the
  label rows above the plot alongside key dates (a title with no room left is
  counted), and write each note's text under the chart.

## Adding A Marker

When someone asks to mark something on a chart, pick the kind from what a
reader should take away:

- A moment that explains a change (a launch, a release, a pricing change) is a
  key date. Call `list-key-dates` first and add it to the set it belongs in
  rather than starting a near-duplicate set. Give `time` and `timeZone` when
  the hour matters, as it does for launches. Use a panel's `config.events`
  only when the date matters to that one chart.
- A stretch where the numbers are wrong or unusual (an outage, an undercount, a
  tracking gap) is a data note. Take `matchEvents` from the event names the
  charts' SQL filters on (`get-sql-dashboard` with `panelIds`), not from how
  the person phrased it, and pin `panels` when no event name identifies the
  charts.

Pass the open dashboard's id as `dashboardId` to `save-key-date` or
`save-data-note`, and read the result's `dashboard` before replying. A note
lists the charts it is on in `shownOn`; a key date says only whether the
dashboard shows its set, in `setShown`. Neither promises a mark: a time chart
draws one only over the dates it plots. When `hint` says it shows on none, fix
the event names, or tell the person why. A `hint` with neither `shownOn` nor
`setShown` means the dashboard can't draw it at all (an Explorer dashboard, or
another organization's); it is still saved. A set or note the dashboard hides
is that dashboard's choice, so ask before showing it.

To explain a spike or dip, read `keyDateSets` and `dataNotes` from
`get-sql-dashboard` or `view-screen` first and cite what they say. They are the
organization's records, not part of the dashboard's saved config: a config
write needn't carry them and can't change them, though its `annotations` field
picks which ones this dashboard hides. If
`annotationsError` is there instead, say the markers could not be read rather
than that there are none. `omittedKeyDateSetCount` or `omittedDataNoteCount`
means the list was cut to fit, so read `list-key-dates` or `list-data-notes`
with `dashboardId` before saying a marker isn't there. `keyDatesHint` means no
chart on the dashboard draws key dates, so don't cite one there. A note's `panelIds` are the charts it is
on, but a time chart draws it only over the dates it plots (and, if its x
values aren't dates, only when they overlap its time range), so cite it for a change
only when the change falls within the note's dates. `editable: false` means
they are the owner organization's, so cite them but don't change them.

## Reusable Native Dashboard Patterns

The recent extension-backed dashboards in Builder Analytics cluster into a few
repeatable compositions. Prefer these native panels, with a real SQL or Data
Program result behind each one, when creating a replacement or a new dashboard:

| Pattern                          | Native composition                                                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Customer ROI / value realization | `metric` KPI cards, `line` or `area` trends, `table` detail, and `callout` or `section` panels for the business narrative            |
| Account engagement / outreach    | `metric` coverage and adoption cards, a daily `line` trend, `heatmap` or `table` segmentation, and `callout` alerts                  |
| GTM pipeline / cross-sell        | `funnel` for ordered stages, `metric` totals, `bar` or `line` trends, and a `table` for account-level follow-up                      |
| Win/loss analysis                | `section` groups with `metric`, `table`, `bar`, `callout`, and trend panels; use a Data Program for provider joins and evidence rows |

Panel `config.description` values and a callout row's `message` support inline
Markdown links. Use `[label](https://example.com)`; raw HTML is not rendered.

Funnel panels use `config.xKey` for the stage label and `config.yKey` for a
non-negative count or value. The renderer preserves the SQL row order, shows
each stage's share of the first stage, and shows the change from the previous
stage. Keep the intended stage order in SQL with `ORDER BY`.

When people can skip a stage or go around it (onboarding, setup flows), add
`config.funnelOutcomes` so a skip never reads as drop-off. It names result
columns of per-stage people counts, not shares: `completedKey` and `leftKey`
are required, `skippedKey` is optional, and `optionalKey` names a boolean
column that tags a stage Optional. `yKey` stays the people shown the stage, and
completed + skipped + left must not exceed it; the rest are "moved on without
either". Each bar then splits into those outcomes and the stage leads with the
share who left the app there. A missing column draws the usual warning; a
stage whose counts are not numbers or add up to more than shown draws a plain
bar, and the panel check reports it under `funnelOutcomes`.

To let people click a table row and see its numbers split by app (or another
column) in a side panel, add `config.breakdowns: [{ column: "app", label:
"App" }]` and put the column in the panel SQL inside `{{?breakdown}}…{{/breakdown}}`
blocks in both the select list and the GROUP BY, e.g. `SELECT role{{?breakdown}},
{{breakdown}}{{/breakdown}}, COUNT(*) AS people … GROUP BY role{{?breakdown}},
{{breakdown}}{{/breakdown}}`. The column must be a real column in scope at that
point of the SQL; when a CTE aggregates first, carry it through that CTE. A
normal load drops the blocks, so the panel costs nothing more until someone
opens a row; one capped breakdown query then serves every row on the same
filters. If the panel's rows already carry the column, no block is needed and
no query runs. For web, desktop or mobile, first-party events carry
`properties.client_platform` (`web`, `electron`, `mobile`); label `electron`
Desktop. Rows match their breakdown on every column that is not a number, so
give a numeric column that names rows (a week, a year, an ID) `format: "text"`
or `"date"` in `config.columns`; unformatted numbers count as measures. The
first `format: "number"` column is the group size that sorts, mutes and folds
groups, so make it a count such as people, not an average or a rate.
Breakdowns don't work on a pivoted table (`config.pivot`). The
open breakdown is in `view-screen` as `rowBreakdown`.

BigQuery and first-party metric tiles and line, area, bar, combo, pie and
funnel charts can declare `config.drilldown: { sql: "…" }`
to open records for a clicked point instead of aggregate rows. A metric tile
is one number, so its click sends an empty `{{drillX}}` and `{{drillSeries}}`:
write its template to return the records the number counts, filtered only by
the dashboard filters. Without a template, a tile click shows only the
tile's own query result. The template
receives the dashboard filters plus `{{drillX}}` (raw x-axis value) and
`{{drillSeries}}` (raw series key, or empty when absent), escaped for the source.
In declared BigQuery templates, variables must be inside ordinary quoted strings.
Lookup rejects variables in raw literals, identifiers or comments, variables
right after a string's backslash escape, and variables touching a quote other
than a triple-quoted string's own delimiters (an empty value could join the
quotes). Doubled quotes
(`''`) are refused too: GoogleSQL reads them as two literals, so escape quotes
with a backslash. Static raw regex literals are allowed.
Declared first-party templates follow the same position rules in PostgreSQL
syntax: variables go inside plain `'…'` strings (`''` escapes a quote),
never in `"…"` identifiers. Lookup also refuses `E`, `U&`, `B`, `X` and `N`
strings, a prefix touching its quote (write `DATE '2026-10-01'`), `$`,
backticks or `#` outside strings, and nested block comments.
Declared record templates do not support `{{?variable}}…{{/variable}}`
blocks, which could assemble new literal contexts after validation. Use SQL
`CASE` expressions with ordinary variables for optional filters.

**A point with no x value needs `{{drillXIsNull}}`.** A row whose x is null
plots at a "No value" tick, and a click on it sends `{{drillX}}` as an empty
string, the same as a row whose x is `''`. `{{drillXIsNull}}` is `'true'` for
that click and `'false'` for every other, so match both:
`(country = '{{drillX}}' OR ('{{drillXIsNull}}' = 'true' AND country IS NULL))`.
When the column isn't a string, such as a `DATE`, the database reads an empty
`{{drillX}}` as an invalid date and fails the query, even where the `OR`
doesn't need it, so compare with `CAST(NULLIF('{{drillX}}', '') AS DATE)`
instead. A template that doesn't use
`{{drillXIsNull}}` opens the chart's aggregate rows for a "No value" click,
not records.

**Record templates can't use `:list` variables.** With nothing selected,
`{{appFilter:list}}` renders as the bare name `__empty_list_filter__`. BigQuery
and PostgreSQL reject that name even inside a `CASE` branch that never runs, so
`IN ({{appFilter:list}})` fails every click until someone picks a value. Under
an `all` option, such as the first-party app filter's default, it renders as
`'all'` and matches no rows. Match the comma-joined scalar instead, and treat
both an empty value and `all` as every app. In BigQuery:
`('{{appFilter}}' IN ('', 'all') OR app IN UNNEST(SPLIT('{{appFilter}}', ',')))`.
In first-party SQL, which can also run on BigQuery:
`('{{appFilter}}' IN ('', 'all') OR STRPOS(',' || '{{appFilter}}' || ',', ',' || app || ',') > 0)`.
An agent dashboard write that adds or changes a template with a `:list`
variable is refused with these patterns, and one with a `{{?…}}` block is
refused with the `CASE` advice above. A template saved earlier with `:list`
fails every click, even with values selected, until it is rewritten to one of
these patterns. The other rules
above are checked only when someone clicks, and a failed click shows just
"Couldn't load records".

A record template can return `COUNT(*) OVER () AS total_matching` alongside a bounded
record list such as `LIMIT 500`; the dialog hides that count column and reports
truncation. Without a valid count, the total and export completeness remain
unknown. Provider partial results also have unknown totals, even if a count is
present. The declared SQL runs only when a point is opened and reuses a
completed result for the same account, source, SQL and dashboard scope.
The dialog requests the `panel-drilldown` operation with a fixed 50 GiB server
byte cap; measure its scan before enabling it, since a row limit does not reduce
scanned bytes. This is an interaction budget, not a restriction on the SQL an
authenticated user can submit to the normal query operation under its source
budget.
Without a declaration, supported first-party catalog panels retain their
record templates and other charts open their aggregate rows. Normal panel SQL
is unchanged by this declaration.

When a dashboard is being migrated from an extension, create a new v2 copy,
bind its panels to the real provider schema or Data Programs, and compare it
with the original before retiring the extension-backed version. Do not invent
customer-specific SQL, provider joins, cached rows, or extension ids in a
catalog template. Existing dashboards remain readable while the native
replacement is validated. Bespoke interaction flows, arbitrary layouts, and
visualizations outside these contracts may remain Custom Blocks.

## Sigma workbook import

The dashboard menu opens the Sigma import flow: a searchable table of every
workbook the user can see in Sigma, with the owner of each migrated one and a
Migrate button on the rest. Imports remain disabled for elements whose source project
Analytics cannot verify: Sigma's connection API reports provider type and
metadata but does not expose a BigQuery project identifier. Do not call
`migrate-sigma-workbook` for an unverified source or treat an Analytics
BigQuery credential as proof that it targets Sigma's project. Users can list
workbooks with `list-sigma-workbooks` and inspect one with
`inspect-sigma-workbook`. The feature is controlled by
`analytics.sigma-dashboard-migration` and requires a Sigma connection granted
to Analytics.

Use an existing Dispatch Sigma connection when it is granted to Analytics; the
import flow discovers accessible connections without copying their Vault
values. Any workspace member can connect a personal Sigma account with OAuth
from the importer and choose the account's documented API region. OAuth tokens
and the connection stay scoped to that user. If direct setup is needed, an
organization owner or admin can still enter Sigma client credentials in the
Analytics dialog. Analytics saves those values under Analytics-specific
encrypted organization secrets and links them to an Analytics-only connection.
Credential values must never pass through agent chat, action arguments, logs,
source, or screenshots.

Each Sigma workbook migrates to at most one Analytics dashboard per
organization. `list-sigma-workbooks` reads migration status only for workbooks
the caller's Sigma connection returns, so status follows Sigma access. For a
migrated workbook it returns the dashboard id, link, and owner email and
display name to every org member, and the title and `canOpen: true` only when the caller can open
the dashboard. Point users at that dashboard, or its owner for access, instead
of importing again. Anyone whose Sigma login can open a workbook may retry its
failed import or take over an import stuck for ten minutes; only the person who
migrated a workbook may re-import it.

If Sigma adds verifiable source mapping in the future, the planned import will
create a private snapshot in the user's personal `Sigma` folder. Other source
types and unsupported elements will become review callouts. Preserve migration
warnings and never describe a future result as parity-complete or automatically
synchronized. Sigma's workbook-code API is public Beta and can omit unsupported
workbook features before inspection receives the response.

The source tree ships four provider-free v2 manifests in
`server/lib/native-v2-dashboards.ts`: Customer ROI, Account Engagement,
Cross-sell, and Win / Loss. They intentionally contain no customer names,
provider ids, SQL, cached rows, or guessed joins. After deployment, an
organization owner or admin provisions them with `ensure-native-v2-dashboards`
by supplying one real Data Program per binding key. The action validates the
stored program output contract, shares the programs with the organization,
and installs the read-only `builtin-<template>` built-ins (see Built-in
Dashboards). It never touches the extension-backed originals. Do not add these
to the root demo bootstrap or silently auto-bind them to guessed provider
schemas.

## Custom Blocks

A Custom Block is a sandboxed extension embedded as a `chartType: "extension"`
panel (`config.extensionId`). It is the exception, not the default: native panels
and Data Programs come first, and dual-axis charts are native (`config.rightYKeys`).
Read `custom-blocks` before creating, embedding, cloning, or repairing one.

## Config Shape

```jsonc
{
  "name": "Weekly Metrics",
  "description": "Core product and acquisition metrics",
  // Default grid columns for panels before any section. 1–6, default 2.
  // The grid is always 1 column on small screens and expands at `md:`.
  "columns": 3,
  "filters": [
    {
      "id": "date",
      "type": "date-range",
      "label": "Date Range",
      "default": "30d",
    },
  ],
  "variables": {
    "EVENTS": "`my_project.analytics.events`",
  },
  "panels": [
    // 3 metric cards sit side-by-side at md+ thanks to the dashboard's "columns": 3.
    {
      "id": "kpi-clicks",
      "title": "Clicks",
      "source": "first-party",
      "chartType": "metric",
      "width": 1,
      "config": { "timeScope": "dashboard" },
      "sql": "SELECT COUNT(*) AS value FROM analytics_events WHERE event_name = 'click' AND event_date >= '{{dateStart}}' AND event_date < '{{dateEnd}}'",
    },
    {
      "id": "kpi-signups",
      "title": "Signups",
      "source": "first-party",
      "chartType": "metric",
      "width": 1,
      "config": { "timeScope": "dashboard" },
      "sql": "SELECT COUNT(*) AS value FROM analytics_events WHERE event_name = 'signup' AND event_date >= '{{dateStart}}' AND event_date < '{{dateEnd}}'",
    },
    {
      "id": "kpi-active",
      "title": "Active users",
      "source": "first-party",
      "chartType": "metric",
      "width": 1,
      "config": { "timeScope": "dashboard" },
      "sql": "SELECT COUNT(DISTINCT user_id) AS value FROM analytics_events WHERE event_date >= '{{dateStart}}' AND event_date < '{{dateEnd}}'",
    },
    // Section header switches the grid to 2 columns for the panels below it.
    {
      "id": "trends",
      "title": "Trends",
      "chartType": "section",
      "width": 1,
      "columns": 2,
    },
    {
      "id": "events",
      "title": "Events",
      "source": "first-party",
      "chartType": "line",
      "width": 2,
      "config": { "timeScope": "dashboard" },
      "sql": "SELECT event_date AS date, COUNT(*) AS value FROM analytics_events WHERE event_date >= '{{dateStart}}' AND event_date < '{{dateEnd}}' GROUP BY 1 ORDER BY 1",
    },
  ],
}
```

## Value Formats

Metric tiles, chart axes and tooltips take `config.yFormatter` (and
`rightYFormatter`): `"number"`, `"currency"`, `"percent"`, or `"duration"`.
Table columns take `config.columns[].format`: `"number"`, `"currency"`,
`"percent"`, `"delta"`, `"date"`, `"link"`, `"text"`, or `"duration"`.

To color table cells by value, set `config.columns[].conditionalFormat`:

- `scale`: `"higher-is-better"` or `"lower-is-better"` tints numbers green to
  red across the column's lowest-to-highest range; the middle stays plain.
- `rules`: `[{ op, value, tone }]`, first match wins and beats the scale.
  Only the first 20 rules apply, and a text `value` is at most 200 characters.
  `op` is `>`, `>=`, `<`, `<=`, `=`, or `!=`; `tone` is `"positive"`,
  `"negative"`, or `"warning"`. Comparisons use the value the query
  returned, not the displayed one: a `"percent"` column holding `0.12` needs
  a threshold of `0.1`, not `10`. With a text `value`, `=` and `!=` match
  the text exactly, such as a status or an id; use a number to compare numbers.

For example, `{ "key": "margin", "format": "percent", "conditionalFormat":
{ "rules": [{ "op": "<", "value": 0, "tone": "negative" }] } }`. Editors can
also set a scale from the column header's right-click menu.

For subtotals or a totals row, or a "pivot with subtotals", compute them in
SQL with `GROUP BY ROLLUP` on BigQuery, Postgres, or first-party sources. Then
set `config.subtotalKey` to a column holding each row's level: the sum of
`GROUPING()` over the rolled-up columns, so 0 is a detail row and the highest
level is the grand total. Order the rows so each subtotal follows its group.
The table hides that column, labels a subtotal's first rolled-up column
"Total", draws subtotal rows in bold, leaves them out of color scales, and
turns off header sorting so totals stay under their groups:

```sql
SELECT region, product, SUM(revenue) AS revenue,
  GROUPING(region) + GROUPING(product) AS subtotal_level
FROM orders
GROUP BY ROLLUP(region, product)
ORDER BY region NULLS LAST, subtotal_level, product NULLS LAST
```

with `config: { "subtotalKey": "subtotal_level" }`. The table takes a
subtotal's first empty cell for its label, so give a rolled-up column that
can hold a real NULL a stand-in: use `COALESCE(region, '(none)')` in the
select list, `ROLLUP(...)`, and `GROUPING(...)` alike. Coalescing only in the
select list would turn the rollup's own NULLs into `(none)` too. Totals only
make sense for measures that add up: roll up `SUM` and `COUNT`, and
recompute a ratio from summed parts rather than averaging rows. Sources without SQL, such as GA4 and
dbt metrics, have no rollup; say so rather than summing rows by hand.

For a time span (time to merge, CI run time, session length), return a number
of **seconds** and use `"duration"`. It shows "45 sec", "16 min", "7.4 hours"
or "3.1 days", a table sorts it by the number, and an empty cell shows "–".
Don't turn durations into text such as "16 min" in SQL or a Data Program: text
sorts "16 min" before "2 min".

## Metric Tile Comparisons

A metric tile can show its change from the period before: a chip such as
"↘ 71%" or "↗ 5.1 hours" and "vs the 7 days before", with the previous value
in the hover text. Set `config.comparison` and return the previous value in
each row:

```sql
SELECT 170 AS value, 588 AS previous_value, 'the 7 days before' AS period
```

- `previousKey` names the previous-value column (default `previous_value`).
  No previous value in a row means no comparison.
- `periodKey` names the column that says which period that was (default
  `period`); `label` names it when the rows don't.
- `better` is `"higher"` (the default), `"lower"` (time to merge, failures) or
  `"neither"`. It colors the change green or red, so a slower merge time shows
  red.

Percent tiles show the change in points, duration tiles as a duration, and a
previous value of 0 as the change itself.

## Filters And Variables

`filters[]` defines dashboard-wide controls. Filter values are available in panel SQL through `{{var}}` interpolation. Date ranges emit `{{<id>Start}}` and `{{<id>End}}`.

For dashboard-time-bound first-party SQL, use `config.timeScope: "dashboard"`
and a predicate that consumes the declared filter, such as
`event_date >= '{{dateStart}}' AND event_date < '{{dateEnd}}'`. A
`{{timeRange}}` token must have a matching select filter and SQL branches for
its options; date variables must have a matching date-range filter. The server
rejects unbound first-party SQL during dashboard validation.

**Traffic.** `traffic_environment` is a reserved filter id for first-party panels, with the values `all`, `production` and `beta` (beta includes PR previews and local runs). It never appears in panel SQL; reads apply it through the query scope, so don't add a hostname condition for it. A dashboard created by `compose-dashboard` or by `update-dashboard` with a new id starts with it set to `production`; a duplicate keeps its source's value, and one from folder sync, a Sigma migration or a template clone starts without it. One saved without it shows the menu on `all` until someone saves a default view with another value. A report saved without `f_traffic_environment` reads all traffic whatever the dashboard shows; set it in the report's `filters` to switch. Save verification reads all traffic unless `filters` names one, and refuses a first-party panel the dashboard's default traffic can't load, such as a rollup with no start date. Alerts always read all traffic. `get-traffic-counts` reports the events counted as production only because they have no host and no recognized environment.

**Filter ids must be unique.** Two filters with the same `id` collide on the same URL param, so changing one visibly updates the other in the UI. The dashboard save endpoint rejects duplicates with a 400.

**Use `type: "date-range"` for paired start/end dates.** Don't add two `type: "date"` filters labeled "Start" and "End" — even with distinct ids, that ships the wrong UX. A single date-range filter renders as the "from … to …" pair and exposes both halves to SQL via `{{<id>Start}}` / `{{<id>End}}`.

Use `variables` for shared constants such as table refs or project IDs. Identifier-like variables can be used bare (`FROM {{EVENTS}}`); string values should be inside SQL string literals (`'{{author}}'`).

Use conditional blocks for optional filters:

```sql
{{?country}}AND country = '{{country}}'{{/country}}
```

**Use `type: "multi-select"` for a pick list where several options can apply at once.** Give it `options` like a `select`. Its value is the selected option values joined by commas. Interpolate it as `IN ({{<id>:list}})`, which expands to one quoted literal per selected value, and wrap the clause in a conditional so an empty selection drops the filter:

```sql
{{?plan}}AND plan IN ({{plan:list}}){{/plan}}
```

An unwrapped `{{<id>:list}}` with no selection fails the query on purpose. Option values must not contain commas. Drill-down record templates can't use `:list` or `{{?…}}` blocks; match the comma-joined value as `config.drilldown` above describes.

To offer a named group of values, give the multi-select `presets`, such as `"presets": [{ "label": "Launch apps", "values": ["clips", "slides", "design"] }]`. Each preset shows as a button beside Select all in the dropdown, and picking it replaces only that filter's selection, so the other filters keep their values. Every value must be one of the filter's options. Use a preset rather than a saved view when the user wants a shortcut for one filter: a saved view replaces every filter. In Edit mode, people manage presets themselves at the bottom of the dropdown: checking two or more values that no preset matches offers Save as group, which appends the same `presets` entry, and a selection that matches a preset offers Rename group and Delete group for that entry. Treat a preset you did not write as someone's saved choice and keep it unless asked.

Filters auto-apply on change — there is no Apply button. Each filter change writes to the URL and re-runs the affected panels. Other filters are preserved (the URL update is functional, not destructive). If you see a filter "reset" itself when another filter changes, look for a duplicate `id` first.

**Reset filters** in the filter bar returns to the saved view that is open: the one named by `view`, which filter edits keep. With no view open, it returns to what a fresh load shows: the default saved view when the dashboard has one, otherwise each filter's own `default`. It shows only while a filter's resolved value differs from that target, so `f_timeRange=30d` on a 30d-default filter counts as reset. To reset for the user with `set-search-params`, set the target view's params and `view=<id>`, or, when there is no target view, remove every `f_` param and `view`.

Filter changes are personal: they live in the URL and in the user's own `dashboard-filters:<id>` pref, never in the dashboard. While a filter differs from the Reset target, the bar says "Only you see these filters", and people who can edit the dashboard get Save view on hover. To share filters, save a view (shared with everyone who can open the dashboard) or send the link. The pref also remembers the open `view`, so a dashboard with no default view reopens on it, as long as that view still exists. A default view still wins over the pref on a fresh load.

## Modifying A Dashboard

For existing dashboard edits, default to `mutate-dashboard`. It gives the
agent a typed mutation API without exposing arbitrary JavaScript execution.
Pass structured `operations` for normal agent calls; keep the legacy `code`
form for short layout/config edits only. Large SQL payloads belong in the
server-side first-party metric catalog, not in a prompt argument.
The server parses only documented `dashboard.*` method calls, applies the
resulting operations in memory, validates the final dashboard config, writes
SQL once, syncs collab, and returns a compact result with a `verified` flag.

Arguments must be JSON-compatible literals, so quote object keys. Variables,
imports, loops, functions, templates, network, filesystem, DB access, and
calling other actions from the script are not available.

The complete typed API (`dashboard.*`, panel selections, `PanelPatch`,
`PanelInput`, `PanelFilter`) is returned by `mutate-dashboard` called with only
`returnTypes: true`. Subjects: `dashboard.set`, `setFilterDefault`, `panel`,
`panels`, `panelsMatching`, `section`, `insertPanel`. Selection methods:
`moveToTop`, `moveToBottom`, `moveBefore`, `moveAfter`, `moveToIndex`,
`moveNextTo`, `moveToRow`, `remove`, `set`, `setTitle`, `setSql`, `setWidth`,
`setHeight`, `clearHeight`, `setConfig`, `setConfigPath`, `duplicate`. Inserted and duplicated panels take
one chained placement: `atTop`, `atBottom`, `before`, `after`, `atIndex`,
`nextTo`, `atRow`, `atRowStart`, `atRowEnd`. Panel `config` holds renderer
options (`xKey`, `yKey`, `columns`, formatters); `sql`, `chartType`, `source`,
`title`, `width`, and `height` are panel fields set with `setSql` or `set`.

Examples:

```ts
dashboard.panels(["dau-over-time", "wau-over-time"]).moveToTop();
dashboard
  .panel("recurring-users-by-template")
  .duplicate("recurring-users-by-template-bar", {
    title: "Recurring Signed-In Users by Template (Bar)",
    chartType: "bar",
  })
  .nextTo("recurring-users-by-template");
dashboard.setFilterDefault("emailFilter", "exclude_builder");
dashboard.panel("top-referrers").setTitle("Top Referrers by Domain");
dashboard.panel("retention").set({
  width: 2,
  height: 2,
  config: { description: "Updated definition." },
});
dashboard.panelsMatching({ source: "first-party" }).setWidth(2);
dashboard.panel("retention").setHeight(2);
dashboard.panel("retention").clearHeight(); // return to content-based height
dashboard
  .panelsMatching({ titleIncludes: "Revenue" })
  .setConfigPath("yAxis.format", "currency");
dashboard.panelsMatching({ titleIncludes: "Signed-In" }).moveToTop();
dashboard
  .section("retention-activity-section")
  .append(["repeat-users", "retention-over-time"]);
dashboard
  .insertPanel({
    id: "new-kpi",
    title: "New KPI",
    source: "first-party",
    chartType: "metric",
    width: 1,
    config: { timeScope: "dashboard" },
    // Assumes filters includes { id: "date", type: "date-range", default: "30d" }.
    sql: "SELECT COUNT(*) AS value FROM analytics_events WHERE event_date >= '{{dateStart}}' AND event_date < '{{dateEnd}}'",
  })
  .atTop();
```

Native tool call:

```json
{
  "dashboardId": "weekly-metrics",
  "code": "dashboard.panels([\"dau-over-time\",\"wau-over-time\"]).moveToTop();"
}
```

Use `update-dashboard` only for new full-config saves, UI full-config saves, or
when the user specifically requests low-level JSON-pointer edits. Every `ops`
call must send `expectedUpdatedAt` (the `updatedAt` from `get-sql-dashboard`):
array-index pointers go stale when the dashboard changes, so without it the call
is refused and nothing is saved.

`get-sql-dashboard` is compact by default: per-panel summaries (ids, titles,
chart types, sources, `bindings` — the config keys that name result columns —
`sqlChars`, `sqlHash`, `configKeys`), layout groups, `layout.panelOrder`,
`layout.firstPanelIds`, and a `revision`. Pass `panelIds: ["panel-id"]` to get the
full SQL and config of just those panels in `panelDetails`; ids that do not exist
come back in `missingPanelIds`. `includeConfig: true` returns every panel's SQL
and config, but past ~12k characters it returns the compact summaries with
`truncated: true` and `omittedPanelIds` instead, so name the panels you need with
`panelIds`.

After a mutation, navigate to the dashboard if the user is elsewhere. The app syncs through the framework's polling/query invalidation path.

### Reordering Panels

For simple "move this chart/section" requests, prefer `mutate-dashboard` with
structured operations. The short script form is also supported for one compact
move:

```json
{
  "dashboardId": "weekly-metrics",
  "code": "dashboard.panels([\"dau-over-time\",\"wau-over-time\"]).moveToTop();"
}
```

Do not do index arithmetic with `/panels/<index>` unless the user specifically
asks for a low-level JSON-pointer edit. Use `moveBefore`, `moveAfter`,
`moveToTop`, `moveToBottom`, or `moveToIndex` against panel ids instead.

For visible placement requests like "second row" or "next to return rates", use
row-aware placement: `dashboard.insertPanel({...}).nextTo("retention-over-time")`,
`.atRow(2)`, or `dashboard.panel("panel-a").moveNextTo("panel-b")`. These keep
panels in the intended rendered row and rebalance the widths of the row the
panel joins and the row it leaves. A row that needs another column widens its
section and rebalances every row there; above the first section it widens the
dashboard, and sections without their own column count are pinned to the one
they had. Other panels keep their widths unless that would merge their row into
the next one. The op's `commandLog` entry names every width or column count it
changed. In
`operations`, `movePanels`, `insertPanel`, and `duplicatePanel` take the same
placement as fields: `position`, `index`, `beforePanelId`, `afterPanelId`,
`nextToPanelId` (same visible row, after that panel), or `rowNumber` (1-based
visible row) with `rowPosition` `start` or `end` (default `end`).

`get-sql-dashboard` returns `layout.panelOrder`, `layout.firstPanelIds`, and
row/group summaries. Use `layout.groups[].rows[].rowNumber/panelIds` to read
where panels sit instead of counting positions from memory. Layout says nothing
about whether a chart renders: the `mutate-dashboard` verification result and
`inspect-dashboard-panel` are the proof.

### Existing Dashboard Edits

When the user asks to change an existing panel on the open dashboard:

1. Read only that panel: `get-sql-dashboard` with `panelIds: ["<panel-id>"]`.
   The compact `bindings` of every panel show which result columns its chart is
   bound to. The open dashboard and selected panel are in `<current-screen>`.
2. Call `mutate-dashboard` once with every change in `operations`. Use panel
   ids, not shifted array indexes. The short `code` form is only for compact
   layout/config edits; do not stream a large multi-panel SQL script.
3. Read the verification result before saying anything about the chart.
   `verified` is always `true` or `false`. `verified: true` means every panel
   the edit touched renders; with `noRenderAffected: true` the edit changed no
   chart (a title, width, or move), nothing needed to run, and it is done.
   `verified: false` means the edit saved but a panel is not confirmed: each
   `unverified[]` entry says why and `nextStep` says what to call. On
   `verified: false`, an error, or the user saying the change is not visible,
   call `inspect-dashboard-panel` for that panel, fix what it reports, and
   verify again. Never describe a visible change you have not verified.
   An edit that changes a panel's query also returns `cost`: what one refresh
   of the changed panels scans and costs at the default filters, and per month
   for the dashboard's email reports. The summary repeats it; when it says the
   cost is over a threshold, tell the user the number.
   `update-dashboard`, `compose-dashboard`, and `restore-dashboard-revision`
   return the same fields. Editing a dashboard you can only view fails with
   `dashboard_forbidden` before any SQL runs.

For SQL-only panel edits, use `dashboard.panel("id").setSql("...")`. If the
metric semantics changed, also update the visible definition with
`setConfigPath("description", "...")` or `set({ "description": "..." })`. If
the title, source, chart type, width, or config shape changes together, put them
in the same `set({...})` call.

### Reading Panel State

- "No data" means the panel's resolved SQL returned zero rows: dashboard
  filters or `{{timeRange}}` bounds, a stale `config.pivot`, or a rewritten query
  that no longer returns the columns the config names.
- A banner reading "Ignored missing result columns" means `config` names a
  column (`xKey`, `yKey`, `yKeys`, `rightYKeys`, `barKeys`, or a table
  `columns[].key`) the query does not return. A missing banner is not proof the
  chart shows what you intended.
- Only columns listed in `config.yKeys` (or `yKey`) are plotted; an extra SQL
  column the config does not name never appears.
- `config.pivot` (`{ xKey, seriesKey, valueKey }`) reshapes long-format rows into
  one series per `seriesKey` value and drops every other column. If the query now
  returns wide-format rows, remove `pivot` or the panel shows "No data".
- A stacked bar or area chart draws its largest series at the bottom and an
  "Other"/"unknown" bucket on top; the legend and tooltip use the same order.
  To fix the order, list series values in `config.pivot.seriesOrder` (they go
  first, the rest follow by size) or list `config.yKeys` for wide rows.
- `config.colors` is matched to series in `config.pivot.seriesOrder` order, then
  result order, never by stack position. When colors carry meaning (green for
  positive), list those series in `seriesOrder` so row order cannot swap them.
- To split a chart by Agent-Native app, pivot by a column named `template` or
  `app` that holds the lowercase app key. Then each app (`mail`, `slides`, ...)
  takes its fixed color from `shared/tokens/app-series-colors.ts`, on every
  dashboard and in emailed reports, and the chart's other series (`unknown`,
  `docs`) are muted. Leave `config.colors` off such panels, or it replaces
  those colors.
- A chart draws at most 400 points and says so under the chart. Line, area,
  combo and heatmap charts keep their last rows, and bar charts their first;
  over dates in date order (`YYYY-MM-DD`, `YYYYMMDD`, `Sep 30, 2026`, weeks, quarters) both
  keep the newest. Aggregate or limit the SQL instead of returning more.
- Config keys the renderer does not honor are ignored. `mutate-dashboard`
  rejects them on the panels you change and lists the honored keys; read that
  error instead of retrying the same key.

### Rolling Averages And Trend Lines

There is no native rolling or moving-average option. Add a window-function column
to the panel SQL, for example
`AVG(value) OVER (ORDER BY week ROWS BETWEEN 3 PRECEDING AND CURRENT ROW) AS value_4wk_avg`,
and list it in `config.yKeys`. For bars plus a line, use `chartType: "combo"`
with `config.barKeys` naming the bar series; the other `yKeys` draw as lines.
With `config.pivot` set, extra columns are dropped, so remove `pivot` or emit the
average as an extra series row.

### First-Party User Metrics

For first-party `/track` events, be precise about identity:

| Metric intent                                | Identity expression                                                                                                                                                                |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account users, DAU, WAU, retention, cohorts  | `NULLIF(user_id, '')` plus `NULLIF(user_id, '') IS NOT NULL`, but only on events that actually represent the activity being measured                                               |
| Signed-in visitor activity                   | `event_name = 'session status' AND signed_in = 'true'` keyed by `COALESCE(NULLIF(user_id, ''), NULLIF(anonymous_id, ''))`, labeled as signed-in visitors rather than account users |
| Public traffic, visitors, clip/share viewers | `COALESCE(NULLIF(user_id, ''), NULLIF(anonymous_id, ''))`                                                                                                                          |

Do not call anonymous visitors "users" in dashboard labels or descriptions.
When a user asks for DAU, WAU, retention, repeat users, or account cohorts,
exclude logged-out traffic unless they explicitly ask for visitor metrics. If
the active/session events do not include account identity, do not substitute
signup or identify events and call that DAU/WAU. Either update instrumentation to
send account identity on active events, or label the dashboard metric as
signed-in visitor activity.

For template/app activity metrics, exclude `docs` from DAU, WAU, retention, and
repeat-user panels. A docs event may carry `signed_in = true` from shared auth
state or tracker context, but docs traffic is not app usage and should not appear
as an app/template series. Use a minimum cohort-size threshold for retention
rates so one or two identities cannot create misleading 100% or 0% spikes.

## Built-in Dashboards

Dashboards that ship with the app are built-ins: served from code, read-only,
and updated whenever Analytics ships. `get-sql-dashboard` marks one with
`builtin: { id, version }` and `canEdit: false`, and `list-sql-dashboards`
with `builtin: true`. They are the Node Exporter demo
(`builtin-demo-node-exporter`, listed for everyone until they delete it), the
native v2 patterns (`builtin-<template>`, listed once
`ensure-native-v2-dashboards` installs them for the org), Risk Meeting
(`builtin-risk-meeting`, installed for whoever runs
`ensure-risk-meeting-dashboard`), and the seed dashboards at their seed ids
(`agent-native-templates-first-party`, `skills-cli-funnel`,
`google-analytics`, `node-exporter-full`). An install records only its inputs
(bindings, program ids) in the `analytics-builtin-dashboards` setting, never a
dashboard row.

To change a built-in, call `duplicate-dashboard` and edit the copy; saving at a
built-in's id fails with `builtin_dashboard_read_only`. Don't add a built-in by
writing a row from an ensure action or on app load: that copy stops updating
the day it's written, which is the problem built-ins exist to solve.

Before built-ins, installs wrote per-user or per-org copies
(`demo-node-exporter-<hash>`, `native-<template>-<hash>`, `risk-meeting`).
The deploy pass in `server/lib/builtin-dashboard-pass.ts` (run by
`migrate-production`) hides a copy only when its config still matches what
ships and nobody has shared, viewed-and-saved, subscribed to, noted,
certified, filed, archived or hidden it, and records every copy it checks in
`analytics_builtin_dashboard_checks`. A hidden copy's id opens the built-in;
every other copy stays an ordinary dashboard. `scripts/_builtin-dashboards.ts`
takes `--dry-run` for counts and `--restore` to unhide everything it hid.

## Building Large First-Party Dashboards (compose-dashboard)

For a **first-party analytics** dashboard, prefer `compose-dashboard` over hand-authoring a big `update-dashboard` config. You name the metrics; the SERVER expands each into a full, validated panel (SQL + chart config) from the shipped metric catalog and saves them in ONE atomic call. This avoids the failure mode where the agent must stream a giant multi-panel `update-dashboard` argument inside the ~40s budget — that big tool-call can't be resumed mid-stream and is all-or-nothing on validation, so the agent thrashes (repeated update-dashboard + tool-search, never landing).

- **Never hand-author large first-party configs panel-by-panel.** Call `compose-dashboard` with the metric keys instead.
- Unknown metric keys are skipped and reported in `unknownMetrics` (not fatal). Each panel's SQL is validated independently — valid panels save, invalid ones are reported in `invalidMetrics`.
- By default (no `overwrite`), composing into an existing dashboard APPENDS the new panels and skips ids already present. `overwrite: true` replaces the whole config.
- Set `refreshExisting: true` when refreshing a catalog-backed dashboard. Matching metric panels are replaced in place, unrelated panels and layout order are preserved, and the server returns `refreshedExistingIds`.
- Each metric accepts an optional per-metric `window` of `'30d' | '90d' | 'all'` (only affects windowed virality/time metrics) and `title` / `chartType` / `width` overrides. Request `'all'` only when the user asks for all-time coverage, and describe it as full available history.
- Returns `{ saved, dashboardId, panelCount, createdMetrics, refreshedExistingIds, unknownMetrics, invalidMetrics, skippedExistingIds }` — report `saved: true`, `panelCount`, and any invalid/unknown metrics as proof-of-done.

Available metric keys: `total-signups`, `signups-over-time`, `signups-by-template`, `sessions-by-app`, `sessions-over-time`, `replay-sessions`, `replay-chunks-over-time`, `recent-replay-sessions`, `signed-in-vs-anon`, `total-template-clicks`, `total-demo-clicks`, `total-cli-copies`, `template-interest-over-time`, `clicks-by-template`, `demo-clicks-by-template`, `cli-copies-by-template`, `cli-copies-over-time`, `pageviews-over-time`, `top-referrer-domains`, `referred-signups-30d`, `viral-signup-share-30d`, `clip-share-signups-30d`, `signups-by-referral-source`, `referred-signups-over-time`, `top-referrers`, `share-funnel-30d`, `viral-participation-rate-90d`, `viral-coefficient-90d`, `activated-referrers-90d`.

```bash
# Build a large first-party dashboard in ONE call (server generates the panels)
pnpm action compose-dashboard --dashboardId first-party-overview --title "First-Party Overview" \
  --metrics '["total-signups","signups-over-time","signups-by-template","sessions-by-app","viral-coefficient-90d","top-referrers","share-funnel-30d"]'
```

## Reliable Bulk Edits

Hosted agent runs have a **~40s budget**. Many sequential `update-dashboard` calls (one per panel, plus schema-discovery calls) will blow that budget and leave the dashboard in a partial state — earlier inserts looked like they succeeded (✓), but nothing actually persisted. Avoid this:

- **For a large first-party dashboard, use `compose-dashboard`** (see the section above): name the metrics, the server generates the panels in one call. Do not hand-author the big config.
- **Batch ALL edits into ONE `mutate-dashboard` call.** Structured operations can move,
  insert, remove, duplicate, and update many panels. Never loop dashboard edit
  actions panel-by-panel.
  - To bulk edit existing panels, use selectors:
    `dashboard.panelsMatching({"source":"first-party"}).setWidth(2);`
  - To make nested config edits, use
    `setConfigPath("yAxis.format", "percent")` instead of resending/clobbering
    the whole nested object.
- **Read the verification result and report it.** `mutate-dashboard` returns
  `verified`, `panelCount`, `appliedOps`, `panelOrder`, `firstPanelIds`,
  `changedPanelIds`, `commandLog`, and a `summary` string. The tool's own echo is
  not proof the chart renders: only `verified: true` is (with
  `noRenderAffected: true` no chart changed). On `verified: false`, follow
  `nextStep` and call `inspect-dashboard-panel` for the changed panels.
- After any timeout, read the dashboard back with `get-sql-dashboard` before reporting success or retrying.

```bash
# Add or edit several panels in ONE atomic call (never one call per panel)
pnpm action mutate-dashboard --dashboardId weekly-metrics \
  --code 'dashboard.panelsMatching({"source":"first-party"}).setWidth(2);'

```

## Archiving vs deleting

Dashboards have a soft-delete state. The default user-facing destructive action is **Archive** (recoverable). Hard delete still exists, but lives behind a "Delete permanently" confirm in both the page header and the sidebar dropdown — and in the agent surface, behind the older `delete-dashboard` action. Archived rows stay in the `dashboards` table with `archived_at` set, are hidden from the default sidebar list, and remain accessible by id (so deep links in chat history keep working) until explicitly purged.

```bash
# Archive
pnpm action archive-dashboard --id weekly-metrics
# Restore
pnpm action archive-dashboard --id weekly-metrics --archived false
```

Default the agent to archive when the user says "delete" / "remove" / "get rid of" a dashboard. Reach for hard delete only when the user explicitly says "permanently", "for good", or similar. List queries default to active rows only — use `?archived=1` on `/api/sql-dashboards` (or the `archived: 'all' | 'archived' | 'active'` option on `listDashboards`) to see archived rows.

## Sharing

Dashboards are private by default. Use the framework sharing actions:

```bash
pnpm action share-resource --resourceType dashboard --resourceId weekly-metrics --principalType org --principalId <org-id> --role viewer
pnpm action set-resource-visibility --resourceType dashboard --resourceId weekly-metrics --visibility org
```

Writes require editor access; deletes require admin access. Owners always satisfy access checks.

If a dashboard embeds an extension panel (`chartType: "extension"`), sharing the
dashboard does not share the extension. Share the referenced extension to the
same audience (`share-resource --resourceType extension ...`) so all dashboard
viewers can see the embedded content; otherwise they get an "extension
unavailable" placeholder.

## Important Rules

- Never fabricate data or create a dashboard from guessed schema. A panel's SQL must hit a real source; do not present figures you did not actually query.
- Never write dashboard configs into the settings table.
- Never use `db-patch` as a fallback for dashboard config edits. Use
  `mutate-dashboard` for existing edits, or `update-dashboard` for new/full
  config saves, and fix the action arguments.
- Never set `panel.source` to a table name or unsupported backend.
- Before saving a BigQuery or first-party panel that reads a large table, or
  adding an email report to a dashboard, check its cost with
  `estimate-query-cost --dashboardId <id>` (add `--panelId` for one panel). It
  is a free dry run; tell the user any panel flagged over $1 per run or $50 per
  month. Dashboard estimates count email reports but not alert rules: before
  adding an alert, estimate an `analytics_events` query with the alert's
  filters and its window's `event_date` and `timestamp` bounds, as alerts
  send both (the dry run skips only partitions the `event_date` filter rules
  out), using `--source first-party --eventsSource raw` (alerts run as
  first-party SQL on the raw table) and `--runsPerMonth` set from the poll
  interval (8640 for every 5 minutes).
- Use `first-party` for `/track` data and `query-agent-native-analytics` for ad-hoc first-party event questions.
- Use `update-dashboard` for new dashboard config saves and full config
  replacements. Use `mutate-dashboard` for existing dashboard edits.
