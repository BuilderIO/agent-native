---
record_type: "feature"
id: "content.feature.run-projects-your-way"
number: 18
name: "Run projects your way"
chapter: "content.chapter.working-systems"
order: 18
roadmap_status: "partially_implemented"
summary: "Use an editable Task and Project system built from ordinary Content rather than a second hidden engine."
example_workflow: "A product team installs the blessed project Template, captures tasks from the keyboard, assigns owners, links subtasks and dependencies, and uses My Tasks while every task remains an ordinary editable Page."
works_today: "Pages, Collections, status, select, and person Properties, a person filter's Me that shows each reader their own rows from one saved View, one-way relations from a Collection to another in the same space (with a searchable picker that can create the linked row), Board, Calendar, and Timeline Views, Comments with mentions and email notifications, bulk edits across a Shift-clicked range of rows, a status-keyed tab freeze, sub-items behind a Lab (one Parent column per Collection, loops refused, rows nested in Table and List Views, and each row's sub-items listed on its page), Blocked by and Blocking columns behind a Dependencies Lab (either side editable, loops refused), moving and editing Table cells by key behind a Keyboard editing Lab, and agent Actions already let teams assemble useful project systems."
remains: "There is still no blessed project Template, a typing line that adds rows from the keyboard, My Tasks across memberships, sub-items and dependencies out of Labs, a filter or planning View on Blocking, project status rollups, activity, or end-to-end Builder dogfooding, and each must stay ordinary Content rather than a separate task engine."
required_capabilities:
  [
    "content.system.task-project",
    "content.system.my-tasks",
    "content.system.dependencies",
    "content.system.project-status",
  ]
enhancing_capabilities:
  [
    "content.view.fast-capture",
    "content.relationship.edge",
    "content.notification.source",
  ]
increments: []
feature_proof: null
publicness: "public"
last_reviewed: "2026-12-01"
---

# Feature 18: Run projects your way

Use an editable Task and Project system built from ordinary Content rather than a second hidden engine.

## Product contract

- **Blessed Template:** Provides a strong starting system that remains inspectable and editable like any other Content setup.
- **Fast capture:** Creates work quickly with unambiguous View-derived defaults and useful keyboard navigation.
- **Assignments:** Use ordinary typed Person and Team Properties with access-safe attention and notifications.
- **Subtasks and dependencies:** Store hierarchy and blocking relationships through typed Relations with cycle protection.
- **My Tasks:** Queries assigned work across authorized memberships without inventing a private task datastore.
- **Project status:** Combines explicit owner judgment with useful rollups rather than pretending a formula can manage the project.
- **Ordinary Pages:** Lets every Task retain rich content, Properties, Discussion, Versions, and the ability to join other Collections.
