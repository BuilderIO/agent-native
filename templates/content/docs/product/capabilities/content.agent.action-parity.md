---
record_type: "capability"
spec_version: 2
id: "content.agent.action-parity"
name: "Agent and UI parity"
user_promise: "Humans and agents use the same operations and visible state"
primary_user_job: "Use an agent to do ordinary Content work with the same authority, validation, and truthful result a person would receive."
kind: "primitive"
state: "in_progress"
publicness: "public"
availability: "universal"
dependencies: []
related_features:
  [
    "content.feature.durable-foundations",
    "content.feature.when-this-happens-that-follows",
    "content.feature.collect-structured-input",
    "content.feature.work-on-content-inside-another-application",
    "content.feature.use-content-from-chatgpt",
  ]
roadmap_boundary: "feature"
acceptance_summary: "Every operation exposes one typed Action contract for UI, agent, automation, and API callers."
proof_requirements:
  [
    "Typed contract, authorization, validation, Event/history, and recovery coverage",
    "Cross-surface UI, Action, agent-context, reload, and failure-state coverage",
    "Real-interface keyboard and assistive-technology workflow coverage",
  ]
evidence:
  - "../../../actions/database-setup-mcp.db.test.ts"
  - "../../../actions/document-trash-mcp.db.test.ts"
  - "../../../actions/database-setup.db.test.ts"
  - "../../../actions/database-property-view-setup.db.test.ts"
  - "../../../app/hooks/use-document-properties.test.ts"
  - "../../../app/hooks/use-content-database-view-mutation.test.ts"
  - "../../../parity/__tests__/matrix-action-coverage.test.ts"
  - "../../../parity/__tests__/critical-capability-coverage.test.ts"
superseded_by: null
last_reviewed: "2026-12-01"
---

# Agent and UI parity

## Why this exists

An assistant that succeeds where the editor would fail erodes trust in both surfaces. Content needs one accountable path from request to committed change.

## Example workflow

A person asks an agent to update a Collection record. The agent calls the same Action as the editor, receives the same validation failure if it is invalid, and returns the canonical result.

## Product contract

Every operation exposes one typed Action contract for UI, agent, automation, and API callers. Authorization, validation, Events, history, recovery, current context, and error states are shared; caller-specific presentation cannot invent a privileged task engine.

## Boundaries and non-goals

Individual capability records own their concrete workflows. Parity does not mean identical interface affordances or unrestricted agent context.

## Acceptance stories

### Reject an agent-only privilege

Given a viewer denied an edit in the UI, when an agent attempts the same edit, then the same Action denies it without leaking unavailable fields.

### Observe one change from both surfaces

Given an Action succeeds through an agent, when the Page is opened, then it shows one canonical mutation and ordinary history rather than an agent-only copy.

## Current evidence

Ordinary collection setup has a bounded shared contract: create an empty collection, configure supported ordinary properties, save table views, edit rows, patch many rows in one atomic call, and move a collection to Trash or restore it. MCP callers use explicit target identities, revision checks, and idempotency keys, and setup receipts include canonical read-back and links that agents can trust without reading the page back. Pages have the same recoverable Trash and restore path over MCP, with permanent deletion kept off it.

Content keeps a parity matrix of 65 visible workflows, from sidebar navigation and page reads to suggested edits, forms, AI column fills, webhooks, source sync, comments, and version history. 58 are backed by shared Actions; the rest are host-only, client-only, or client-assisted with a written reason. Matrix tests fail when a listed Action disappears, an exception lacks a justification, or a priority workflow loses its coverage reference, and CI runs them as the Content parity job. Every Action an app's agent can call must also declare whether outside agents reach it over MCP, and a guard refuses new MCP parity gaps. Page owners can limit agents to reading or commenting on a page, and those limits apply to every agent write path.

These checks establish a broad bounded implementation, not complete parity: four matrix rows still have no test coverage and seven are only partly covered, source writes and computed-property configuration stay outside the shared setup contract, and paired human and agent workflows lack real-interface proof. This Capability remains `in_progress`.

## Proof plan

1. Compare Page, Collection, and collaboration Action inputs, results, and failures.
2. Test permission changes, field visibility, history, conflict, and unavailable sources in both callers.
3. Run paired human and agent workflows with accessible UI evidence.

## Open questions

The first cross-surface parity fixture catalog needs implementation design.
