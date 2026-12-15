---
record_type: "capability"
spec_version: 2
id: "content.navigation.sidebar"
name: "Personal sidebar"
user_promise: "The sidebar is a personal navigation surface with pinned references and query-backed dynamic sections, not object hierarchy."
primary_user_job: "Return to my important work and discover authorized dynamic collections without changing shared object structure."
kind: "surface"
state: "in_progress"
publicness: "public"
availability: "universal"
dependencies: ["content.object.reference", "content.query.object"]
related_features:
  [
    "content.feature.find-your-place-again",
    "content.feature.make-the-workspace-yours",
  ]
roadmap_boundary: "feature"
acceptance_summary: "A personal sidebar stores pinned References and dynamic query sections, supports intentional expansion and order, and never treats navigation placement as object parentage or shared mutation."
proof_requirements:
  [
    "Personal pin, order, expand, collapse, query-section, and reload coverage",
    "Access-safe section results, counts, previews, stale references, and dynamic recovery coverage",
    "Keyboard, screen-reader, responsive, agent-context, and shared-mutation-denial workflows",
  ]
evidence:
  [
    "../../../app/components/sidebar/document-sidebar-sections.test.ts",
    "../../../app/components/sidebar/DocumentSidebar.layout.test.ts",
    "../../../actions/move-page-to-space.db.test.ts",
    "../../../actions/move-collection-to-space.db.test.ts",
    "../../../actions/query-content-database-items.navigation.db.test.ts",
    "../../../app/components/editor/database/sidebar.tsx",
    "../../../actions/content-recent.test.ts",
    "../../../actions/content-personal-navigation-patch.test.ts",
    "../../../app/components/editor/database/DatabaseView.recent.test.ts",
    "../../../app/hooks/use-content-database.test.ts",
  ]
superseded_by: null
last_reviewed: "2026-12-01"
---

# Personal sidebar

## Why this exists

Navigation should remember what matters to a person without quietly rewriting the
workspace's structure. The sidebar is a map, not the territory; maps are allowed taste.

## Example workflow

A viewer pins a Page, reorders their personal references, expands an intentional
reference, and opens a dynamic query section. Another viewer's order and the Page's
parentage remain unchanged.

## Product contract

- Pinned entries are personal References; dynamic sections are access-scoped query results.
- Personal ordering, expansion, and collapse do not reparent Pages, change Collection membership, or grant shared edit authority.
- Intentional references may expand; the sidebar is not a general-purpose object renderer.
- Every sidebar row opens one Page menu with one order: pin; copy link and open in a new tab; rename, duplicate, and move; remove from Recent or move to Trash; then who last edited the Page and when. Each section offers only the items it allows, and each item still requires the caller's access.
- Files and Pinned rows may rename, duplicate a Page with its sub-pages beside the original, move it within its Content space or into another space the viewer can add pages to, and move it to Trash. Local-file Pages mirror disk and are not renamed, duplicated, or moved from the sidebar, and local-folder spaces are never offered as destinations.
- Moving a Page to another space moves its sub-pages with it. The person moving becomes the owner, and access resets to the destination's: organization-wide in an organization space, private otherwise, or the new parent's sharing. Existing shares and public access are removed, and the viewer is warned and confirms before anything moves. Comments, history, and block identities travel with the Pages. Collections in the moved Pages move with them in place: the same Collection, row Pages, Properties and values, row order, and views. A Page or Collection with webhooks, or a Collection linked to an outside source or related to a Collection that stays behind, is refused with a reason, as is a Collection row without its Collection, local-folder files, and Notion- or Builder-linked Pages.
- Recent rows carry only actions that leave the Page unchanged: pin or unpin, copy link, open in a new tab, and remove from Recent. Shared mutations such as rename, move, trash, add child, and reorder stay with Files and Pinned.
- Missing, deleted, inaccessible, stale, and unavailable entries are handled honestly and recoverably.

## Boundaries and non-goals

References and Queries own target and result meaning. This does not define Page hierarchy,
general Tree View, or a hidden shared workspace organizer.

## Acceptance stories

### Reorder a personal pin

Given two pinned References, when a viewer changes their order, then only that person's
navigation preference changes and neither target Page's parentage nor membership changes.

### Forget a Recent destination

Given a Page in a viewer's Recent, when they remove it from Recent, then only that
viewer's Recent history changes; the Page, its pins, and every other viewer's Recent
are unchanged.

### Move a Page into an organization space

Given a private Page with a sub-page and an existing share, when its owner moves it to
an organization space and confirms the warning, then both Pages appear in that space's
Files, everyone in the organization can view them, the old share no longer applies, and
their comments and history are still there.

### Open an access-scoped section

Given a dynamic section with inaccessible items, when a viewer expands it, then its rows,
counts, and previews disclose only authorized results.

## Current evidence

The sidebar selects one Content space without changing organization context and renders three sections: Files, Pinned, and Recent. Section order, visibility, and expansion persist per person; an empty Pinned section stays hidden, and Search opens the existing command menu.

Files is the selected space's Files tree, read at most 20 roots or immediate children at a time with cursor-based Show more, and an active path that resolves without enumerating every document. The tree follows its Files view: it filters on saved values of the 12 ordinary property types Files accepts (text, number, select, multi-select, status, date, person, place, checkbox, URL, email, and phone), sorts on them the way the table does, and groups on a select, status, multi-select, or checkbox property, rereading after a value edit. Pinned holds personal References: new pins prepend in personal order without changing shared parentage or membership, and contextual reorder patches only the loaded subset. Recent keeps one entry per Database with its latest successfully visited View, resolves current labels and icons under current access, and records foreground visits rather than reads or edits. Pinned and Recent are filtered at the Action boundary by current Files membership before display limits.

Files and Pinned rows share one menu: pin, rename inline, duplicate a Page with its sub-pages beside the original, move it within or between spaces, move it to Trash, and a footer naming who last edited it, read only while the menu is open. Recent rows offer only pin or unpin and Remove from Recent, which forgets only that person's visit. Moving to another space warns first, then moves the subtree with its comments, history, and block identities, and carries Collections in the moved Pages along in place; a Page or Collection with webhooks, an outside source, or a relation to a Collection left behind is refused with a reason. Move to and a first pin show at once and stay through stale reads and failed answers.

Database tests cover paging, parent-scoped reads, filtering and sorting before limits, access filtering, cursor scope and staleness, active-path context, moves with comments and history, ownership handoff, moving Collections, bounded recency, legacy Recent migration, personal pin ordering, and navigation patch concurrency. A September controls pass exercised Search, Escape focus return, keyboard and pointer resizing within 240–480px, width persistence after reload, and a 390px mobile drawer.

Missing: dynamic sections beyond Recent, such as Shared with me, pinned Queries, and mounted lifecycle recovery for missing or unavailable entries lack proof, and there is no authenticated real-interface pass over the whole contract. This Capability is `in_progress`.

## Proof plan

1. Test pin, reorder, expand, query sections, reload, and stale-reference recovery.
2. Verify access closure and that personal operations cannot mutate shared structure.
3. Exercise keyboard, ARIA navigation, responsive behavior, agent context, and unavailable sources.

## Open questions

- Pages that contain Collections, and Collection rows, cannot change space yet. Carrying
  a Collection's rows, properties, views, and sources to another space, and whether a
  duplicate should copy a Collection rather than keep pointing at it, is undecided.

- The initial catalog is Pinned and Recent alongside selected-space Files navigation.
  Pinned and Recent start visible and expanded, show five entries initially, and allow
  five-entry increments up to fifty. Section order, visibility, and expansion are
  personal preferences; display limits reset after refresh, collapse/reopen, or a
  Content-space switch.
- Database Recent identity is one entry per Database, retaining its latest visited View;
  plain Pages remain separate destinations. Explicit exact-View links and existing
  exact-View pins are not changed by this behavior.
- Database-backed workspace navigation is bounded to 20 roots or children per page.
  Local-file mode still builds its sidebar from an unbounded document inventory and is
  the explicit residual before the full bounded-navigation promise can be proven.
- Additional dynamic sections remain outside this slice.
