---
record_type: "feature"
id: "content.feature.see-your-information-your-way"
number: 5
name: "See your information your way"
chapter: "content.chapter.durable-home"
order: 5
roadmap_status: "in_validation"
summary: "Move among compatible Collection and Query Views without changing the records underneath."
example_workflow: "A marketing team edits its editorial Collection as a Table, plans work on a Board and Calendar, then gives executives a compact List of the same canonical articles."
works_today: "Table, List, Board, Gallery, Calendar, Timeline, and Form Views show the same Collection, with shared filters (including relative dates and groups with their own And/Or) and sorts in toolbar menus, one grouping property, column calculations, visible-field controls, customizable list rows, and table columns sized to what they hold. A person's view changes stay theirs until they save them for everyone, a row opens with its view's field order and hidden fields, a linked view block shows a Collection on another page with its own tabs, and tables read 100 rows at a time with search, filters, and sorts on the server."
remains: "Renderers still lack one registry and a shared conformance suite for permissions, Actions, agent context, accessibility, keyboard behavior, persistence, and recovery. Large Collections still fail outside the plain table: filtered and sorted reads stop at 5,000 rows, other Views load up to 5,000 rows into the browser, nothing windows its rendering, and calculations cover only loaded rows. Incomplete Views should remain gated until they pass that contract."
required_capabilities:
  [
    "content.renderer.typed",
    "content.view.query",
    "content.view.renderer-conformance",
    "content.view.scale",
  ]
enhancing_capabilities:
  [
    "content.view.fast-capture",
    "content.view.grouping-aggregation",
    "content.view.timeline",
  ]
increments: []
feature_proof: null
publicness: "public"
last_reviewed: "2026-12-01"
---

# Feature 5: See your information your way

Move among compatible Collection and Query Views without changing the records underneath.

## Product contract

- **Table and List:** Support fast scanning, keyboard navigation, inline editing, and flexible visible fields.
- **Board and Gallery:** Arrange records by workflow state or visual identity while preserving canonical records.
- **Calendar and Timeline:** Place records across dates and ranges through the same typed time Properties.
- **Form:** Collect new records through a saved presentation of the Collection's schema and validation.
- **View controls:** Filter, sort, group, format, and conditionally style each presentation.
- **Density:** Adjust compact, cozy, or comfortable spacing and secondary information without creating another View type.
- **Renderer conformance:** Gives every View the same permissions, Actions, agent context, accessibility, persistence, and recovery contract.
