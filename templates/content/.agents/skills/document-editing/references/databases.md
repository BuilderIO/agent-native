# Content Collections — Behavioral Reference

Notion-style collections layered on top of the normal document model. The SQL
column shapes are injected separately by the framework schema block — this
file covers behavior the schema can't convey: what each property type means,
how views work, and which actions own which mutation.

## Collections are document-backed page-level objects

A normal document has no properties by default. A row in a collection is also a
document, linked through `content_database_items`; when that row document
opens, it shows the collection's properties. The collection page itself renders as
a table and owns the schema in `document_property_definitions.database_id`.
Collection row documents and their descendants stay contained by the collection
and are omitted from the ordinary sidebar page tree; users open them from the
collection view or an explicit link. When a row document is open, the editor
shows a small parent-collection breadcrumb above the title so the user can
return to the containing collection without relying on the sidebar. The
`view-screen` document tree follows the same rule: collection row pages are
omitted from the ordinary tree and counted separately as contained collection
items.

When a collection row is open in the side preview, navigation state includes
`databasePreviewDocumentId`, and `view-screen` returns that row as
`databasePreview` with its content and properties. Collection navigation state
also includes the active view type, search query, sort count, the saved
collection view list, active sort/filter definitions, filter match mode, saved
column calculations, table cell wrapping state, table row density, collapsed
group IDs, calendar or timeline date property IDs/names, the visible date
range for calendar/timeline views, empty-group visibility state, visible
source summary when attached, and collection row preview state. Source-aware
metadata lives alongside the collection model in `content_database_sources`,
`content_database_source_fields`, `content_database_source_rows`, and
`content_database_source_change_sets`; those tables store binding status,
field mappings, source-qualified row identity/provenance, freshness
timestamps, and proposed local-only diff records without changing the normal
table view.

Navigation state includes a capped `databaseVisibleItems` summary with row
item IDs, document IDs, titles, positions, and visible property value
summaries for the visible rows, plus row count and total row count, so agents
can tell whether the user is looking at the full collection or a constrained
slice and can refer to the same rows and cells the user can currently scan;
for calendar and timeline views this summary is limited to rows in the
current visible date window plus rows shown in the "No date" section. Each
cell summary carries display `text` (cut at 200 characters with
`textTruncated: true`) and carries `value` only when it differs from that
text; read the row with `get-content-database` for full values. The row cap
shrinks to keep the whole navigation state under 48 KB, and
`databaseVisibleItemLimit` reports the cap actually applied. When
footer calculations are active, navigation state also includes
`databaseCalculationResults` with the visible result text for each calculated
column. When table rows are selected, navigation state also includes
`databaseSelectedItemCount` and `databaseSelectedItems` (under the same
row cap), and
`view-screen.databaseCurrentView` mirrors that selected row summary.
`view-screen` exposes the same slice as `databaseCurrentView` alongside the
full collection payload. Its row property summaries should mirror the active
collection view's property order, hidden-property list, and empty-property
visibility rules. It also marks collection page entries in
`documentTree.items[].database`, matching the sidebar's collection icon
fallback so agents can distinguish collection pages from ordinary pages.

Collection views render the row page's custom icon anywhere a row title
appears, falling back to the default page icon when the row has no icon. The
collection side preview exposes the same icon picker affordance as a normal
page, so users can set or remove a row page icon without leaving the
collection. The preview is an overlay-free, non-modal side peek so the collection
context stays visible while the row page is open. Background collection
interactions should not dismiss it; use the explicit close control to close
the preview. Keep it narrow enough on desktop that the underlying collection
still reads as the active context. In table views, clicking a row title opens
that side preview; inline title editing lives behind the hover pencil
affordance.

## Ordinary collection setup through MCP

Resolve an exact authorized space before creating an ordinary collection. Creation,
safe property edits, saved table-view edits, and recoverable collection Trash/restore
use caller intent keys and verified receipts. Repeat an unchanged request with its
original key after a lost response; a different payload needs a different key.

Collection discovery returns the mutation target, schema revision, configuration
revision, supported setup operations, and field write restrictions. Use these
fresh values for the next mutation. Stale revisions require a read and a new
decision, not an automatic overwrite. Property and view names are labels; their
stable IDs identify edits. Sparse patches preserve omitted fields, and empty
lists explicitly clear supported settings.

Ordinary setup supports stored property types including `blocks`, additive
options, removing an option nothing uses, metadata edits, the existing text
natural key, table presentation, and list row layouts. An option `remove` edit
fails with `OPTION_IN_USE` (its details name the row count and view IDs) while
any row's value or a saved view's filter still uses the option, by ID or name
in any case ("is empty" and other filters without a value use none); move those
rows and change those filters first. It refuses type changes, source-managed
schema edits, and computed-field authoring. Source status is readable, but this
surface does not define joins, row unions, source bindings, or write-mode
changes. Discovery of a source-backed row never establishes permission to write
its fields.

Read back each changed object separately, then use its Open in Content link.
Rows retain both membership and Page identity in their links. Trash remains
recoverable; never substitute permanent deletion for ordinary cleanup.

## Property types

Document properties are SQL-backed, Notion-style structured metadata rather
than YAML embedded in the markdown body. Collection property definitions
support `text`, `number`, `select`, `multi_select`, `status`, `date`,
`person`, `place`, `files_media` (`Files & media`), `checkbox`, `url`,
`email`, `phone`, `blocks` (Capacities-style rich-text body field), plus
computed `formula`, `id`, `created_time`, `created_by`, and
`last_edited_time`, `last_edited_by`, plus property visibility
(`always_show`, `hide_when_empty`, `always_hide`). The value table stores
per-row-document JSON values.

### Blocks fields

A `blocks` field is independent rich-text content per row — NOT YAML and NOT
a pointer to the body. Every collection is seeded with one primary "Content"
Blocks field whose content is backed by `documents.content` (so it reuses the
collaborative TipTap/Yjs body editor and existing data migrates for free).
Each additional Blocks field stores its own content in
`document_block_field_contents`, keyed by `(document_id, property_id)`, so no
two Blocks fields ever share content — adding a second Blocks field creates a
new, empty, independent field. On the page: one Blocks field renders
chromeless (no header, just the body); two or more show as a row of tabs that
sticks to the top while scrolling.

People rarely say "Blocks field". They say tabs, page tabs, document tabs, or
sections, or name one by its field ("the Notes tab"). Each of those is a Blocks
field: "add a tab" means `configure-document-property` with
`operation: "create"` and `definition: { name, type: "blocks" }`, "rename the
Notes tab" means an `update` with `patch: { name }` (renaming the page body's
field keeps it the body), and "what's in my Notes tab" means reading that field.
Fields are defined on the collection, so adding, renaming, or deleting one
changes it on every row. Say so before doing it for someone who asked about one
page.

To fill or move a whole field, read it with `list-content-database-blocks` and
write it with `set-document-property`, passing that read's `fieldRevision` as
`expectedBlocksFieldRevision`, or its `baseRevision` for the main field, which
is the page's body. Read every page first: the list returns 50
blocks unless you pass `limit` (up to 100), and `page.nextCursor` continues it.
A field's text is the NFM of its top-level blocks (`parentId: null`) joined
with newlines; a nested block's NFM is already inside its parent's, so copying
every listed block duplicates list items and other nested content. A field
nobody has written reads as one `<empty-block/>` at revision 0. To move text,
write it to the new field first, then rewrite the old field without it, each
with its own revision.

`get-content-database` carries every tab's text except the primary Content
field's: that one is each row's page body, and it reads `null` unless the call
passes `includePageText: true`. Pages can be long, so such a read returns at
most 25 rows; page through the rest with `offset`. `null` there means the page
wasn't read, not that it's empty. For one row, `get-document` returns the body.

Each tab shows the field's name and word count, tabs reorder by dragging, and a
dot marks a tab that changed since this browser last showed it. People who can
change the collection's properties also get "+" after the last tab, which adds
a Blocks field and opens it with its name ready to type, and a menu with Rename
and Delete on each tab (click the open tab, right-click any tab, or press F2 on
one to rename it). Only one field shows at a time, but every field's editor
stays open. `/page/<id>?field=<propertyId>`
opens a given tab (no `field` means the first), so `navigate` with that path
shows a person a specific field, and `navigation` reports the open tab as
`fieldId`. Each tab has its own comments: text selected in a tab is commented
there, the comment margin shows only the open tab's threads, and each tab shows
its open-comment count. Opening a comment from the Comments panel or a link
switches to its tab, and the panel groups and filters threads by tab when the
page has two or more Blocks fields. Agents pass `fieldId` to `add-comment` (see
Comments in SKILL.md). The surviving lone field
keeps its stored name when fields are deleted back down to one. In table views a
Blocks column shows a word count (e.g. "412 words"), not the body. A Blocks
field is renamed or deleted from its tab's menu or the collection view's column
menu. Deleting one can't be undone and removes its text from every row; the
tab's confirmation warns when the field is the page body.

For one-block agent edits, call `list-content-database-blocks` with the exact
space, collection, backing document, membership row, row document, and property
IDs. Preserve its schema, row, and field revisions. Each returned block names
the operations its kind supports and carries canonical Notion-flavored Markdown
(NFM) for that one block. Pass all three revisions to
`mutate-content-database-block`; its `insert`, `update`, `upsert`, `delete`, and
`reorder` variants preserve unmentioned fields and sibling blocks. A block
value must contain exactly one top-level block of the declared kind. Reuse an
idempotency key only for an exact retry. Unsupported kinds, kind conversion,
tombstone reuse, cross-parent reorder, schema drift, and stale row or field
revisions fail explicitly.

To replace a whole Blocks field with `set-document-property`, pass the field
revision `list-content-database-blocks` returns as
`expectedBlocksFieldRevision`. The collection's main Blocks field is the
page's body, so pass the read's `baseRevision` instead; a field revision alone
is refused there with `BASE_REVISION_REQUIRED`, and a page that changed since
the read fails with `DOCUMENT_REVISION_CONFLICT`. Read again and retry.

Formula properties store their expression in property options and support
`{Property name}` substitution plus simple numeric math such as `{MSV} * 2`.

## Views

Collection views support multiple named table, list, gallery, board, calendar,
timeline, and form views saved in `content_databases.view_config_json`. Each
view has its own stacked sorts, type-aware filters with an all/any match
mode, per-view hidden property IDs, column widths, and (for table, list,
gallery, and board views) grouping property or (for calendar/timeline views)
date property: text-like fields can use contains, does not contain, is, is
not, starts with, ends with, and empty filters (all ignore case), numbers
support comparisons, dates support is, before, after, on or before, on or
after, between, and is within (and is not, for rules that already use it), and
checkboxes support checked/unchecked.
Users can reorder stacked sort and filter conditions from the collection
toolbar menus, and sort priority follows the same top-to-bottom order shown in
the menu. "Does not contain" matches rows with an empty value; starts with and
ends with do not. A text filter with no value is ignored.

Date filter values are `YYYY-MM-DD`, an ISO date and time
(`YYYY-MM-DDTHH:mm`, with optional seconds and an optional offset such as `Z`
or `+02:00`), or a relative token. Other formats, such as `10/22/2026` or
`2026-10`, are not read.
`equals`, `does_not_equal`, `before`, `after`, `on_or_before`, `on_or_after`,
and each end of a `between` pair accept `today`, `tomorrow`, or `yesterday`;
`is_within` takes a relative range, as Notion's does: `past_<n>_<unit>`,
`next_<n>_<unit>`, or `this_<unit>`, where n is a whole number from 1 to 999
and the unit is `day`, `week`, `month`, or `year`, singular when n is 1 and
plural otherwise (`past_7_days`, `next_1_week`, `past_2_months`,
`this_year`). Either number reads, but write the fitting one. Ranges are
whole calendar days counting today: `past_7_days` is today and the six days
before it, `next_1_month` runs from today through the day before the same date
next month, and a month or year that lands past a shorter month's end takes
that month's last day: a month back from 31 March starts on 1 March, and a
month on from 31 January runs through 28 February. `this_day` is today,
`this_week` runs Sunday to Saturday, and `this_month` and `this_year` are the
calendar month and year. Store the token, not a date: it is resolved each time
the view is read, in the caller's time zone (the browser's, or the
`x-user-timezone` request header on the server, falling back to the server's
zone). Dates still take `does_not_equal`, though the UI's date menu offers it
only to a rule that already uses it. `update-content-database-view`
and `update-content-database-personal-view` reject an unknown `is_within`
token and a date they cannot read, such as `2026-02-30`, in every form they
accept; an empty value or an unfinished `between` end still saves, and such a
filter is skipped when rows are read until it's filled in. Only filters
a save adds or changes are checked, so a view still holding an unreadable date
from before these checks saves with other edits. Each view is compared with its
own saved filters, and a new one, such as a duplicated view, with every view's.

When either the filter value or a row's value has no time, they are compared
by calendar day. A value without a time covers its whole day and is compared
with the date a row's value is written on, so "on or before today" includes a
row due at 18:00 today and created/edited times fall on their UTC date. A row
without a time is compared with the day a timed value falls on in the caller's
time zone. When both have a time, they are compared as moments. A time written
without an offset, like a date property's `2026-10-22T18:00`, is a wall-clock
time read in the caller's time zone, so a filter means the same moment in the
browser and on the server. A wall-clock time a daylight-saving change skips
moves forward by the change, and one it repeats is the first of the two. A
`between` whose start comes after its end is read the other way round.

Filters can be grouped. Rules that share a `filterGroupId` and have no parent
form a group (views saved before the shared filter kit use `advanced`); rules
whose `parentFilterGroupId` names a group, with their own `filterGroupId`, form
a group nested one level inside it. Groups go no deeper. The view's `filterMode` combines ungrouped rules with each
top-level group as one member. A group's And/Or lives on its rules:
`filterGroupMode` is the mode of the rule's `filterGroupId`, and
`parentFilterGroupMode` (nested rules only) is the mode of its parent. Write a
group's mode onto every rule in it; the first rule that stores one wins, and a
group with none inherits the view's `filterMode`. `update-content-database-view`
rejects a group mode on a rule without the matching group ID.

New rows created from a filtered UI view inherit simple editable equality and
checkbox filters as initial property values, resolving option labels back to
stable option IDs for select, status, and multi-select filters, so a row
created under "Status is Published" remains visible instead of immediately
disappearing. A date "is today" (or tomorrow/yesterday) filter seeds that
day; ranges and the other text and date operators seed nothing. Agents can mirror that behavior by passing
the discovered property IDs in `propertyValues` to `add-database-item`. The
action also requires the exact space/collection/backing-page target, current
schema revision, and a caller-stable idempotency key. Filter
controls are type-aware: option properties choose from their configured
options, option value editors can search existing options or create a new
option from the typed query, and property settings can rename option labels
or change option colors while preserving stable option IDs. Option-backed
filter value pickers are searchable, can create a new option from the typed
query, and can be cleared without removing the whole filter row. Date
filters, and each end of a `between` range, choose an exact date or a relative
day; a value with a time is edited as text so the time isn't dropped.
`is_within` chooses Past, This, or Next, a count for Past and Next, and a
unit, and number properties use numeric inputs.

Column header menus can add or clear column sorts, add or replace type-aware
quick filters (including checked/unchecked for checkbox fields), clear
filters for that column, hide property columns in the current view without
changing other views, and resize column widths. Column headers show compact
sort/filter indicators when that column has active view constraints. Table
rows can be selected with row checkboxes, and the table shows a compact
selected-row bar with clear, duplicate, confirmed membership removal, and bulk property
set actions for editable non-computed fields. Empty table cells stay
visually blank while remaining clickable for editing, and checkbox table
cells render as compact checkbox glyphs instead of "Checked"/"Unchecked"
text; clicking a checkbox cell toggles it directly via
`set-document-property`, matching Notion's quieter table surface. Table
views can toggle wrapped cells and row density per view for longer
text-heavy tables or more compact scanning.

Table, list, and gallery views can group rows by status, select,
multi-select, or checkbox properties; creating a page inside a group seeds
the grouped property so the new page stays in that group. Grouped table,
list, and gallery sections can be collapsed individually or all at once per
view, and views can hide empty groups to reduce option-backed clutter. Active
search, sort, and filter constraints show as removable chips below the
toolbar with a clear-all control, and every collection view shows a
Notion-style page count footer that switches to "count of total" when search
or filters reduce the result set. Table views can also save per-column
footer calculations such as count values, count empty, percent empty, sum,
average, count all rows, count unique values, percent filled, checkbox
checked/unchecked summaries, percent checked/unchecked, min/max/median/range
numbers, and earliest/latest/date-range dates in the active view config.
Empty constrained views show a clear search/filter recovery action in the
view body. The collection Properties menu can search fields and show or hide
all fields for the current view, and it includes a New property control for
adding fields without returning to the table header. The New property picker
supports searching property types by label or machine name.

List views can save an item layout (`itemLayout`) that decides what each row
shows: a start slot (page icon, a checkbox property, a status property, or
nothing), the title weight, line 2 (a text, URL, or non-body Blocks property,
or with `source: "page"` the first lines of each row's page, clamped to 1-3
lines), and ordered property IDs for line 3 and the end of the row; end values
move under the title on narrow screens and empty values take no space. While
any list view shows page text, collection reads give each item an `excerpt`
with the start of its page as plain text; other collections leave page bodies
out of row reads. Ticking a row's checkbox writes the property through
`set-document-property` and strikes the title through without moving the row.
A view without `itemLayout` keeps the default rows. Agents update it with an
`update-content-database-view` `update` patch on the list view: pass
`itemLayoutPreset` (`checklist`, `reminders`, `tracker`, `digest`, or
`default`), sparse `itemLayout` slots (omitted slots keep their value), or
`itemLayout: null` to restore the default rows. List views accept only name,
icon, and these layout fields on this path.

In unconstrained table views, row drag handles can reorder collection item
pages through `move-database-item`; pass both `databaseId` and `itemId` so the
membership target is exact, and clear search, sort, and filters before manual
reordering. Pinned and workspace-root sidebar rows also reorder exact
memberships, but they are references: moving one never reparents, transfers,
or changes access to the referenced page. Files sidebar Custom order is
different again: persist it per user and per collection view with
`update-content-database-personal-view`, without changing the shared Files
membership order. Creating a collection row returns a receipt with stable item
and document IDs, row link, revisions, affected fields, idempotency outcome,
and verified read-back, then opens the new row page in the side preview.
Duplicating a collection row
returns the duplicate item IDs and opens the copied row in the side preview
so users can continue editing the new page immediately, including from
table, list, and gallery row action menus. Board, calendar, and timeline
cards expose the same row action menu without showing table-only manual
reorder actions. Deleting the currently previewed row from any row action
menu or from the side preview header advances to the next row, falls back to
the previous row, or closes the preview when no rows remain.

List views render the same row pages as a compact page list with visible
property metadata. Gallery views render row pages as cards with a preview
area and visible property metadata.

Calendar views render row pages on a month grid using a `date`,
`created_time`, or `last_edited_time` property; when the selected date
property is editable, creating a page from a day sets that page's date
property to the day. Calendar and timeline views keep rows without the
selected date value reachable in a compact "No date" section instead of
treating them as missing search results. If a calendar or timeline view has
not saved a date property yet, the UI and `view-screen` both use the same
first available date-like property fallback. Timeline views render the same
date-backed row pages in a horizontally scrollable six-week range, using a
per-view start date property and optional end date property so cards can
span multiple days.

Form views render collection properties as ordered questions. Each form view
owns its enabled-question order and required flags, so two forms on the same
collection can collect different information. Use `submit-content-database-form`
for agent, Slack, MCP, and UI submissions instead of composing
`add-database-item` plus several property writes. The action accepts
property definition IDs or exact property names, accepts select/status
option IDs or labels, rejects unknown options, writes primary and additional
Blocks fields to their correct stores in one transaction, verifies the saved
row, and returns `createdItemId`, `createdDocumentId`, `urlPath`, and
`deepLink`.

The active view menu can rename, duplicate, delete, or switch an existing
view's layout between table, list, gallery, calendar, timeline, board, and
form while preserving its sorts, filters, hidden properties, and
layout-specific settings.

Board views group pages by status, select, multi-select, or checkbox
properties, and board columns can be collapsed per view using the same
`collapsedGroupIds` state as grouped table/list/gallery sections, including
collapse-all and expand-all group commands. Board views also honor the
per-view empty-group visibility setting. Changing the group-by property
clears stale collapsed group IDs for that view. Board card metadata follows
the same active-view hidden-property and empty-property visibility rules as
table/list/gallery metadata. Dragging a board card between columns updates
that row page's grouping property through `set-document-property`. When a
board is grouped by status, select, or multi-select, users can add a new
board group from the board itself; this appends a new option to the grouped
property definition.

## Linked views

A linked view shows an existing collection on another page, the way a
dashboard page shows several slices of one board. Its rows stay in the
collection, so editing a row in a linked view edits the collection. Insert one
from the slash menu ("Linked view of collection") or write the block into the
page body with `edit-document`:

```mdx
<LinkedCollection
  id="linked-collection-1"
  databaseId="db_123"
  databaseDocumentId="doc_456"
/>
```

`databaseId` and `databaseDocumentId` come from `list-content-databases` or
`get-content-database`. A block without `views` shows the collection's own
tabs. Once someone changes a tab in the block, the block keeps its own copy in
`views`, the same view objects as the collection's view config (`id`, `name`,
`type`, `sorts`, `filters`, `columnWidths`, `hiddenPropertyIds`,
`groupByPropertyId` and the rest), plus `activeViewId`, the tab it opens on.
Changing those tabs never changes the collection's own tabs or any other
linked view. To build a dashboard, write one block per slice, each with its
own `views` filtered to that slice, under a heading per slice.

The tab a reader picks stays in the URL
(`databaseViewId:<databaseId>:<block id>`), so a copied tab link opens that
tab. The block's full-screen button opens the same tabs in a full-window
dialog, linkable with `?linkedView=<block id>`. Deleting a linked view block
never deletes the collection. The block's tabs are part of the page body, so
anyone who can edit the page can change them with `edit-document`; they only
choose which of the collection's rows to show, and a reader still needs access
to the collection to see any. In the app, changing them also needs edit access
to the collection. Form tabs don't take answers in a linked view.

## Actions

Use `create-content-database`, `create-inline-content-database`,
`get-content-database`, `list-trashed-content-databases`,
`restore-content-database`, `add-database-item`, `update-database-item`,
`patch-database-items`, `upsert-database-item-by-key`, `duplicate-database-item`,
`duplicate-database-items`, `remove-database-items`, `move-database-item`,
`update-content-database-view`, `list-document-properties`,
`configure-document-property`, `set-document-property`,
`list-content-database-blocks`, `mutate-content-database-block`,
`duplicate-document-property`, and `delete-document-property`; do not edit
property rows or view config via raw SQL when an action can do it.

A page table's block menu offers "Turn into collection". It sends the table's
text to `create-inline-content-database` as `table`: `properties` names one
text property per column after the first (from the header row, or "Column N"),
and each entry of `rows` is one row page's title followed by one plain-text
cell per property. The editor then puts the new inline collection block where
the table was, in one step that one undo takes back; undoing it leaves the
collection unlinked, so the page's next save moves it to Trash.

An inline collection's block menu offers the reverse, "Turn into table". It
reads, as text, every row its current view's filters and search keep, in the
view's sort order. The view's layout doesn't narrow them: rows in collapsed
groups, and a calendar's or timeline's rows outside the dates on screen, are
included. The table has a "Name" column with each row's title, then one column
per property the view shows, except `blocks` properties, whose rich content a
cell can't hold. It puts a plain table where the block was, in one undoable
step, and the page's next save moves the collection to Trash. A view with more
than 500 rows or 49 properties stays a collection. An agent does the same
with `export-document` (format `csv`) or `get-content-database`, then
`edit-document`.

A save whose body brings back a removed inline collection's block (one block
with the same block ID, `databaseId` and `databaseDocumentId`) takes that
collection back out of Trash, if it went there because a save dropped its
block. A collection deleted on purpose, whose page is in Trash, stays there;
restore it with `restore-content-database`. If the block still shows
"Collection unavailable" after the page saves, restore the collection the same
way.

Read `get-content-database.mutationContract` immediately before a single-row
mutation. Pass its exact target and schema revision to create, exact item and
document IDs plus the current row revision to sparse update, and a fresh
idempotency key for each intended effect. Reusing the same key with the same
payload replays the durable receipt; reusing it with a different payload fails.
Configure at most one ordinary text property as the collection's natural key,
then use `upsert-database-item-by-key` with that property. Natural-key upsert
never accepts an arbitrary property name or silently chooses a field. Blocks,
computed, system, unknown, and relation properties are not writable through
these actions; use their owning surfaces instead. A source-managed property is
writable only when the mutation contract marks it `writable`, as it does for a
Builder test-model field whose edits Content saves back to Builder.

For a bounded migration that must rewrite every existing row body while adding
new property definitions and values, use `migrate-content-database-rows` rather
than looping the single-row actions. Its `validate` phase is read-only; `apply`
commits the complete plan with an idempotency receipt or writes nothing. Read
the collection and every row independently after apply, then call its separate
`verify` phase with the saved post-apply digest. Only a verified receipt may
`finalize` the exact legacy property IDs stored in that receipt. `rollback` is
available before finalize only while the saved post-apply digest still matches,
so it never overwrites a later edit. The bounded migration accepts ordinary
collections without attached Sources; source-backed and system collections retain
their dedicated synchronization actions. If flushing a live row editor changes
its persisted revision, read the rows again and build a fresh plan.

When targeting more than one collection row, call `duplicate-database-items` or
`remove-database-items` once with a native JSON array of `itemIds` or
`documentIds`. Do not loop `duplicate-database-item` or `delete-document` for
multi-row duplicate or membership-removal requests. To give several existing
rows different values, such as a distinct rank per row, call
`patch-database-items` once with up to 250 rows, each carrying its own item ID,
document ID, row revision, and sparse patch from the same fresh read. The batch
writes every row or none; after a conflict, reread only the rows its error
lists. Do not loop `update-database-item` for multi-row edits. An external MCP
connection whose server instructions offer the script catalog can do bulk work
that spans calls, such as reading several collections and patching rows from
what they return, as one script on that catalog: it calls `get-document`,
`get-content-database`, `list-content-databases`, `search-documents`,
`search-content-database-rows` and `patch-database-items` as functions. Each
patch still carries its own idempotency key, and one script's patches share a
row budget (200 rows unless the deployment sets another): a patch past it is
refused, and the script's earlier patches stay committed. Removing a row from a
collection preserves its Page, descendants, other collection memberships, and
unrelated property values.

Collection views follow Notion-style tab labels. When creating or duplicating
views in `viewConfig`, use unique default names (`Table 2`, `SEO copy 2`,
etc.) instead of appending several tabs with the same label.
