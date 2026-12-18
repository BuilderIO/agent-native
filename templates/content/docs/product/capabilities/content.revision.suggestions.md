---
record_type: "capability"
spec_version: 2
id: "content.revision.suggestions"
name: "Suggestions"
user_promise: "Suggested changes remain authored pending Revisions until an authorized person accepts, rejects, defers, or supersedes them."
primary_user_job: "Propose reversible human or agent work without mutating the canonical Page before review."
kind: "primitive"
state: "in_progress"
publicness: "public"
availability: "universal"
dependencies: ["content.diff.in-place", "content.history.queryable"]
related_features: ["content.feature.review-changes-in-place"]
roadmap_boundary: "feature"
acceptance_summary: "Suggestions preserve authored pending Revision identity, target/basis, scope, permissions, conflict state, and durable disposition through in-place review and History."
proof_requirements:
  [
    "Pending Revision identity with actor, time, origin, target, basis, and change set",
    "In-place typed review and Event/History disposition",
    "Permission, author edit window, stale basis, and conflict behavior",
    "Human/agent parity, concurrent review, recovery, and notification coverage",
  ]
evidence:
  [
    "templates/content/app/components/editor/DocumentEditor.tsx",
    "templates/content/app/components/editor/ThreadSuggestion.tsx",
    "packages/core/src/review/suggestions/actions.ts",
  ]
superseded_by: null
last_reviewed: "2026-12-01"
---

# Suggestions

## Why this exists

People and agents need room to offer work before it becomes canonical. A suggestion is a real authored proposal, not an ephemeral chat message or a secret second document.

## Example workflow

An agent proposes edits to an article and its metadata. The proposal remains pending as one authored Revision. The editor accepts stronger passages, rejects an incorrect Property change, leaves another suggestion pending, and can later see every decision in History.

## Product contract

- A Suggestion is a pending logical Revision with stable identity, author, authority/origin, time, targets, observed basis, typed change set, and disposition.
- Human and agent suggestions use one model; neither receives a private document or review path.
- Pending suggestions do not mutate canonical target state until authorized acceptance.
- Author editing follows an explicit time/permission policy and preserves visible history rather than erasing the proposal.
- Acceptance, rejection, deferment, supersession, conflict, and expiry are durable Events/History states.
- A stale target exposes rebase, refresh, or conflict behavior; it never silently applies to a moved target.

## Boundaries and non-goals

- Suggestions are not every Event, snapshot, or named Page Version.
- This record does not define filtered-set review or AI summaries.
- A pending suggestion does not widen access to its target or its underlying evidence.

## Acceptance stories

### Keep a proposal pending until review

Given an agent proposes a Block and Property change, when the proposal is created, then the canonical Page is unchanged and the editor can inspect one attributable pending Revision in place.

### Handle a moved target without overwrite

Given an editor changes a target after a suggestion's observed basis, when another reviewer accepts the suggestion, then Content presents a rebase, refresh, or conflict state and does not silently overwrite the newer canonical change.

## Current evidence

Suggestions now ship for document text in the ordinary editor, including Suggesting-mode autosave, nested-block edits, grouped phrase replacements, explicit failure when an accept cannot be placed, and comment-thread AI review. November added Suggesting in every Blocks field tab, formatting suggestions on table cells and callouts, accepting a suggestion in a table cell while the page is open, a selection-toolbar Suggest edit, cards that say each change as a sentence, keyboard access to Accept, a stated reason when Suggesting mode refuses an edit, and agent suggestions linked to the comments they answer. This is `in_progress`: the repository does not yet prove the full pending-Revision contract, typed Property and Block review, durable disposition, or conflict behavior across Content.

The document-markdown slice now supports amendments through the shared `update-resource-suggestion` Action. The author must still have commenter access, the suggestion must remain pending, and its canonical basis and observed proposal revision must match. An amendment may name a newer `baseRevision` its operations were written against; it must be the Page's current revision, and the suggestion moves onto it. An amendment edits only what the suggestion already edits, so it can't move a suggestion to another Blocks field. An amendment preserves the suggestion and discussion identities and records its before/after state in durable history without writing canonical content. Acceptance checks the viewed proposal revision so an author cannot change what a reviewer accepts after the reviewer has read it. The editor's reopen path is limited to the author's own human-authored, single-operation markdown suggestions.

Focused core amendment and Content adapter tests cover author/access checks, stale basis and proposal revisions, amendment/decision races, exact retry receipts, additive schema preservation, and unchanged canonical content. These checks do not establish generic typed Revision support, a user-visible amendment-history viewer, Notifications, or deployment acceptance.

In Suggesting mode, the editor saves as the author types: after a short pause, and when the window blurs or the page is hidden, the author's drafted changes become pending suggestions. Continued typing amends the same suggestion; deleting a saved suggestion's text withdraws it. Its author can do that with commenter access, and a withdrawn suggestion leaves review entirely, unlike one a reviewer rejects. A comment made on draft-only suggested text joins that suggestion's thread instead of anchoring a Page comment to text the canonical Page does not contain.

Saving never ends Suggesting mode; only the author's own switch does. Reloading a tab reopens the Page in the mode that tab left it in. While the author suggests, the editor never writes the canonical Page or replaces the author's draft with it, even when another tab or an agent changes the Page mid-session. When that happens, the author's saved suggestions stay in the draft on the newer Page, so words typed next to one amend it and read on from it. When the change touched one of them, or a reviewer decided one, the draft starts again on the newer Page and they show as saved marks.

Agents propose body suggestions through `suggest-document-edit` (Content action, `mcpTool` with a fully typed agent input schema): the agent supplies the document id, its `baseRevision` from `get-document`, an `idempotencyKey`, and exact find/replace text; the action resolves the match, builds the full before/after Markdown payload and the contextual anchor, and delegates to `create-resource-suggestion-proposal` so access, idempotent replay, threads, and notifications stay in one path. Malformed or stale calls fail with errors that name the fix (`SUGGESTION_FIND_NOT_FOUND`, `SUGGESTION_FIND_AMBIGUOUS`, `SUGGESTION_EDIT_PROTOCOL_REQUIRED`). An edit that answers a comment names it with `commentId`; Content checks that the comment is open and on the page body, then saves the comment, its thread and a link to it with every piece, so each card shows a Source comment link as an Ask AI suggestion's does. Only a suggestion bound to an Ask AI request is reviewed inside its thread. The generic action's Markdown payload errors also state the expected object shape. Focused Content db tests cover creation, idempotent replay, missing and ambiguous finds, the external-caller protocol, and proposals on ordinary database-item Pages. Acceptance tests cover primary Blocks-field reconciliation across multiple collection memberships.

Several `suggest-document-edit` calls can make one review. Each call that makes or joins a review returns the review's `proposalId` and `summary` (the review's title, which Content writes when the agent gives none), plus a `message` naming both for clients that read only text. A later call on the same Page that passes that `proposalId` and the same `summary` adds its edit to the review. A call with a different summary, or from a caller who didn't start the review, is refused with `SUGGESTION_PROPOSAL_MISMATCH`, which says to pass the returned summary unchanged or leave `proposalId` out to start a new review.

`create-resource-suggestion` accepts `supersedes`: the author's own earlier pending suggestions on the same resource become `superseded`, with a durable decision record and resolved discussion, in the same transaction that creates the replacement. Already decided suggestions are left alone, another author's or another resource's suggestion is refused, and an exact retry replays without superseding twice (`supersede.spec.ts`). Content uses it so a revised Comment AI proposal replaces the requester's earlier pending one from that thread. `create-resource-suggestion-proposal` accepts the same `supersedes` list, so a revised proposal of several edits replaces every pending edit of the one before it in one step.

Comment AI proposals use the same small-edit builder as `suggest-document-edit`. `create-comment-ai-suggestion` takes a list of exact find/replace edits; each is cut down to the words that change, so a request like "hyphenate it throughout" becomes one small suggestion per occurrence instead of one replacement that strikes through and re-inserts the unchanged text between them. A paragraph the edits mostly rewrite, with more words struck and inserted than kept, stays one suggestion instead, so the editor reads the old paragraph and the new one rather than a strike every few words (`suggestion-diff.test.ts`). Several edits are created as one proposal, and the comment thread shows its summary once above a word diff of each edit, with per-edit Accept and Reject plus Accept remaining and Reject remaining. A thread that asked an agent for the suggestions also offers Accept and resolve, which accepts every pending edit and resolves the thread once they land (`comment-ai-flow.test.ts`, `ThreadSuggestion.test.tsx`, `CommentsSidebar.interaction.test.tsx`).

## Proof plan

1. Create, edit, submit, accept, reject, defer, supersede, and expire human and agent suggestions.
2. Test author windows, target permissions, access changes, Notifications, History, and recovery.
3. Race concurrent author edits, reviewer decisions, target edits, and retries.
4. Verify typed body/Property/Block rendering through UI and shared Actions.

## Open questions

The document-markdown author edit window is pending status plus current commenter access and an unchanged basis, or the Page's current revision when the amendment names it. Author editing across other target types, the amendment-history presentation, and rebase UX remain open. Pending identity, durable disposition, and no-silent-overwrite behavior are settled.
