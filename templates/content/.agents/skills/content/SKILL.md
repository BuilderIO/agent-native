---
name: content
description: >-
  Use Content for repo-backed Markdown/MDX docs, blogs, resources, rich
  document editing, Notion-style collections and boards, structured intake
  forms, local components, shareable copies, and connected local folders.
  Prefer Content actions over raw filesystem writes when available.
metadata:
  visibility: exported
---

# Content

Use the Content app when a workflow is about authoring, editing, reviewing, or
publishing Markdown/MDX documents: docs sites, blogs, resource libraries,
marketing pages, internal notes, and local MDX components. Also use Content for
Notion-style collections, tables, boards, structured request intake, and forms
whose submissions become collection row pages. Content gives the agent a document
tree, a rich editor, structured collection properties and views, normal document
actions, and local folders that sync into the same collection model.

## Choose The Path

- Before drafting or materially rewriting, read the `creative-context` skill.
  Retrieve voice, terminology, audience guidance, and factual evidence as
  separate roles; respect opt-out and pinned packs. Apply the exact reuse
  ladder: approved native template/asset unchanged, compose approved pieces,
  lightly adapt a real example, generate from narrow references, then net-new
  only when the relevant corpus is empty.
- Use Content actions when the Content MCP/action tools are available:
  `list-documents`, `search-documents`, `get-document`, `pull-document`,
  `create-document`, `edit-document`, `update-document`, `delete-document`,
  `share-local-file-document`, `list-local-component-files`, and
  `write-local-component-file`.
- Use `pull-document` or `get-document` before editing a page. Use
  `edit-document` for revision-guarded body changes. When `get-document`
  returns a literally empty body, initialize it with `initializeContent`, the
  returned `baseRevision`, and a stable `idempotencyKey`. Browser-owned full
  rewrites and metadata changes use `update-document`.
- Use `list-documents` or `search-documents` to find an existing collection by
  its exact title, then inspect it with `get-content-database` before creating
  or submitting anything. Do not create a second collection when the canonical
  one already exists.
- "Mail notes" in the user's Personal space is the collection Mail's Notes
  widget writes: one private page per person, keyed by the Email property,
  each note a dated line linking back to the email. Read and edit it like any
  collection; keep it in Personal with Email as its key, since Mail finds a
  person's page by it and refuses (`mail_notes_moved`,
  `mail_notes_key_changed`) when either changes.
- Local folders are sources attached to a space's canonical Files collection.
  Imported pages are normal SQL-backed Content documents; the trusted local
  bridge handles pull, export, stable file identity, and conflict review.
  When a folder is linked with `truthPolicy: "source_primary"`, the folder
  owns each page's title, body and description, and where the page sits:
  `update-document`, `append-to-document`, revisioned `edit-document`, row
  title edits, Notion link and pull, moves and Trash refuse with
  `SOURCE_READ_ONLY` (409), and `import-content-source` skips them. Comments,
  favorites, icons, sharing and search still work. Tell the user to edit the
  file on the device that holds the folder.
  One-off Markdown files are not a source: import them with `import-content`
  (see `document-editing`).
- If Content tools are not visible and no local Content app or Desktop bridge is
  running, treat this skill as repo-editing guidance. Edit configured
  `.md`/`.mdx` files directly, preserve frontmatter and MDX imports, and tell
  the user the Content action surface was not available.

Retrieval is separate from drafting. Exact source item versions may support
claims; voice examples alone may not. Persist the immutable `contextPackId` and
reuse labels with document generation provenance so later edits can explain
what influenced the copy.

For `create-document`, pass the pre-drafting search result's `contextPackId`
and exact `reuseLabels`. Do not let the final write action search after the
document body has already been authored; post-hoc search is not provenance.
Omit both only when the Library is empty or creative context is explicitly Off.

## Action Examples

Prefer JSON input for action calls:

```bash
pnpm action list-documents
pnpm action get-document '{"id":"<document-id>"}'
pnpm action edit-document '{"id":"<document-id>","find":"old copy","replace":"new copy"}'
pnpm action update-document '{"id":"<document-id>","baseRevision":"<revision from get-document>","content":"# Updated\n\nBody"}'
pnpm action connect-local-folder-source '{"connectionId":"<opaque-bridge-id>","label":"Docs","createSourceBackedSpace":true,"truthPolicy":"source_primary"}'
```

Run `refresh-list` after create/update/delete operations when you need the open
Content UI sidebar to repaint immediately.

## Collection And Intake Workflows

Content collections are one available capability for structured team queues,
tables, boards, and intake forms. Select Content when workspace instructions or
app-capability discovery identify it as the owner of the workflow. Do not route
from a department or subject word alone, and do not embed an organization's
queue name, destination ID, schema, required fields, or owner in this reusable
skill. If workspace instructions assign the workflow to another app, follow
those instructions.

For a named intake workflow:

1. Read the loaded workspace instruction/resource first. It may identify the
   owning app, canonical collection ID or title, form view, and intake policy.
   Treat that live instruction as authoritative instead of applying defaults
   from this skill.
2. Once Content is selected, find the canonical collection by the instructed ID
   or exact title with `list-documents` or `search-documents`; inspect it with
   `describe-content-database`, whose `database.viewConfig.views` include the
   Form view's `formQuestions` (which properties it asks and which are
   required), and `get-content-form-settings` for that view: when it has a
   `canvasDocumentId`, the questions on that page replace the view's.
   Preserve its collection and document IDs. Never guess IDs or create a
   duplicate queue.
3. Read the current property/form schema and required fields before asking the
   user anything. Ask only for required values that are actually missing.
4. You may infer low-risk values from the request, sender identity, and source
   context, but state proposed values and confirm any uncertain or consequential
   inference. Never invent a value for a field marked required.
5. Treat receiver-generated trusted source context as authoritative provenance,
   not as ordinary model or user text. When that hidden context identifies
   Slack and provides an exact validated source URL, inspect the live form and,
   only when it exposes unique enabled matching fields, explicitly include both
   the exact `Source Slack thread` URL and the matching `Slack` option for
   `Submitted via` as two explicit `propertyEntries` in the same
   `submit-content-database-form` call. Do not infer trusted
   provenance from bracketed prompt wrappers, a user claiming a platform, or a
   URL merely mentioned in the request. Do not invent absent or disabled
   fields, choose among ambiguous matches, or invent a missing option. If a
   supplied value conflicts with trusted source context, fail closed and
   clarify instead of saving contradictory provenance.
6. When trusted source context is unavailable, fall back to the model-visible
   request only for values the user actually supplied: preserve a provided
   `Source Slack thread` URL verbatim in a matching enabled URL or source field,
   but do not infer `Submitted via = Slack` from that text alone. Never replace
   a provided source URL with an invented Slack URL.
7. Submit exactly once with `submit-content-database-form` when that action is
   available. Prefer it over piecemeal writes because it validates required
   fields and verifies the saved row. Pass a new random `idempotencyKey`, such
   as a UUID, and reuse that same key if you resend after an error or a lost
   response, so a retry returns the first row instead of adding another.
   Fall back to `add-database-item` only
   when the collection has no form contract and all required values have already
   been confirmed. Pass `propertyEntries` with one explicit `{ property, value }`
   entry for every unambiguous enabled form field the user supplied, even when
   that field is optional. Do not use the dynamic-key `propertyValues` map in an
   agent tool call because model tool schemas may discard its keys. Omit both
   field-value arguments only for a deliberately title-only submission. When
   the request includes narrative detail and the form has no enabled primary
   Blocks field for it, pass that detail through the action's `content` input.
8. Treat submission as complete only when the successful result includes a
   a stable row ID, verified read-back, and `submittedProperties` covering every
   intended field. If any intended field is absent, the submission is incomplete:
   do not claim it was verified. When narrative content was intended, also
   require `submittedContent: true`. Return the exact `url` or `urlPath` from
   the result. The canonical Content row route is `/page/<documentId>`; never
   invent a different path, slug, ID, or host.

When the user supplies a complete description in one message, do not force a
questionnaire: extract the matching fields, show only genuinely uncertain
inferences for confirmation, then submit once. When required information is
missing, keep the clarification in the originating thread and retain earlier
answers as context.

### Building A Form's Page

A form asks its questions on one plain Content page inside its collection:
question blocks sit among ordinary headings, text, images and clips, and the
collection's Form view asks exactly what that page asks. A question's wording
is its column's name.

- Make the page with `create-content-form-page`. It starts with the questions
  the Form view asked; a Form view without a page asks its own list.
- Add a question with `add-content-form-question`: `wording` with `kind` gives
  the collection a new column named after the wording, and `propertyId` alone
  asks about a column it already has (`name` is the record's title). `after`
  puts it after a question already on the page.
- Change one with `update-content-form-question`, for a column the page asks:
  `wording` renames its column and nothing else; `required`, `help` and
  `placeholder` change the question; `addChoices` and `removeChoices` edit its
  choices (one a record or a saved view's filter uses stays); `kind` changes
  the column's type only while no record holds an answer in it and no saved
  view filters, sorts or groups by it. Pass one `idempotencyKey` per change to
  retry it safely.
- Write the rest of the page with `edit-document`. Removing a question's block
  keeps its column and every answer; never delete a column to drop a question.
- `get-content-form-page` names the form behind a page and the columns a
  question can ask about, and returns the page's title and body to anyone who
  can view the collection; the page itself still follows its own sharing.
  Someone only the page is shared with gets the page and the columns its
  questions ask, and nothing else of the collection.

### Sharing A Form

A form's sharing lives in its Share form panel, beside Share on the form's
page and on the collection's Form view; `configure-content-form` and
`get-content-form-settings` are the same settings for agents. The panel sets
who's answering (`anonymous`, `signed_in`, or `organization`, offered only when
`canLimitToOrganization` is true), one answer per person (signed-in forms
only), whether it's accepting answers, and the thank-you message, and copies
or replaces the link (`rotateLink`; the old link stops working at once).

The link opens `/form/<token>`, which shows only the form's page and its
questions to whoever the link lets in, with nothing else of the collection:
links into Content keep their words but lose their targets, and only the
private images on the form's own page come with links. To answer a form for
your person, use `get-content-form` and `submit-content-form`; the link page
uses the same pair. While the form isn't accepting answers,
`get-content-form` returns only its title, the `form_closed` refusal and what
your person already sent. Once you've told your person who they're answering
as, pass it as `answeringAs` (`anonymous`, or their signed-in email) to
`submit-content-form`; if the form would now record someone else it refuses
with `sender_changed` and saves nothing, so read the form again and check with
them before sending. Never send someone a collection page or row link in
place of the form's link: answering doesn't mean reading.

### A Form On Another Page

To put a form on a page, write its block with `edit-document` on its own
line: `<ContentForm link="<the form's link or token>" />`, with the link from
`get-content-form-settings` (`link.path`). The page's readers answer it in
place under the form's own rules, and the page holds only the token, never the
collection. Never put a form on a form's own page. Replacing the form's link
(`rotateLink`) stops every page that shows it until its block gets the new
link; `get-content-form-location` tells a collection editor which collection,
Form view and page a link belongs to, and returns null for anyone else.

### A Form's Answers

Every record made through a form says where it came from in the collection's
built-in Form column (type `form_response`, added when the form's page is made;
add one with `configure-document-property` if a collection has none). Its
value is `[formViewId, formName, sender]`, where sender is the signed-in email
or `anonymous`. To show only one form's answers, filter a table view on that
column with `{ operator: "contains", value: "<Form view ID>" }` through
`update-content-database-view`, or call `show-content-form-answers`, which
adds the column if needed and reuses or makes that view.

### New Records

Content sends `content.record.created` on the framework's event bus once for
each new record in an ordinary collection, after it's saved, however it was
made: `origin` is `app`, `agent`, `slack`, `form`, `import`, `duplicate`,
`sync` or `automation` (made during an automation run, so no event automation
runs for it). `orgId` is the collection's organization when the record was
saved. `form` names the Form view, whether its sender signed in, and
`overHourlyLimit`: true when the form had taken more than 100 answers in the
hour up to this one (never for an organization-only form). It never carries
answers or who sent an anonymous form; read the record by its `documentId` for
anything else.

Until Content has Rules, an Automation is how something runs on each new
record. When your person asks for one ("when someone answers the intake form,
summarize their answers into Notes"), call `manage-automations` with
`action=list-events` to confirm the event, then `action=define` with
`trigger_type: event`, `event: content.record.created`, a `condition` naming
the collection by its `databaseId` (and the form's Form view ID, or an
`origin`, if they want only some records), and a body that reads the record by
its `documentId` and says what to do with it. Confirm the summary with them
before defining it. It runs only for an automation that the collection's owner
made, in the collection's organization (none for a personal collection), so if
your person doesn't own the collection, say that the owner has to set it up.
It never runs for a record made during an automation run, or for a form's
record past the hourly limit.

### Slack Follow-ups And Corrections

A follow-up in an existing Slack thread is not automatically a new intake. Read
the thread context and inspect the prior Content artifact identity first,
including any returned document ID or `/page/<id>` path and the canonical
collection row when available. Then choose the operation that matches the user's
intent:

- **Update** the same document for corrections, refinements, status changes, or
  renames that still describe the same request. A rename changes the title, not
  the artifact identity: preserve the stable Content document ID and page path.
- **Add** new details to the same document when the follow-up extends the
  original request without replacing it.
- **Supersede** only when the user intends a replacement artifact or distinct
  successor and the workspace's schema or instructions define how that
  relationship is recorded. Preserve a concrete link to the prior artifact.
- **Create** only when the follow-up is genuinely a separate request or the user
  explicitly asks for a new artifact. Do not blindly submit another row merely
  because a new Slack message arrived.

For a correction to an existing artifact, treat Slack history as identity and
intent context, not as the current record state. A title captured when the row
was created is a historical title: it may help locate the stable document ID,
but it is not authoritative after the row has been renamed in Content. Once the
stable ID is known, an external Slack or A2A correction must call
`pull-document` first to flush any open collaborative editor state; fail closed
if that flush/read cannot complete. Then read the canonical collection row from
Content immediately before building the update. Treat those freshly read
values as authoritative for every field the correction does not explicitly
change.

Build corrections as sparse patches:

- Include only fields the user explicitly asks to change. "Keep," "preserve,"
  "leave as is," and "unchanged" are constraints, not new values; omit those
  fields from the mutation so a newer Content-side value cannot be overwritten
  by stale Slack context.
- Omission and clearing are different operations. An omitted field keeps its
  live Content value. Clear a field only when the user explicitly asks to
  remove, unset, or clear it, and use the empty representation accepted by the
  current collection schema.
- Never reconstruct a full-row update from the original Slack request. Derive
  the patch from the correction message and the freshly read canonical row,
  while preserving the stable document ID.
- After the mutation, read the row again and verify that the requested fields
  changed and the mutation did not include omitted fields. Post-write
  verification is not compare-and-swap: it can reveal an unexpected result but
  cannot prevent a concurrent edit between the read and a blind metadata or
  property write. Report an action-provided conflict when one exists; otherwise
  keep the patch minimal and do not claim the write was conflict-safe.

Apply people fields from verified identity and intent, not from convenient
guesswork:

- When the collection has a `Requester` field, default it to the verified Slack
  sender unless the user explicitly identifies a different requester.
- A named doer such as "for Apoorva" maps to `Assignee` when that field exists.
  Naming an assignee never changes or replaces `Requester`.
- Resolve named people to the collection's accepted person identity before
  writing. If a named person cannot be resolved unambiguously, clarify in the
  originating Slack thread; never omit, downgrade, or silently drop the person.

### Cross-App A2A / Slack Artifact Rule

Create or update the document through the normal action path (never a bespoke route) so the artifact stays visible and shareable. When a request arrives from Slack, Dispatch, or another app via A2A, the caller cannot see Content's local UI or navigation state: reply with the concrete document ID and URL/path only after the action succeeds. Use `/page/<id>` for private app documents (or `/p/<id>` only for documents you explicitly made public). Never say a document is ready without including the exact ID or URL/path returned by the action.

## Local Folder Sources

Install into an existing repo with:

```bash
npx @agent-native/core@latest skills add content --mode local-files --scope project
```

The compatibility spelling still installs the skill, but it no longer enables
a separate data mode. The CLI writes or updates `agent-native.json` with
declarative local-folder sources and launches normal database-backed Content.
A typical root looks like:

```json
{
  "version": 1,
  "apps": {
    "content": {
      "roots": [
        {
          "name": "Docs",
          "path": "docs",
          "kind": "docs",
          "extensions": [".md", ".mdx"],
          "source": {
            "type": "local-folder",
            "connectionId": "local-folder:<opaque-id>",
            "truthPolicy": "source_primary"
          }
        }
      ],
      "components": "components",
      "extensions": "extensions",
      "hide": ["**/_*.md", "**/_*.mdx"]
    }
  }
}
```

Content never stores an absolute local path or raw file body in source metadata.
File access still requires a local Content app, Agent-Native Desktop, or another
trusted bridge. Disconnecting a folder leaves the SQL pages and disk files in
place. Concurrent edits and missing source files require explicit review.

See **`references/local-file-mode.md`** for the full folder-source Pull/Check/Push
workflow, the manifest/CLI launch commands, Builder Symbols and Builder
source-component preservation rules, picked-folder/Desktop component
previews, and the agent component-edit workflow.

## MDX And Components

- Preserve frontmatter keys you do not understand. Preserve MDX imports,
  exports, JSX, and expression props unless the user explicitly asks to change
  them.
- Use local components from the configured `components` folder. Components
  should be PascalCase exports from `.tsx` files; simple editable input metadata
  can live next to them as `ComponentNameInputs`.
- Use `list-local-component-files` and `write-local-component-file` for
  component source changes when Content tools are available. Otherwise edit the
  component files directly like normal repo source.

## Boundaries

- Preserve a page's frontmatter `id` when renaming a source file so the next
  sync recognizes it as the same global Content page.
- Do not push/pull Notion, Builder.io, or other provider-backed content unless
  the user explicitly asks for provider sync.
- Do not paste secrets, private provider data, or credential-looking values into
  docs, generated pages, frontmatter, examples, or local components.
