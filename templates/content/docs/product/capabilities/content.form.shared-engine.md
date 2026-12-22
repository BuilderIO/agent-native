---
record_type: "capability"
spec_version: 2
id: "content.form.shared-engine"
name: "Shared Form engine"
user_promise: "Content's Form pages, Forms shown inside other Pages, and agents use one schema, validation, permission, and idempotent submission engine over the Collection."
primary_user_job: "Collect structured input once with the same contract whether it arrives from a Form page, a Form shown inside another Page, or an agent."
kind: "surface"
state: "approved_shape"
publicness: "public"
availability: "universal"
dependencies:
  [
    "content.property.constraints",
    "content.agent.action-parity",
    "content.event.committed",
    "content.access.page-database",
    "content.author.document-editor",
  ]
related_features: ["content.feature.collect-structured-input"]
roadmap_boundary: "feature"
acceptance_summary: "Forms define questions bound to Properties, who may answer, drafts, validation, idempotency, and receipts over one submission Action."
proof_requirements:
  [
    "Typed contract, authorization, validation, Event/history, and recovery coverage",
    "Cross-surface UI, Action, agent-context, reload, and failure-state coverage",
    "Anonymous, signed-in, and agent submission without Collection read access",
    "Real-interface keyboard and assistive-technology workflow coverage",
  ]
evidence:
  [
    "templates/content/actions/_content-forms.ts",
    "templates/content/actions/submit-content-database-form.ts",
    "templates/content/actions/get-content-form.ts",
    "templates/content/actions/submit-content-form.ts",
    "templates/content/shared/form-question-block.ts",
    "templates/content/actions/content-forms.db.test.ts",
    "templates/content/actions/_content-form-page.ts",
    "templates/content/actions/content-form-page.db.test.ts",
    "templates/content/app/components/editor/form-canvas/FormQuestionBlock.tsx",
    "templates/content/app/components/editor/form-canvas/FormCanvasView.tsx",
    "templates/content/app/components/editor/form-canvas/ShareFormPanel.tsx",
    "templates/content/app/components/form-link/FormLinkPage.tsx",
    "templates/content/app/routes/form.$token.tsx",
    "templates/content/shared/form-link-canvas.ts",
    "templates/content/actions/get-content-form-clip-playback.ts",
    "templates/content/actions/content-form-link.db.test.ts",
    "templates/content/shared/content-form-block.ts",
    "templates/content/app/components/editor/form-inline/ContentFormBlock.tsx",
    "templates/content/app/components/editor/form-inline/content-form-paste.ts",
    "templates/content/actions/get-content-form-location.ts",
    "templates/content/actions/show-content-form-answers.ts",
    "templates/content/server/lib/content-record-events.ts",
    "templates/content/actions/content-form-inline.db.test.ts",
    "templates/content/actions/content-record-events.db.test.ts",
    "templates/content/actions/content-record-automation.db.test.ts",
  ]
superseded_by: null
last_reviewed: "2026-11-30"
---

# Shared Form engine

## Why this exists

A question should not become less trustworthy because it appears in an embed instead of a Form page, or because an agent answers it for someone. A person answering by link, and an agent answering for them, should get the same checks and the same single record as a Collection editor. One submission contract keeps duplicate and invalid input honest.

## Example workflow

A research team shares an intake Form by link. A participant with no account answers it in a browser. A teammate who cannot see the Collection starts it signed in on a laptop and finishes on a phone. Another teammate's agent reads the Form from its link and submits after the teammate confirms the answers. Each submission is validated the same way, creates exactly one record with an Event, and starts the Collection's enrichment Rule.

## Product contract

A Form belongs to one Collection and asks through question Blocks on one editor Page. The Collection owns Property types, validation, defaults, permissions, and Rules; the Form owns which questions it asks, in what order, with what help, and for whom. Form pages, Forms shown inside other Pages, Slack intake, and agents call one submission Action.

- **Who answers:** Each Form says who is answering. Anonymous and signed-in answering come first, where organization-only means signed in plus membership. An email confirmed by a one-time code, without an account, follows. An Email question is an answer, never an identity.
- **Answering does not mean reading:** A submission grant lets a person submit without access to other records, Properties, or Views of the Collection. After submitting, a signed-in person sees their own answers, as receipts, through the Form; a receipt's link to the record opens only for people who can already open the Collection.
- **Drafts:** Answers save as people type, in the browser for everyone and on the server for signed-in people, so they can finish on another device. A draft is stored apart from the Collection, cleared on submit, and deleted 30 days after its last change. No record exists and no Rule runs until submit.
- **Submission:** The Action validates every answer before saving and saves nothing if any answer fails, returning every problem at once in plain words. An idempotency key makes a retry return the original receipt. The record and its committed Event are written together.
- **Receipts:** A receipt holds the submitted values, the resulting record, the Form's confirmation message, and how the sender was known. An anonymous Form stores nothing that identifies the sender, including network addresses.
- **Limits:** A flood of submissions is refused with a plain message. One answer per person is offered only when the Form requires signing in or a confirmed email, since a browser cookie cannot keep that promise.
- **Agents:** One pair of tools serves every Form. An agent reads a Form from its link, receiving the Form's own wording, help, choices, requirements, and an answer schema, then submits through the same Action under its person's identity. Tools named for individual Forms, if ever added, are aliases over this pair.

## Boundaries and non-goals

Property constraints own field rules, Page and Collection access owns who may read, and Events own committed receipts. This is not a second forms datastore, a raw endpoint bypass, or a promise that every Form is public. It shares no code with the standalone Agent-Native Forms app, which remains a separate product.

## Acceptance stories

### Return the original receipt on retry

Given the same submission is retried, when the idempotency key matches, then Content returns the original receipt and creates no duplicate record.

### Reject a hidden field from an embed

Given an unauthorized field value, when it is submitted from an embed or agent, then shared validation denies it with the same typed failure.

### Submit without reading the Collection

Given an anonymous Form shared by link, when a person without an account opens it and submits valid answers, then exactly one record is created, the person sees only the Form and its confirmation, and the record states that it was submitted anonymously.

### Keep a draft out of the Collection

Given a signed-in person who has answered part of a Form on one device, when they open it on another device, then their answers are there, and the Collection has no record and no Rule has run until they submit.

### Submit through an agent

Given a person's agent connected over MCP and a Form link, when the agent submits answers with a required value missing, then nothing is saved and every problem is returned at once; when it resends the corrected answers with the same key, then exactly one record exists and its receipt names the person.

## Current evidence

A Form is a Collection's Form View, optionally with a Page of `form-question` Blocks (`templates/content/shared/form-question-block.ts`); its settings, link, receipts, and server drafts live in their own tables. `templates/content/actions/submit-content-database-form.ts` holds the one submission core that the Collection's own Form View, Slack intake, and `submit-content-form` share: it validates every answer with the Collection's existing write rules, returns every problem at once, and writes the record and its receipt in one transaction under an idempotency key. `templates/content/actions/_content-forms.ts` resolves a Form from its link, applies who may answer (anonymous, signed in, or organization members), one answer per person, flood limits, and drafts, and writes link submissions as the Collection's owner so the sender gains no access. `get-content-form` and `submit-content-form` are the agent pair over MCP.

A collection editor adds a Form view and lands on its page: a plain Page inside the Collection, not one of its rows, made by `create-content-form-page` with the questions the view asked. In Content's editor a question is its wording over a preview of its answer box, with no box around it; Required sits beside it and one hover menu holds help text, the placeholder, the kind of answer and the column it saves to. `/` offers new questions by kind and, under "Columns you have", the Collection's columns no question asks yet. A new question gets its own column the moment it is added (`add-content-form-question`), and its wording is that column's name: renaming a question renames only the column's name (`update-content-form-question`), one rename at a time so the last wording wins. The kind of answer changes only while the column holds no answers, and removing a question leaves its column and answers in place. The Collection's Form view renders the same page read-only with live answer fields and submits through the same Action, so it asks exactly what the page asks; a view without a page keeps its own question list and offers to write one.

A collection editor shares the form from the Share form panel, which opens beside Share in the form page's toolbar (and in the page-actions menu on a narrow toolbar) and from the Collection's Form view. It sets who is answering (anonymous, signed in, or signed in and in the Collection's organization, offered only when the Collection has one), one answer per person (only while the form asks people to sign in), whether the form is accepting answers, and the thank-you message, and it copies the link, opens it, or replaces it with a new one after a confirmation. The panel calls `configure-content-form` and `get-content-form-settings`. Its link field and Open link sit inside session replay's blocked area, so a replay of the editor never records the live link.

The link opens `/form/<token>`, a page outside the app's chrome with no sidebar, agent or link into the Collection. Its server response holds no form data: the browser reads the form with `get-content-form` under its own session, so the cached shell can't hand a signed-in form to someone signed out, and the page sends no referrer, so the token doesn't leave with an image or video request. The read shows only the form's page with the questions it asks: blocks that name other pages, collections or people (page and collection embeds, mentions, synced blocks, bookmarks and cards that point into Content, and question blocks for columns the form doesn't ask) are dropped, a link into Content keeps its words but loses its target, and the private images the page itself shows come with links that open just those images for an hour, while any other private image is dropped. A form without a page shows its questions in order with the same answer fields. While a form isn't accepting answers, the read holds only its title, the closed notice and a signed-in sender's own receipts, and Clip playback and draft saves are refused. A Clip on the form's page plays through `get-content-form-clip-playback`, which checks the link lets the reader in and the page shows that Clip before vouching for them to Clips; the form's page ID stays on the server. Choices answer as rows, as the editor shows them. Answers are kept in the browser as people type, with the submission's idempotency key, under whoever is answering (a signed-in account, or signed out), for 30 days or until they're sent; nothing is restored until the session is known, another account signed in to the same tab starts empty, and signing in from the link page moves what was typed signed out to that account once. Signed-in people's answers are also saved to their account with `save-content-form-draft`, one save at a time, so a second device picks them up. The page names who it shows as answering (`answeringAs`: anonymous, or the signed-in email) on its read, its Submit and every draft save and read; when the form would now record or show someone else (the editor switched an anonymous form to Signed in, or another tab signed in a different account), the action refuses with `sender_changed` before reading or writing anything, and the page reads the session and form again, keeps the browser's answers under the account that typed them, says so, and sends nothing more until the person acts. On a second device Submit waits for the account's draft to load, and if it can't load the page says so and offers to try again or go on with the answers shown. Submit writes the exact answers and key to the browser before sending, waits for the last draft save, holds the answers still until the outcome is known, and sends them once with that key, even after a double click, a reload, a dropped connection or a question removed meanwhile, because a send whose outcome isn't known is retried with exactly the answers it sent; refused answers show the Collection's own message at their question and move focus to the first, and a flood, a closed form, a changed form, an ended sign-in and a rotated link each get a plain message. After Submit the person sees the thank-you message; a signed-in person also sees what they sent, and on a form that takes one answer per person sees it instead of the form on a later visit.

A form shows inside any other Page as a `ContentForm` Block (`templates/content/shared/content-form-block.ts`) that holds only the form link's token. Pasting a form's link from the same app on its own line in a Page turns it into the Block, as Clip, Design and Slides links become cards; on a form's own Page the link stays a link, and the Block shows a notice there if an agent writes one. The Block renders the link page's own view (`FormLinkView` in `templates/content/app/components/form-link/FormLinkPage.tsx`) inside the Page at the Page's width, with the same reads, drafts, Submit, thank-you, "What you sent" and refusals, so the Page's readers answer under the form's own rules and receive only what the link page receives; on a public `/p/` Page an anonymous form takes answers from signed-out readers, and the reader's anonymous visitor id never counts as a signed-in sender. The Block stays answerable while its Page is edited; keystrokes in its fields stay in the fields, Enter in a field never submits, and only Submit sends. For someone who can edit the Collection, `get-content-form-location` names the Collection, Form View and Page behind the link (and returns nothing to anyone else), and the Block offers Edit form and Share form. Replacing the form's link stops the Block, which tells the Page's editors the link was replaced and takes the new link in its settings; readers see that the form isn't available there. A form whose Form View or Collection is gone shows "This form is no longer available."

Every record made through a form carries where it came from: a built-in Form column (type `form_response`, added once when the form's Page is made or attached in its settings) reads the record's submission and shows the Form View's name and its sender, the signed-in email or "anonymous", in the table and the record's properties, and as text in exports. The filter menu offers the Collection's forms, so "only this form's answers" is a saved filter; See answers in the Share form panel (`show-content-form-answers`) reuses or adds a table View with that filter and opens it.

Content registers `content.record.created` on core's event bus (`templates/content/server/lib/content-record-events.ts`) and sends it once for each new record of an ordinary Collection, after the record's transaction commits: from the table and agents' row actions (`add-database-item`, `upsert-database-item-by-key`, mail notes), duplication, a page table turned into a Collection, Builder CMS and GitHub sources, and form submissions from the link, inline Blocks, the Form View, agents and Slack intake. Its payload names the Collection and the record, how the record was made (`app`, `agent`, `slack`, `form`, `import`, `duplicate`, `sync`, or `automation` for any record made during an automation run), the Collection's organization when the record was saved, and for a form the Form View, the sender kind and whether the form had taken more than 100 answers in the hour up to this one (organization-only forms never have), never answers or an anonymous sender's identity; a replayed submission or row write sends nothing, and the event's id is derived from the record so a subscriber that dedupes by id sees it once. Each event names the Collection's owner as its owner. Until Content's Rules are built, an event-triggered Automation on `content.record.created` is how work runs on each new record; the Content skill tells agents how to set one up, and only the Collection owner's Automations, in the Collection's organization, run on its records.

`templates/content/actions/content-form-inline.db.test.ts` proves a reader who can't see the Collection gets the form through the Page's Block and nothing of the Collection, that only the Collection's editors learn where the form lives, that a public Page's visitor is asked to sign in to a signed-in form, the Form column's values and filter, the column added when settings attach a page, and See answers, which writes nothing when the Collection moves or the caller's edit access ends while it opens. `templates/content/actions/content-record-events.db.test.ts` proves the event for each path once, after commit, with nothing on resend or for a draft, and each form's hourly count for anonymous, signed-in and organization-only forms, and `content-record-automation.db.test.ts` runs a saved event-triggered automation on it, never again for records made during its run, never past a form's hourly limit, and never for a record saved before its Collection changed organization.

`templates/content/actions/content-form-page.db.test.ts` proves the page's placement, seeding and reuse, adding a question with its column (and once for a retried id), bringing in an existing column, renames that keep other column settings, required, help and placeholder on the page, choices, the kind guard, and that removing a question keeps its column and answers. `templates/content/actions/content-forms.db.test.ts` proves settings and access, the read's limits, all-at-once validation with the Collection's messages, the Collection's own value checks and natural key on both channels, idempotent retry and conflict, a resent key winning every race, refusal when the Form's page or settings change before the write, a link asking only the questions its Form View lists, record-and-receipt atomicity, a purged record taking its receipts with it, an anonymous answer leaving no sender identity in any table, audiences, receipts, one answer per person, flood refusals, drafts and their expiry, and an agent's correct-then-resend flow. `templates/content/actions/content-form-link.db.test.ts` proves a stranger's read of the link holds nothing of the Collection beyond the form and opens only the form page's own private image, that a signed-in form gives nothing to someone signed out, and that a Clip plays through the form only for readers the link lets in and only when the form's page shows it. `content-form-link.db.test.ts` also proves that a page naming who it shows as answering gets `sender_changed`, with nothing read or written, when the form switches from anonymous to signed in or another account is signed in under it. `FormLinkPage.test.tsx` and `ShareFormPanel.test.tsx` cover the link page's states, browser and account drafts, one send per key, a send retried unchanged after its questions change, Submit waiting for the account's draft, the page's response to `sender_changed`, a failed refresh that keeps the form and its answers while a refusal still shows, new image links that leave the field being typed in alone, refusals at the question, the panel's settings, and that the panel's link sits inside session replay's blocked area. Not yet proven: the Rule handoff (Content's Rules aren't built; the event above is what a Rule would run on), an event that survives a server crash between a record's commit and its send, and screen-reader runs with a real assistive technology.

## Proof plan

1. Define one Form and submit it from its Form page, from a Form shown inside another Page, and from an agent.
2. Test anonymous and signed-in answering without Collection read access, drafts across reloads and devices, validation, permissions, idempotency, receipts, limits, and Rule handoff.
3. Run keyboard, screen-reader, and phone-width completion flows with rejected-field recovery.

## Open questions

How an agent finds a Form nobody gave it a link to, whether owners can see unfinished drafts, and how file uploads work inside a draft.
