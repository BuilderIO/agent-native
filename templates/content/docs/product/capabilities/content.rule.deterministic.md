---
record_type: "capability"
spec_version: 2
id: "content.rule.deterministic"
name: "Rules"
user_promise: "Event plus typed condition plus action"
primary_user_job: "Define repeatable operational behavior that is explicit, authorized, idempotent, and explainable."
kind: "workflow"
state: "in_progress"
publicness: "public"
availability: "universal"
dependencies:
  [
    "content.event.committed",
    "content.expression.language",
    "content.agent.action-parity",
  ]
related_features:
  [
    "content.feature.when-this-happens-that-follows",
    "content.feature.collect-structured-input",
    "content.feature.capture-into-action",
  ]
roadmap_boundary: "feature"
acceptance_summary: "Rules are versioned subscriptions from committed Events through one expression language to typed Actions."
proof_requirements:
  [
    "Typed contract, authorization, validation, Event/history, and recovery coverage",
    "Cross-surface UI, Action, agent-context, reload, and failure-state coverage",
    "Real-interface keyboard and assistive-technology workflow coverage",
  ]
evidence:
  [
    "../../../server/lib/content-rules.db.test.ts",
    "../../../server/lib/content-rule-fills.db.test.ts",
    "../../../app/components/editor/database/ContentRulesDialog.ui.test.tsx",
  ]
superseded_by: null
last_reviewed: "2026-12-03"
---

# Rules

## Why this exists

A Rule turns a recurring intention into a visible promise: one committed event, one typed condition, and one authorized action.

A Rule makes an operational promise visible: one committed event, one typed condition, one authorized action.

## Example workflow

A Collection update emits a committed Event, a versioned Rule evaluates a typed condition, and an Action assigns a follow-up property once. The receipt identifies the event, Rule version, authority, and outcome.

## Product contract

Rules are versioned subscriptions from committed Events through one expression language to typed Actions. They have owner authority, idempotency, causal receipts, disablement, retries, and visible failures.

## Boundaries and non-goals

Events own committed triggers, expressions own conditions, and Actions own mutations. This is not client-side scripting, hidden retries that look successful, or unrestricted recursive automation.

## Acceptance stories

### Record a duplicate Event delivery

Given the same Event is delivered twice, when a Rule would mutate a record, then idempotency commits at most one canonical effect and records the duplicate receipt.

### Surface an unevaluable condition

Given a Rule condition cannot be evaluated, when its source is unavailable, then Content records an explicit failure or retry state rather than an empty successful run.

## Current evidence

Behind the default-off Rules Lab, a person who can edit a Collection can add a Rule from the Collection page's menu: when a row is added or a column changes (optionally to one status, select or checkbox value), and optionally only if a status, select or checkbox column has a chosen value, set one writable column to a fixed value, today's date, the person who made the change, or empty, or fill one empty text, number, URL, select or multi-select column with AI from an instruction. Every row write that adds a row or changes a watched column records a run in the mutation's transaction, whether it comes from the table, a row's page, the row Actions, a form or a mail note. A worker runs it after commit as the Rule's owner through the keyed row update, so a retried run finds its receipt and writes nothing. A sweep retries failures on the webhook schedule, and a run that keeps failing settles as failed. A Rule's own write records no runs, so Rules can't loop. A run is skipped, with its reason, when the Rule was turned off, deleted, edited since or paused, or its owner's Lab is off. A Rule whose owner can no longer edit the Collection pauses until someone saves it again, and a deleted column fails visibly instead of being skipped. Only someone with AI set up can save or turn on a Fill with AI Rule. Its run starts one quiet Fill with AI agent for the row's cell as the Rule's owner, skips a cell that already has a value, and shows the value the agent wrote or why it left the cell empty; the agent's write records no runs, like any Rule's own write. A Rule runs at most five fills at once and 200 in any 24 hours: a run past either limit waits, and the panel says when the Rule resumes. A run whose owner no longer has AI set up fails with that reason, and Try again on a failed cell fills it again. The Runs tab and `list-content-rule-runs` show each run's row, Rule, cause and outcome, and five Actions give agents the same surface as the panel. Database tests cover recording, idempotency, loop prevention, skips, pausing, retries and access, and AI fills with their limits and loop guard; interface tests cover the panel, its keyboard focus and its runs list. Tab freeze is still a guard on writes, not a trigger.

Missing: the condition is a set of allowed values on one column, not the shared expression language; the Actions are setting one column and filling an empty one with AI, whose instruction can't yet name other columns; row writes that copy rather than change a row, such as duplication, source sync and import, record no run; a Rule keeps an edit counter but no version history; there is no way to test a Rule before saving it; and no assistive-technology pass has been made. This Capability remains `in_progress`.

## Proof plan

1. Test versioned subscriptions from committed Events through typed expressions to Actions.
2. Simulate duplicates, false and unevaluable conditions, retries, recursion, and disablement.
3. Inspect causal history, owner controls, failure states, reload recovery, and no-success-on-failure.

## Open questions

Runs now retry on the webhook schedule and failed runs are kept for 30 days. Whether a failed run needs a manual retry or a dead-letter view still needs design.
