---
record_type: "capability"
spec_version: 2
id: "content.source.adapters"
name: "Source adapters"
user_promise: "Local, native, and provider Sources use one typed contract while each adapter proves only the operations it can safely perform."
primary_user_job: "Use connected work through one Content experience without losing its provider identity, authority, or meaning."
kind: "primitive"
state: "in_progress"
publicness: "public"
availability: "configured"
dependencies: ["content.source.catalog", "content.source.sync-policy"]
related_features:
  [
    "content.feature.connect-your-sources",
    "content.feature.trust-your-connected-sources",
    "content.feature.bring-your-local-work",
    "content.feature.read-and-annotate-anything",
    "content.feature.cite-what-you-found",
    "content.feature.move-without-starting-over",
  ]
roadmap_boundary: "feature"
acceptance_summary: "Adapters declare and certify their read, watch, write, create, move, delete, review, publish, fidelity, and bridge requirements; shared Content behavior routes through those declarations and preserves provenance, ownership, conflicts, and truthful outcomes."
proof_requirements:
  [
    "Typed adapter declaration, validation, and action routing for identity, provenance, ownership, capabilities, policy, and receipts",
    "Independent certification of declared operations, authorization, conflict, retry, and unknown-data behavior for each adapter",
    "Cross-adapter interface and Action workflows that distinguish unsupported, unavailable, queued, failed, conflicted, and provider-confirmed states",
  ]
evidence: []
superseded_by: null
last_reviewed: "2026-12-01"
---

# Source adapters

## Why this exists

People should be able to work with local folders, native Content data, and
provider collections without treating every integration as a separate product.
The common experience must not erase the important differences: which system
owns a representation, what a provider permits, whether a device is available,
and what Content cannot safely interpret.

## Example workflow

A team selects two provider collections and one local folder from the Sources
catalog. Content shows them in one Query while retaining each result's origin.
An edit to a mapped writable field routes to its one declared adapter; an
unknown provider component remains preserved and read-only; a local-only
operation reports that the current device lacks bridge authority. The Query is
not a new owner and does not send the same edit to all three Sources.

## Product contract

### One contract, declared capabilities

- A Source adapter declares stable Source and item identity, provenance,
  supported representations, field ownership, freshness/baseline behavior,
  authenticated grant requirements, and its certified operations.
- Operations are explicit rather than implied by a connection: read, watch,
  write, create, move, delete, review, publish, fidelity/export behavior, and
  whether a trusted local bridge is required.
- Content exposes only operations that pass the adapter declaration and the
  current access, approval, grant, policy, and device checks. Unsupported and
  unavailable are distinct states; neither is represented as an empty success.
- UI, agents, automations, and APIs use the same typed Action surface and see
  the same capability decision. Adapters do not receive private mutation paths.

### Preserve one owner and one route

- Adapter bindings connect an external item to stable Content identity without
  making the provider the Page's identity or copying it into a rival datastore.
- Source-owned fields and representations retain their adapter identity;
  Content-owned properties, comments, memberships, views, and collaboration
  remain Content-owned unless explicitly mapped otherwise.
- Queries and Views project adapter-backed records but do not own canonical
  values or provider write authority. An edit routes only through an
  unambiguous authorized binding; ambiguous projections are read-only.
- Provider lifecycle actions such as publish are declared separately and remain
  guarded. An adapter's ordinary write capability never implies publish.

### Certify behavior, not a provider name

- An adapter may implement a narrow subset of the contract. A read-only source
  can certify refresh without claiming write or review; a local adapter may
  require a bridge for watch or physical writes.
- Certification tests each declared operation's identity, authorization,
  policy, base revision, conflict, retry, receipt, and fidelity behavior.
  Passing one adapter's tests is evidence for that adapter, not generic proof.
- Adapters preserve provider-owned structures they cannot safely render or edit
  through the faithful round-tripping contract. They must not flatten unknown
  data into a normal editable representation.

## Boundaries and non-goals

- The Sources catalog owns governed discovery and connection records; sync
  policy owns user-facing write-back modes; this record owns the provider and
  local implementation boundary between them.
- Provider-specific codecs may define exact format mappings. They cannot widen
  the generic adapter promise without independent contract proof.
- Adapters are not a second access system, a generic REST proxy, or a promise
  that all providers support the same operations.
- Git branches, commits, pull requests, and provider publishing may be
  adapter-specific review or lifecycle work; they are not universal Versions.

## Acceptance stories

### Route an edit to its sole declared owner

Given a Query containing records from two writable Sources and one read-only
Source, when an editor changes an unambiguously mapped field on one result,
then only that result's authorized adapter receives the change, the other
memberships do not fan out, and the receipt identifies the destination.

### Reject an unavailable operation honestly

Given a local Source whose current client lacks its required bridge, when a
person asks to reveal or immediately write a local-only file, then Content
reports the unavailable device capability and offers the applicable route; it
does not claim the operation completed or make unrelated Content work fail.

### Keep unknown provider content intact

Given an adapter reads a provider representation containing an unsupported
component, when an editor changes a separately mapped supported field and the
adapter writes it back, then the unsupported component survives with its source
identity and the adapter's receipt records the actual provider result.

## Current evidence

Content has source-backed data, provenance, local material, and provider
adapters that are valuable substrate. Existing provider-specific behavior does
not yet certify the common declaration model, every operation, or cross-source
authorization and fidelity behavior. This Capability remains `in_progress`.

The bounded Builder OAuth consumer requests general content read/write scopes,
uses the existing models, query-data, and Write API routes, and binds
subsequent mutation calls to the Builder space observed during source refresh.
Sources never fall back to deploy keys; only the separate Builder docs sync
still uses them. Focused client tests cover general OAuth precedence, Publish
grant separation, the absence of a deploy-key fallback, raw draft-inclusive
enumeration, exact-entry reads, cross-space rejection, and ambiguous writes
without replay. This is adapter substrate, not
certification: Builder model discovery remains developer/admin-only, indexed
reads do not expose the editable autosave head, and the Write API has no
conditional write.

Existing-entry Builder writes are guarded on the Content side. Review records
the entry's Builder `lastUpdated` from the last refresh, and a later refresh
that moves it makes the review stale. Immediately before each existing-entry
write, Content reads the live entry through the bound OAuth content API and
blocks without writing when either `lastUpdated` is missing. When the live
`lastUpdated` differs from the reviewed value, publish and unpublish block; a
save blocks only when a field it writes no longer holds the value it was
reviewed against, or when the body changed. This narrows the overwrite window
but does not close it: a Builder save that lands after that read and before
Content's write reaches Builder is still overwritten. Closing that window would
need a conditional write in Builder's API, which is out of scope. Unsaved
Builder editor state is not visible to the check. Focused execution tests cover
it; it has not been exercised against a live Builder space. New-entry creation
keeps its existing intent-reconciliation path.

A save that should not change what is live is chosen from the publication
state that live read reports. A draft entry gets a plain save, which Builder's
reads return. A published entry gets an autosave, which Builder keeps out of
its reads until someone publishes it there, so Content records the live value
each saved field replaced and keeps its saved value through refreshes while
Builder still reports that live value. Once Builder publishes, discards, or
changes that field, unpublishes the entry, or reports no unpublished changes,
Builder's value wins. A draft published between the live read and the write
takes the change live, and the execution summary says so. Unpublished changes
someone else made in Builder are not visible to the reads, so a conflict with
them is not detected.

Each Builder row shows its Builder status in a read-only system property. When
the source publishes updates and allows publication changes, picking Published
or Draft there stages a publish or unpublish for that entry; nothing reaches
Builder until the source review pushes it with that transition selected, and an
unpublish still needs its confirmation. The staged change survives refreshes
until Builder reports the target status, and clears when someone picks the
entry's current status, turns publication changes off, or executes any publish
or unpublish for the entry. A staged publish sends Content's saved but
unpublished values with it, reviewed against Builder's live values. Published
can't be picked while Builder reports unpublished changes Content didn't make:
those live in Builder's editor, so only Builder can publish them. Disconnecting
the last Builder source removes the status property and its shared view
references; a personal view filter on it is not cleaned up.

Prepared requests and receipts use identity-bound private blobs with verified
readback; SQL stores compact opaque references. Exact replacement and deletion
cleanup runs after confirmed database success; ambiguous outcomes retain
evidence. A crash before pointer persistence can leave an unreachable blob; no
general garbage collector is added.

Since August, more provider paths ship. A Collection can be made or filled from a GitHub folder with a preview, follows the folder on its own, and keeps the folder's images private to their pages; another kind of Collection follows a repository's pull requests. Notion export zips import as nested pages. A connected local folder becomes a source-backed space whose subfolders show in Files; saves keep the file's own Markdown and change only the edited lines, and a deleted file's page moves to Trash. Collections synced from GitHub, Builder, or Notion share one status line, a Sources panel, a page banner, and Unlink. These remain provider-specific paths: the common declaration model and per-adapter certification are still open.

## Proof plan

1. Validate adapter declarations and Action routing for a read-only provider,
   a writable provider, native Content, and a bridge-dependent local Source.
2. Certify every declared operation independently, including denied grants,
   stale bases, conflicts, retry after interrupted delivery, and provider
   receipts; assert undeclared operations cannot be invoked.
3. Test identity/provenance, field ownership, Query routing, access-first
   results, unknown preservation, and lifecycle separation across adapters.
4. Complete real-interface connection, refresh, edit, review, failure, and
   recovery flows with assistive-technology and keyboard coverage.

## Open questions

- The exact adapter declaration schema and certification fixture format remain
  implementation work.
- Which provider operations graduate from review-only to automatic support must
  be decided adapter by adapter after certification.
