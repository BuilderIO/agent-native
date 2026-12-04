---
record_type: "capability"
spec_version: 2
id: "content.source.sync-policy"
name: "Source sync policy"
user_promise: "Each connected Source declares one plain-language policy for refresh and write-back: View only, Keep in sync, or Review before write-back."
primary_user_job: "Connect work that remains trustworthy without deciding on every edit whether it should leave Content."
kind: "primitive"
state: "in_progress"
publicness: "public"
availability: "configured"
dependencies: ["content.source.catalog", "content.event.committed"]
related_features:
  [
    "content.feature.trust-your-connected-sources",
    "content.feature.bring-your-local-work",
  ]
roadmap_boundary: "feature"
acceptance_summary: "A Source has one inspectable policy, applies only authorized compatible changes through its declared ownership routes, stops real conflicts for review, and records receipts without confusing queued, failed, or unreviewed work with synchronization."
proof_requirements:
  [
    "Policy selection and enforcement through shared Actions and the interface",
    "Per-field or representation ownership, access intersection, base revisions, deterministic routing, conflict, retry, and receipt behavior",
    "End-to-end View only, Keep in sync, and Review before write-back workflows with provider-side verification",
  ]
evidence:
  [
    "templates/content/actions/_github-source.ts",
    "templates/content/actions/_github-source-freshness.ts",
    "templates/content/actions/github-source.db.test.ts",
    "templates/content/shared/github-source.spec.ts",
    "templates/content/actions/create-github-collection.ts",
    "templates/content/actions/_github-pull-requests-source.ts",
    "templates/content/actions/create-github-pull-request-collection.ts",
    "templates/content/actions/add-github-pull-requests.ts",
    "templates/content/actions/github-pull-requests-source.db.test.ts",
    "templates/content/app/components/editor/database/github-availability.ts",
    "templates/content/app/components/editor/database/GitHubSourcePanel.tsx",
    "templates/content/app/components/editor/database/GitHubSourceStatusLine.tsx",
    "templates/content/app/components/editor/database/GitHubSourceStatusLine.ui.test.tsx",
  ]
superseded_by: null
last_reviewed: "2026-12-01"
---

# Source sync policy

## Why this exists

Connected work should not turn every ordinary edit into a synchronization
dialog. People need to understand whether Content is only showing a Source,
keeping compatible work aligned automatically, or preparing a deliberate
outbound review. A familiar access role such as **Can view** answers who may
read Content; it does not answer whether Content may write to a provider.

## Example workflow

An editor connects a collection whose body is provider-owned and whose
annotations are Content-owned. They choose **Review before write-back**. A
body edit becomes one typed outbound change set with its base revision, while
an annotation saves in Content immediately. After review, the provider accepts
the body change and Content records a receipt. If the provider changed the
same body incompatibly, automatic application stops and the editor sees a
typed conflict rather than a plausible but incorrect "synced" state.

## Product contract

### Configure once, follow predictably

- Every Source declares exactly one user-facing policy: **View only**, **Keep
  in sync**, or **Review before write-back**. Adapters may offer only the
  policies their certified capabilities can honor.
- **View only** refreshes authorized inbound Source changes into Content and
  never writes Content-originated changes back to that Source.
- **Keep in sync** automatically applies compatible, authorized inbound and
  outbound changes. It is not permission for last-writer-wins: a real conflict
  stops automatic application for review.
- **Review before write-back** may refresh inbound changes according to the
  adapter contract, but bundles Content-originated changes into a typed,
  reviewable outbound change set before provider mutation.
- The policy configures synchronization, not human access. An operation must
  satisfy Content access, Source scope and approval, adapter capability,
  provider grant, field or representation ownership, and the selected policy.
  Passing one layer never implies the others.

### Ownership routes one edit once

- Each Source-backed value declares its Source/property or representation
  identity, baseline, writable directions, and conflict rule. A Source can own
  a body while Content owns comments, view configuration, or other native
  metadata on the same Page.
- An ordinary edit follows that declared route without repeated prompts. A
  Collection membership or a Query projection never fans the edit out to other
  Sources; intentional multi-destination work belongs to an explicit Rule,
  mirror, or Automation with per-destination outcomes.
- A computed, aligned, or otherwise ambiguous projection is read-only until an
  authorized unambiguous route is declared. Creating through a composite
  surface requires one inferable target or a choice of target.
- Provider lifecycle transitions, including publication, remain separate
  guarded operations. Editing content or successfully syncing it never
  silently changes Draft, Published, or another provider lifecycle state.

### Conflict, retry, and receipts tell the truth

- Outbound work carries the relevant base revision and identity. The adapter
  checks freshness before applying it; an incompatible upstream change becomes
  a visible conflict or rebase/review state, not a silent overwrite.
- A queued change is waiting for authority or transport and is not synced. A
  reviewable change is not sent until approved. A failed or unknown outcome is
  distinguishable from a provider-confirmed success.
- Each attempt records actor, origin, policy, affected representations, base,
  destination outcome, and a provider receipt when available. Retrying uses
  stable operation identity so a recovered request does not duplicate effects.

## Boundaries and non-goals

- The Sources catalog owns Source discovery, approval, scope, and connection
  metadata. Adapters own provider-specific operations and certification.
- Human roles and Page/Collection access are owned by the access capabilities;
  this policy adds no second permission system.
- Portable representations and unknown-data preservation belong to faithful
  round-tripping. This record decides when a permitted write may travel, not
  how every provider format is encoded.
- This Capability does not promise every adapter automatic bidirectional sync,
  offline write queue, lifecycle transition, or generic conflict UI.

## Acceptance stories

### Keep compatible work synchronized without accidental publication

Given an authorized writable Source with **Keep in sync** and compatible
field ownership, when an editor changes a supported Source-owned field, then
the adapter applies the change once, records an Event and provider receipt,
and leaves provider publication state unchanged.

### Stop a genuine conflict instead of overwriting it

Given a queued outbound change based on revision A and an incompatible provider
change since A, when synchronization resumes, then Content marks the work as a
typed conflict for review, preserves both inputs, and does not report it as
synced or retry it as if the base still matched.

### Keep reviewable write-back reviewable

Given a Source configured for **Review before write-back**, when an authorized
editor changes two compatible provider-owned representations, then Content
creates one typed change set with both changes and their bases; no provider
mutation occurs until the required review decision succeeds.

## Current evidence

GitHub folders are the first Source whose **View only** policy holds end to
end. `templates/content/actions/_github-source.ts` brings a branch's Markdown
files into a Collection as Pages, resumably, renaming and trashing Pages as
files move or disappear, and Content refuses edits to those Pages with the
reason. `templates/content/actions/_github-source-freshness.ts` brings in
pushes on a background sweep and before stale reads, so nobody has to ask.
`GitHubSourceStatusLine.tsx` shows where the Pages come from and when they
last updated, with the synced commit behind Details and the specific problem
when one stops refresh. Sources says before any typing whether a Collection
can take a folder and why not (`github-availability.ts`), and
`create-github-collection.ts` makes a new Collection for the folder instead. `actions/github-source.db.test.ts`,
`shared/github-source.spec.ts`, and the status line's UI tests exercise these
paths through shared Actions and the interface.

GitHub pull requests are the second **View only** Source, and the first whose
ownership is split by field rather than by Page.
`templates/content/actions/_github-pull-requests-source.ts` fills a Collection
with the pull requests a GitHub search finds, plus any added by link through
`add-github-pull-requests.ts`; those stay after they merge or close, so a
relation to one keeps its row. GitHub owns each row's title and its columns
(Repository, State, Review, Checks, dates, and Days open), which Content shows
read-only, while the Page body, comments, and Content-only columns stay
Content's. Rows the search stops finding move to Trash only when the whole
search was read, and only if GitHub still shows their pull requests. The same
freshness paths check GitHub before a read more than a minute stale, and the
background sweep checks each link every five minutes, since a check reads
every pull request again. `create-github-pull-request-collection.ts` makes one,
and `actions/github-pull-requests-source.db.test.ts` exercises it.

Existing change sets, guarded writes, source metadata, local synchronization,
and audit records remain useful donor machinery. No Source yet offers **Keep
in sync** or **Review before write-back**, and nothing proves ownership-aware
routing, conflict handling, or receipts for outbound writes. This Capability
is therefore `in_progress`.

Since mid-November, Collections synced from GitHub, Builder, or Notion show their sync state the same way: one status line, a Sources panel, a page banner, and Unlink. Builder body sync picks up rows a stopped run left claimed, a disconnected source's rows stop showing as syncing, local-file saves change only the lines an edit owns, the Files tree refreshes when a live folder adds or removes files, and a deleted local file's page moves to Trash rather than becoming a cloud page.

## Proof plan

1. Exercise each policy through shared Actions and the interface with
   authorized and unauthorized read, write, review, and lifecycle requests.
2. Verify per-field and representation ownership, projected-value routing,
   multi-membership non-fan-out, base checks, retries, idempotency, and durable
   receipts under refresh, disconnect, and restart.
3. Create compatible concurrent changes and incompatible conflicts for at least
   two independently certified adapters; verify neither generic behavior nor a
   provider success is inferred from the other.
4. Run access, approval, grant, capability, and policy intersection tests
   through searches, Queries, agents, UI edits, and background work.

## Open questions

- The advanced presentation of directional read, watch, and write controls is
  still open, provided it cannot contradict the three plain-language policies.
- The common conflict-resolution vocabulary and retention rules for provider
  receipts need design alongside the review surface.
