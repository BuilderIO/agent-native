---
record_type: "feature"
id: "content.feature.when-this-happens-that-follows"
number: 17
name: "When this happens, that follows"
chapter: "content.chapter.working-systems"
order: 17
roadmap_status: "partially_implemented"
summary: "React to committed Events with visible, governed Actions, retries, notifications, and receipts."
example_workflow: "When a qualified lead enters a Collection, a Rule assigns the owner, asks an agent for a bounded summary, sends the right notification, and leaves one receipt showing every action and retry."
works_today: "Collection and page admins can register a signed webhook that fires when a property changes or a comment is created or resolved; each change writes its deliveries in the same transaction, sends them after commit, and retries failures for about a day with the same event ID. A collection can freeze a row's tab while its status has chosen values, for people and agents alike, and Fill with AI runs one owner-scoped agent per row to fill a column. Behind the Rules Lab, a Collection can run Rules that set one column, or fill an empty one with AI, when a row is added or a column changes, as the Rule's owner, with one receipt per run, retries, a daily limit on AI fills, and a runs list people and agents can read. Shared Actions, the framework's scheduled automations, notifications, and audit history cover much of the execution substrate."
remains: "Rules are still a Lab: their condition is a set of allowed values on one column rather than the shared expression language, their only Actions are setting one column and filling an empty one with AI, and there is no way to test one before saving it. Webhooks cover property changes and comments only, other mutation paths don't yet record one committed Event, and the only agent work a Rule can start is filling one cell."
required_capabilities:
  [
    "content.event.committed",
    "content.rule.deterministic",
    "content.agent.action-parity",
  ]
enhancing_capabilities:
  [
    "content.automation.scheduled",
    "content.action.button",
    "content.agent.automation",
  ]
increments: []
feature_proof: null
publicness: "public"
last_reviewed: "2026-12-03"
---

# Feature 17: When this happens, that follows

React to committed Events with visible, governed Actions, retries, notifications, and receipts.

## Product contract

- **Events:** Provide atomic facts about what committed, who or what caused it, and which objects changed.
- **Rules:** Match typed conditions after commit without becoming a second expression or permission engine.
- **Actions:** Invoke the same operations available to the interface and agents.
- **Schedules and heartbeats:** Use the framework's single scheduler for time-based conditions and missed-run policy.
- **Buttons:** Give owners an explicit interface for invoking governed Actions with known inputs and consequences.
- **Agent effects:** Delegate bounded work without granting the Rule more authority than its actor or policy permits.
- **Receipts and retries:** Preserve exactly-once claims, crash recovery, honest skips, and queryable outcomes.
