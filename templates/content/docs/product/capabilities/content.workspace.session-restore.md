---
record_type: "capability"
spec_version: 2
id: "content.workspace.session-restore"
name: "Session resumption"
user_promise: "Content reopens the authorized object and focused View a person was using without requiring them to reconstruct the route."
primary_user_job: "Resume interrupted work quickly without reopening stale, deleted, or newly unauthorized information."
kind: "surface"
state: "in_progress"
publicness: "public"
availability: "universal"
dependencies: ["content.workspace.working-set"]
related_features: ["content.feature.find-your-place-again"]
roadmap_boundary: "feature"
acceptance_summary: "Session restoration reopens the last authorized object and focused saved or personal View after a normal interruption, discarding stale or inaccessible UI state safely."
proof_requirements:
  [
    "Restart restoration of focus, View configuration, selection, and authorized route coverage",
    "Deleted, stale, changed-permission, unavailable, and cross-context invalidation coverage",
    "Real-interface reload, crash/restart, keyboard focus, agent-context, and recovery workflow",
  ]
evidence:
  [
    "../../../actions/resolve-content-landing.db.test.ts",
    "../../../app/lib/content-landing.test.ts",
    "../../../app/components/editor/DocumentAccessScreen.test.tsx",
    "../../../e2e/unreadable-page-link.spec.ts",
  ]
superseded_by: null
last_reviewed: "2026-12-03"
---

# Session resumption

## Why this exists

Returning to work should feel like a held thread, not a scavenger hunt—and never like a
resurrection spell for information a person may no longer open.

## Example workflow

An editor leaves a focused Timeline View, restarts the application, and returns there.
If the Page was deleted or access changed, Content opens a safe fallback and explains it.

## Product contract

- Session state stores UI references and focus, never a substitute copy of object truth.
- Restoration reauthorizes every target before reopening it and drops invalid state safely.
- Saved or personal View focus restores when still authorized; ephemeral renderer state is bounded.
- Recovery distinguishes normal restoration, missing target, denied target, and unavailable source.
- At the private `/home` route, Content restores the last authorized Page or Database View the person opened, in whichever space it lives; renaming a Page does not move that place. A saved View the Database no longer has is left out, so the Database opens on the View it would show on any visit. When no saved Page exists or the target is no longer available, it creates or reuses one private, editable Personal `Welcome to Agent-Native Content` Page.
- Explicit Content-space switches restore that person's last authorized Page or Database View in the selected space. A missing saved View may use that Database's current valid View; an unavailable Page or Database falls back to a real welcome Page created through the space's ordinary permissions.
- A person who can view a space but cannot create its personal welcome fallback sees a permission-aware landing with Files still reachable.
- Explicit Page links take precedence over root-route restoration. A fallback does not reveal the unavailable Page's title, preview, or owning context.
- An explicit Page link the person can't open stays on its URL and says what's true. A Page that exists but isn't shared with them shows "You don't have access to this page" with the signed-in account, a way to their own landing, and Switch account. A Page that doesn't exist shows "This page doesn't exist" with a way to their landing. A trashed Page shows "This page is in the trash" only to people who could open it, with Restore for those who can restore it; to everyone else it reads as missing. It never opens another Page in its place.

## Boundaries and non-goals

Working set owns persisted UI state. Session restoration is not a guarantee to preserve
every inactive renderer, unsaved local draft, or unauthorized content.

## Acceptance stories

### Resume an authorized View

Given an editor focused on an authorized saved View, when the app restarts normally, then
Content reopens that object and View with a usable focus target.

### Discard revoked state

Given saved state for an object whose access is revoked, when the session restores, then
Content omits the object and does not reveal its title, preview, or prior selection.

### Give a new person an honest starting place

Given a person with no saved Content location but with organization-visible Pages, when they open `/home`, then Content opens one private Personal welcome Page instead of selecting an arbitrary organization Page.

## Current evidence

Content saves each person's last location per space as references only: a page, and for a collection its Database and View. `/home` asks where to land alongside the session check and reopens the last page or Database View the person can still open, leaving out a View the Database no longer has; switching spaces reopens that space's last page or Database View, using the Database's current View when the saved one is gone. Every target is reauthorized first. A deleted, trashed, or inaccessible target falls back to a real Welcome page created through the space's ordinary permissions without revealing the missing page, and concurrent first landings reuse one Welcome page. An explicit link to a page the person can't open stays on its URL and says whether it isn't shared, doesn't exist, or is in Trash.

Action tests cover per-space isolation, current Files membership, a missing Database, authorization before restoring, deleted and trashed targets, Welcome creation and reuse, the account each answer belongs to, and restoring a saved View at `/home` along with a deleted View or Database. An end-to-end test covers links to unreadable pages. Real-interface passes covered a first switch, Welcome creation, restoring the previous Personal page, and at `/home` a View opened from a link, a deleted View, and a renamed Collection. Missing: proof that focus and selection inside a View restore, and proof across a full restart and a revoked permission. This Capability is `in_progress`.

## Proof plan

1. Test normal restart, focused Views, selections, and bounded renderer restoration.
2. Test deleted, stale, denied, unavailable, and cross-context state invalidation.
3. Exercise reload/crash recovery, keyboard focus, agents, and accessible explanations.

## Open questions

The first Page-level fallback order is settled. Full saved View, selection, and renderer-state restoration remains to be designed and proven.
