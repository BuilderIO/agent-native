---
record_type: "feature"
id: "content.feature.find-your-place-again"
number: 2
name: "Find your place again"
chapter: "content.chapter.durable-home"
order: 2
roadmap_status: "partially_implemented"
summary: "Content makes arrival, navigation, and resumption feel dependable instead of asking people to remember where they left everything."
example_workflow: "A new teammate follows an invitation, lands in the correct organization and Workspace, pins the project they care about, and later returns directly to the exact Collection View they were using."
works_today: "Each person has a Personal space, a space for each organization they belong to, and any private workspaces they create, each with its own Files collection. The sidebar shows one selected space at a time: a Files tree that follows its view's filters, sorts, and groups, personal Pinned pages, and Recent pages with the exact View last used. Pages and collections move between spaces. /home and space switches reopen the last page or View the person can still open, falling back to a Welcome page, and a link to a page they can't open says why."
remains: "There is still no Home across contexts, no Shared with me or other dynamic sections beyond Recent, no working set of open Pages and Views, and no Related work beside the open page. Restoring after a restart or a lost permission still lacks real-interface proof, so these pieces don't yet work as one arrival experience."
required_capabilities:
  [
    "content.source.spaces-files",
    "content.workspace.multi-scope",
    "content.home.global",
    "content.navigation.sidebar",
    "content.workspace.session-restore",
  ]
enhancing_capabilities:
  [
    "content.workspace.working-set",
    "content.workspace.view-instance",
    "content.knowledge.related",
  ]
increments: []
feature_proof: null
publicness: "public"
last_reviewed: "2026-12-01"
---

# Feature 2: Find your place again

Content makes arrival, navigation, and resumption feel dependable instead of asking people to remember where they left everything.

## Product contract

- **Home:** Gives each person a top-level view across the Personal and organization contexts they can access.
- **Workspaces:** Organize Pages and Collections beneath Personal or an Organization without becoming the permission model themselves.
- **Sidebar:** Pins important Pages, Collections, and Queries while allowing dynamic sections such as Recent and Shared with me.
- **Recent work:** Restores the objects and views a person was actually using, scoped by current access.
- **Known links and invitations:** Land on the intended object with an honest access-denied state when permission is missing.
- **Session resumption:** Reopens enough navigation and View state to pick up the work without reconstructing the route manually.
- **Related work:** Suggests a few current, related Pages and records beside the open one, so people can move through a workspace without filing everything first. Suggestions never become declared links or Relationships on their own.
