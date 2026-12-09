---
record_type: "feature"
id: "content.feature.durable-foundations"
number: 1
name: "Durable foundations"
chapter: "content.chapter.durable-home"
order: 1
roadmap_status: "in_validation"
summary: "Pages, Blocks, Collections, Search, history, and recovery form one trustworthy material loop."
example_workflow: "A teammate creates a project brief, turns its action items into Collection records with owners and due dates, closes the app, finds the work again through Search, restores an accidentally deleted Block, and asks an agent to continue from the same durable context."
works_today: "Content has SQL-backed Pages, rich Blocks with links to one Block, Collections whose several Blocks fields show as tabs, Search by words and by meaning, page History, and a broad agent Action surface. Two tabs, or a tab and an agent, editing one page keep each other's words, unsent edits survive a refresh, a closed tab, or a lost connection, and one agent's change can be undone from History while later edits stay."
remains: "Stable Block identity for every owner, actor-aware history, dependable recovery across every object type, and complete end-to-end Action parity still need proof. Some concurrent-edit losses are still marked as known on main, and the R01–R08 gate and authenticated beta acceptance remain open, so this Feature stays in validation."
required_capabilities:
  [
    "content.object.page",
    "content.object.block",
    "content.object.blocks-field",
    "content.object.database",
    "content.knowledge.search",
    "content.event.committed",
    "content.history.queryable",
    "content.agent.action-parity",
  ]
enhancing_capabilities:
  [
    "content.version.field-history",
    "content.property.actor",
    "content.author.document-editor",
  ]
increments: []
feature_proof: null
publicness: "public"
last_reviewed: "2026-12-01"
---

# Feature 1: Durable foundations

Pages, Blocks, Collections, Search, history, and recovery form one trustworthy material loop.

## Product contract

- **Pages:** Hold durable identity, access, properties, rich content, and the context required to resume work.
- **Blocks:** Give every editable rich-content body the same composable grammar, whether it belongs to a Page, Property, Comment, or message.
- **Collections:** Govern writable collections, membership, typed Properties, validation, defaults, Rules, and the canonical path for creating records.
- **Search:** Finds only what the current person can access and opens the exact object or context they were looking for.
- **History:** Records attributable committed Events and logical Revisions without turning every keystroke into a fake milestone.
- **Recovery:** Restores deleted or changed work without discarding the history that explains what happened.
- **Agent parity:** Lets agents perform the same authorized operations through the same Action surface rather than a second, weaker API.
