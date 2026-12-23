---
record_type: "capability"
spec_version: 2
id: "content.system.dependencies"
name: "Task dependencies"
user_promise: "Parent/subtask and blocked/blocking relations with constraints"
primary_user_job: "Express what contains or blocks work and see trustworthy consequences across project and planning Views."
kind: "workflow"
state: "approved_shape"
publicness: "public"
availability: "universal"
dependencies: ["content.relationship.edge", "content.expression.language"]
related_features:
  [
    "content.feature.run-projects-your-way",
    "content.feature.plan-work-across-time",
  ]
roadmap_boundary: "feature"
acceptance_summary: "Task hierarchy and blocking are typed Relationships with inverse, cardinality, self-edge, and cycle rules; expressions and planning consume those edges rather than copied dependency fields."
proof_requirements:
  [
    "Typed dependency and hierarchy create, inverse, cardinality, self-edge, cycle, and deletion coverage",
    "Access-safe Relationship Actions, expressions, rollups, history, and recovery coverage",
    "Project, List, Timeline, and agent-context workflow with unavailable or stale relations",
  ]
evidence: []
superseded_by: null
last_reviewed: "2026-12-01"
---

# Task dependencies

## Why this exists

Projects need to say what blocks what without making a task dependency engine that drifts
away from the rest of Content.

## Example workflow

An editor marks one task as blocking another and groups subtasks beneath a parent. The
same typed edges inform task Views, expressions, and later scheduling surfaces.

## Product contract

- Parent/subtask and blocked/blocking are canonical typed Relationships with declared inverses and constraints.
- Creation and edits use the shared Relationship Action, access checks, history, and recovery.
- Expressions and scheduling consume canonical edges; Views project them without copying dependency truth.
- Cycles, self-relations, cardinality, missing endpoints, and inaccessible endpoints receive explicit policy.

## Boundaries and non-goals

Relationships own edges; schedule constraints consume them. This is not a Page-parent
system, a hidden status mutation engine, or a parallel task graph.

## Acceptance stories

### Reject a forbidden cycle

Given a relationship type that forbids cycles, when an editor creates a blocking cycle,
then the shared Action rejects it with an actionable explanation and no partial edge.

### Project an authorized blocker

Given a task whose blocker is inaccessible, when a viewer opens a task View, then no
endpoint title, count, or inference leaks through dependency presentation.

## Current evidence

Collections can now link rows to another Collection in the same space through a one-way relation Property, including a Collection to itself for sub-rows. Behind the Sub-items Lab, a Collection can mark one relation to itself as its Parent column. Each row then has at most one parent, and a link that would put a row under itself or under one of its own sub-items is refused wherever links are saved: the app, bulk edits, forms and agent Actions. Table and List Views can nest rows under their parents, and each row's page lists its sub-items. Behind the Dependencies Lab, a Collection can also have one Blocked by column and one Blocking column. Blocked by is stored on each row; Blocking is its inverse, worked out from every row's Blocked by when rows are read, and editing it writes Blocked by on the rows it adds or removes, which the editor must be able to edit. A row can't be blocked by itself or by a row it already blocks directly or through other rows; that is refused the same way from a cell, a row's page, bulk edits, the Blocking side and agent Actions. A trashed blocked row drops out of Blocking and keeps its link, so it comes back on restore. Blocking can't be filtered on yet, and there is still no expression, rollup or planning View that uses these edges. This Capability remains `approved_shape`.

## Proof plan

1. Test inverse, self-edge, cardinality, cycle, deletion, and concurrent relationship edits.
2. Verify access closure, expressions, history, agent context, and recovery.
3. Exercise List, project, Timeline, unavailable-relation, and keyboard workflows.

## Open questions

Which dependency types are blessed by the initial Task template needs template design.
