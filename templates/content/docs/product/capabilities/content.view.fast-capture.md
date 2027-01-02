---
record_type: "capability"
spec_version: 2
id: "content.view.fast-capture"
name: "Fast keyboard capture"
user_promise: "Keyboard-fluent List and Table capture"
primary_user_job: "Capture and revise a record at keyboard speed without leaving the current authorized View."
kind: "surface"
state: "in_progress"
publicness: "public"
availability: "universal"
dependencies: ["content.view.query", "content.agent.action-parity"]
related_features:
  [
    "content.feature.see-your-information-your-way",
    "content.feature.run-projects-your-way",
  ]
roadmap_boundary: "feature"
acceptance_summary: "List and Table capture create and edit canonical records through the shared Action surface, preserve keyboard focus, and roll back an unsuccessful optimistic update visibly."
proof_requirements:
  [
    "Keyboard-only create, edit, Enter, Tab, escape, navigation, and focus-return coverage",
    "Shared Action authorization, validation, history, error, and optimistic rollback coverage",
    "Real-interface assistive-technology and concurrent-refresh workflow",
  ]
evidence: []
superseded_by: null
last_reviewed: "2026-12-15"
---

# Fast keyboard capture

## Why this exists

Quick capture keeps a small thought from becoming a ceremony while retaining the
Collection's rules and the record's canonical identity.

## Example workflow

An editor tabs to the last row of a filtered List, presses Enter, types a title,
and moves through editable cells with Tab. A rejected change returns focus and
an explanation; it does not leave a convincing but unsaved row behind.

## Product contract

- List and Table are keyboard editors of canonical Collection records, not local drafts.
- Enter, Tab, arrow navigation, escape, selection, and focus restoration are predictable and accessible.
- Creation and edits use the same authorized Action, validation, Events, history, and failure behavior as an agent.
- Optimistic UI is reversible; denied, invalid, stale, or unavailable work is visibly distinct from success.

## Boundaries and non-goals

View-derived creation defaults own contextual seeds. This Capability does not define
bulk editing, a new inline data store, or a permission bypass.

## Acceptance stories

### Capture a record without a mouse

Given an editable List, when a person enters a title and tabs through a writable field,
then one valid canonical record is created and focus advances predictably.

### Recover from a rejected edit

Given an optimistic inline edit that fails validation, when the Action rejects it, then
the rendered value rolls back, focus remains useful, and the failure is announced.

## Current evidence

Collection tables accept new rows, inline cell edits, and bulk edits across a Shift-clicked range of rows, applied before the save answers and rolled back for any row the server refuses. Behind the Keyboard editing Lab, a Table moves one cell per arrow key, edits a cell on Enter or the first typed character (accents and input-method text included), saves with Enter or Tab, restores the old value on Escape, opens a row with Ctrl or ⌘ Enter, and leaves on Escape then Tab; select lists keep their value on an untouched Enter and put choices that start with the typed text first. The key handling lives in the toolkit data grid. There is still no keyboard-only row creation with View-derived defaults, no List capture, and no proof of rollback or recovery for refused capture. This Capability is `in_progress`.

## Proof plan

1. Test keyboard creation and editing across List and Table with validation and permissions.
2. Verify Action/UI parity, Events, history, stale writes, rollback, and reload.
3. Exercise screen-reader announcements, focus order, and concurrent result refreshes.

## Open questions

Multi-cell paste and block selection need interaction design.
