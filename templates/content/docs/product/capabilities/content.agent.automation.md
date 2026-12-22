---
record_type: "capability"
spec_version: 2
id: "content.agent.automation"
name: "Agent-run automation"
user_promise: "AI work composes Event → expression/query → action → mutation → Event"
primary_user_job: "Automate bounded AI work while preserving an accountable owner, visible context, and a recoverable causal chain."
kind: "primitive"
state: "in_progress"
publicness: "public"
availability: "universal"
dependencies: ["content.rule.deterministic", "content.agent.action-parity"]
related_features: ["content.feature.when-this-happens-that-follows"]
roadmap_boundary: "feature"
acceptance_summary: "An agent automation consumes an Event, evaluated expression or Query, scoped context, and typed Action."
proof_requirements:
  [
    "Typed contract, authorization, validation, Event/history, and recovery coverage",
    "Cross-surface UI, Action, agent-context, reload, and failure-state coverage",
    "Real-interface keyboard and assistive-technology workflow coverage",
  ]
evidence: []
superseded_by: null
last_reviewed: "2026-12-01"
---

# Agent-run automation

## Why this exists

AI work can travel farther than its initiator intended. Its boundaries must remain inspectable, stoppable, and attributable.

## Example workflow

A Rule detects a new intake record, prepares an owner-scoped brief, and creates a draft through a shared Action. The run shows its inputs, cost limit, resulting Event, and disable control.

## Product contract

An agent automation consumes an Event, evaluated expression or Query, scoped context, and typed Action. Owner authority, dry run, chain and cost limits, receipts, disablement, and supported Undo apply to every run.

## Boundaries and non-goals

Deterministic Rules own non-AI behavior and Action parity owns mutations. This is not background prompt execution without an owner or an unbounded self-triggering loop.

## Acceptance stories

### Stop a self-triggering chain

Given a run reaches its chain limit, when it would emit another triggering Event, then Content stops it and records an explicit limit receipt.

### Preview an owner-scoped draft

Given a dry run, when the automation evaluates its context, then it returns proposed Actions and changes no canonical object.

## Current evidence

One bounded form of agent-run work has shipped. Fill with AI on a text, number, URL, select, or multi-select column starts one quiet agent run per row of the current view, five at a time, on the server. Each run reads only its row's page and saves only that row's cell through a shared Action, with an allowlist of Actions kept inside its parent's. Runs belong to the person who started them: rows they can't edit are skipped, and a fill stops when they lose edit access. The header shows progress with Stop, and each cell shows waiting, filling, or failed with Try again. Comment AI similarly runs an agent when someone addresses it in a comment and reports its state in the thread.

Missing for the full contract: runs start only when a person starts them, never from an Event or Rule; there is no dry run, cost or chain limit, causal receipt, disable control, or Undo across a run's changes. This Capability is `in_progress`.

## Proof plan

1. Test owner delegation and revocation with bounded context, dry runs, and effect previews.
2. Drive chains through duplicate triggers, limits, Action failure, and disablement.
3. Inspect receipts, retry state, supported Undo, and accessible supervision.

## Open questions

Cost accounting and the first safe context-preview surface need design.
