import type { ParityRow } from "./matrix.types";

export const parityMatrix: ParityRow[] = [
  {
    id: "sidebar.personal-recent-visits",
    surface: "sidebar",
    label:
      "Read personal Recent entries, record foreground visits, and remove an entry from Recent",
    uiEntrypoints: [
      "app/components/sidebar/PersonalSidebarSections.tsx",
      "app/hooks/use-content-recent.ts",
    ],
    durableEffect:
      "Per-user Recent stores bounded Page destinations and one destination per Database with its latest visited View, then resolves current labels and the requester's pinned state under current access. Removing an entry forgets only that visit.",
    uiImplementation:
      "Recent reads use the shared Action; successful foreground navigation records a visit through the UI-only Action; the Recent row menu removes an entry through the shared Action and pins through update-document.",
    status: "action-backed",
    actions: [
      "get-content-recent",
      "record-content-visit",
      "remove-content-recent",
    ],
    exception:
      "record-content-visit is hidden with agentTool: false so agent reads and edits cannot manufacture human visit history.",
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-recent.test.ts",
      "shared/content-personal-navigation.test.ts",
    ],
  },
  {
    id: "sidebar.bounded-workspace-navigation",
    surface: "sidebar",
    label:
      "Page through database-backed workspace roots and children and reveal the active path",
    uiEntrypoints: [
      "app/components/sidebar/DocumentSidebar.tsx",
      "app/components/editor/database/sidebar.tsx",
      "app/hooks/use-content-database.ts",
    ],
    durableEffect: null,
    uiImplementation:
      "Database-backed Files navigation requests at most 20 immediate children per page and uses a bounded active-item context read; local-file mode still uses the document inventory.",
    status: "action-backed",
    actions: ["get-content-navigation-context", "query-content-database-items"],
    exception:
      "Both reads are hidden with agentTool: false because they are lean UI projections, not agent capability limits; agents use list-documents, get-document, search-documents, and navigate.",
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: "Bound local-file sidebar inventory",
    coverageRefs: [
      "actions/query-content-database-items.navigation.db.test.ts",
      "actions/get-content-database.favorites-order.db.test.ts",
      "actions/document-trash-mcp.db.test.ts",
      "app/hooks/use-content-database.test.ts",
    ],
  },
  {
    id: "sidebar.command-menu-title-list",
    surface: "sidebar",
    label: "Rank page titles in the command menu on every keystroke",
    uiEntrypoints: [
      "app/components/ContentCommandMenu.tsx",
      "app/components/ContentCommandSearch.tsx",
      "app/hooks/use-documents.ts",
    ],
    durableEffect: null,
    uiImplementation:
      "The command menu ranks titles in the browser from a compact list of every page the caller can search, then merges search-documents results for the current query.",
    status: "action-backed",
    actions: ["list-document-titles"],
    exception:
      "list-document-titles is hidden with agentTool: false because it is a lean UI projection for ranking on each keystroke, not an agent capability limit; agents use search-documents and list-documents.",
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/list-document-titles.db.test.ts",
      "app/lib/content-command-search.test.ts",
    ],
  },
  {
    id: "sidebar.document-tree-crud",
    surface: "sidebar",
    label:
      "Create, rename, duplicate, delete, move, favorite, list, search, and open pages",
    uiEntrypoints: [
      "app/components/sidebar/DocumentSidebar.tsx",
      "app/components/sidebar/DocumentTreeItem.tsx",
      "app/components/sidebar/SidebarRowActions.tsx",
      "app/components/sidebar/MovePageDialog.tsx",
      "app/components/sidebar/use-move-page-dialog.tsx",
      "app/components/editor/DocumentToolbar.tsx",
      "app/components/ContentCommandMenu.tsx",
      "app/hooks/use-documents.ts",
    ],
    durableEffect:
      "Document tree rows and document metadata are created, updated, deleted, moved, searched, or read.",
    uiImplementation:
      "Sidebar and hooks call document actions with optimistic cache updates for visible responsiveness; failed slash insertions roll back only an unchanged resource created by the caller; the shared sidebar row menu renames, duplicates a page with its sub-pages beside the original, moves within or between spaces (warning that access changes first), trashes, and reads last-edit activity through the same Actions; the command menu copies the open page's link, pins it, moves it through the same move dialog, and adds pages through the same hooks.",
    status: "action-backed",
    actions: [
      "create-document",
      "clone-creative-context-document",
      "delete-document",
      "duplicate-page",
      "get-document",
      "get-document-activity",
      "list-trashed-documents",
      "list-documents",
      "move-document",
      "permanently-delete-document",
      "restore-document",
      "rollback-created-slash-document",
      "search-documents",
      "update-document",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "app/components/ContentCommandMenu.test.tsx",
      "app/components/sidebar/use-move-page-dialog.test.tsx",
      "actions/content-database-lifecycle.db.test.ts",
      "actions/database-setup.db.test.ts",
      "actions/database-setup-mcp.db.test.ts",
      "actions/document-trash-mcp.db.test.ts",
      "actions/_local-file-documents.test.ts",
      "actions/rollback-created-slash-document.test.ts",
    ],
    evalScenarioIds: ["document-search-edit"],
  },
  {
    id: "trash.search-preview-and-purge",
    surface: "sidebar",
    label:
      "Search and filter Trash, preview Pages, restore or delete one or many, and empty Trash in every workspace with durable progress",
    uiEntrypoints: [
      "app/routes/_app.trash.tsx",
      "app/components/trash/TrashBrowser.tsx",
      "app/components/trash/TrashFilters.tsx",
      "app/components/trash/TrashRow.tsx",
      "app/components/trash/TrashRecoveryActions.tsx",
      "app/components/trash/EmptyTrashDialog.tsx",
      "app/components/trash/TrashRetentionNotice.tsx",
      "app/hooks/use-content-trash.ts",
    ],
    durableEffect:
      "Authorized Trash metadata and Page bodies are read; reviewed purge plans, operations, and item outcomes are persisted before bounded permanent deletion runs. Trash roots become eligible for automatic deletion after 30 days in Trash, counted from when automatic deletion started for older roots; a daily system run deletes eligible roots through the same plans and operations, so deletion can come a little later.",
    uiImplementation:
      "The dedicated Trash route calls the same list, preview, restore, permanent-delete, purge-plan, purge-plan-detail, purge-execute, and operation-progress actions available to agents, plus two read-only page helpers kept off MCP: list-content-trash-purge-spaces says which workspaces the caller may purge, and list-content-trash-filter-options fills the people and location pickers from the whole Trash. Filter chips become list-content-trash's `where` filter. A row restores from its arrow or menu, and ticked rows restore one at a time: Pages through guarded restore-document with their trashedAt and a new idempotency key, Collections and legacy Collection rows through restore-content-database. Selection supports loaded rows or a server-backed matching scope; deleting a selection plans once per purgeable workspace it spans. Empty Trash plans scope mode once per purgeable workspace, lists the others as not purgeable, and ignores search and filters. Each workspace's plan id, idempotency key, and start status are saved to application state before its purge starts, so a lost response or a reload retries with the original key. The retention notice reads get-content-trash-retention.",
    status: "action-backed",
    actions: [
      "execute-content-trash-purge",
      "get-content-trash-purge-plan",
      "get-content-trash-operation",
      "get-content-trash-retention",
      "get-trashed-document",
      "list-content-trash",
      "list-content-trash-filter-options",
      "list-content-trash-purge-spaces",
      "permanently-delete-document",
      "plan-content-trash-purge",
      "restore-content-database",
      "restore-document",
    ],
    exception:
      "The read-only preview currently renders the Page body only, not full typed Properties, comments, or History.",
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/list-content-trash.db.test.ts",
      "actions/content-trash-purge.db.test.ts",
      "actions/content-trash-retention.db.test.ts",
      "actions/document-trash-mcp.db.test.ts",
      "app/components/trash/TrashRetentionNotice.test.tsx",
      "app/components/editor/trash-preview-content.test.ts",
      "app/hooks/content-action-refresh.trash.test.ts",
      "app/hooks/use-content-trash.test.ts",
      "app/components/trash/EmptyTrashDialog.test.ts",
      "app/components/trash/TrashBrowser.selection.test.tsx",
      "app/components/trash/TrashPurgeDialog.focus.test.tsx",
      "app/components/trash/TrashRow.actions.test.tsx",
      "app/components/trash/trash-filter-model.test.ts",
    ],
  },
  {
    id: "workspace.spaces-and-files-catalog",
    surface: "workspace",
    label:
      "Provision, navigate, and delete Content spaces through Files and Workspaces with personal expansion state",
    uiEntrypoints: [
      "app/components/sidebar/DocumentSidebar.tsx",
      "app/hooks/use-content-spaces.ts",
    ],
    durableEffect:
      "Personal and organization spaces, user-created workspaces, their canonical Files databases, the personal Workspaces catalog, and each user's sidebar expansion state are stored and reconciled in SQL; deleting a user-created workspace atomically removes its catalog row and contents.",
    uiImplementation:
      "The app sidebar calls the shared space actions and renders the selected Files database through a saved sidebar view.",
    status: "action-backed",
    actions: [
      "backfill-content-files",
      "create-content-space",
      "delete-content-space",
      "ensure-content-spaces",
      "get-content-sidebar-state",
      "list-content-spaces",
      "update-content-sidebar-state",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-spaces.db.test.ts",
      "actions/content-files.db.test.ts",
      "actions/content-sidebar-state.test.ts",
    ],
  },
  {
    id: "sidebar.navigation-and-screen-context",
    surface: "sidebar",
    label: "Navigate between documents and expose current screen context",
    uiEntrypoints: [
      "app/components/sidebar/DocumentSidebar.tsx",
      "actions/navigate.ts",
      "actions/view-screen.ts",
    ],
    durableEffect:
      "Application navigation state is updated or read so the agent can reason about the user's current page/view.",
    uiImplementation:
      "The UI uses React Router and application-state writes; agents use navigation and screen-context actions.",
    status: "action-equivalent",
    actions: ["navigate", "view-screen"],
    exception:
      "Human navigation is router-local, while agent navigation/screen inspection uses application-state actions to produce the same workspace orientation effect.",
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "seeded",
    followUpPR: null,
  },
  {
    id: "workspace.root-landing-resolver",
    surface: "workspace",
    label:
      "Resolve the app root to the caller's last authorized page or a private welcome page",
    uiEntrypoints: ["app/routes/_app.home.tsx", "app/lib/content-landing.ts"],
    durableEffect:
      "The root route restores the most recent authorized page when possible and otherwise converges on one private personal welcome page while preserving last-location state.",
    uiImplementation:
      "The index route invokes the shared landing resolver on first load, then navigates to the resolved page and records the landing document in application state.",
    status: "action-backed",
    actions: ["resolve-content-landing"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/resolve-content-landing.db.test.ts",
      "app/lib/content-landing.test.ts",
    ],
  },
  {
    id: "sidebar.chrome-state",
    surface: "sidebar",
    label: "Collapse sections and resize the sidebar",
    uiEntrypoints: [
      "app/components/sidebar/DocumentSidebar.tsx",
      "app/components/layout/Layout.tsx",
    ],
    durableEffect: null,
    uiImplementation:
      "Sidebar expansion, section collapse, and width are client-local UI state.",
    status: "client-only-ephemeral",
    actions: [],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "none",
    followUpPR: null,
  },
  {
    id: "editor.document-body-and-title",
    surface: "editor",
    label: "Edit document title, body, icon, image alt text, and precise text",
    uiEntrypoints: [
      "app/components/editor/DocumentEditor.tsx",
      "app/components/editor/PageDraftRecovery.tsx",
      "app/components/editor/VisualEditor.tsx",
      "app/components/editor/DocumentDatabase.tsx",
      "app/components/editor/extensions/ImageBlock.tsx",
      "app/components/editor/SlashCommandMenu.tsx",
      "app/components/editor/BlockActionsMenu.tsx",
    ],
    durableEffect:
      "Document content, title, icon, image metadata, and text replacements are saved to the same document source.",
    uiImplementation:
      "The editor autosaves through update-document, checks browser save receipts after interrupted delivery, seeds an empty live editor from the saved body, and takes a newer saved body into open live editors exactly once; agents can use update-document, edit-document, pull-document, and media-specific helpers.",
    status: "action-backed",
    actions: [
      "adopt-document-snapshot",
      "append-to-document",
      "convert-page-to-live-copy-if-due",
      "edit-document",
      "get-body-block-ids",
      "get-document-save-attempt",
      "pull-document",
      "record-editor-merge",
      "record-editor-mount",
      "record-live-body-parity",
      "resolve-block-link",
      "seed-document-collab",
      "set-image-alt-text",
      "set-live-body-switch",
      "transcribe-media",
      "update-document",
    ],
    exception:
      "Save-attempt receipt lookup, live collaboration seeding and snapshot adoption, editor mount and merge counts, the Lab-gated live-body parity count, and the per-page switch for the flag-gated live-copy writer and its backfill on an editor's open, the block menu's Move to, which adds a block to the end of another page before the editor removes it, and Copy link's reads of the IDs a page's blocks hold and of where a linked block is now are browser-only editor support actions hidden from agent tools with agentTool: false.",
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-database-lifecycle.db.test.ts",
      "actions/update-document.db.test.ts",
      "actions/append-to-document.db.test.ts",
      "actions/_local-file-documents.test.ts",
      "actions/record-editor-merge.test.ts",
      "actions/record-editor-mount.test.ts",
      "app/components/editor/editor-merge-telemetry.test.ts",
      "app/components/editor/editor-mount-telemetry.test.ts",
      "app/components/editor/VisualEditor.merge-telemetry.test.tsx",
      "app/components/editor/VisualEditor.mount-telemetry.test.tsx",
      "server/live-copy/live-copy.test.ts",
      "server/live-copy/backfill.db.test.ts",
      "actions/block-links.db.test.ts",
      "app/components/editor/block-links.test.tsx",
      "app/components/editor/extensions/BlockIdentityIds.test.ts",
      "server/live-copy/block-ids.test.ts",
      "shared/block-identity-ids.spec.ts",
    ],
    evalScenarioIds: ["document-search-edit"],
  },
  {
    id: "editor.page-open-read",
    surface: "editor",
    label: "Open a page, with a collection page's first rows, in one read",
    uiEntrypoints: ["app/root.tsx", "app/hooks/use-documents.ts"],
    durableEffect: null,
    uiImplementation:
      "Opening a page reads it once with get-page-open-read, which returns get-document's answer and, for a collection's own page, the collection, the reader's personal view and the first rows of the opening view.",
    status: "action-backed",
    actions: ["get-page-open-read"],
    exception:
      "Hidden from agent tools with agentTool: false because it only bundles reads for the browser's first paint; agents read the same data with get-document, get-content-database and query-content-database-items.",
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/get-page-open-read.db.test.ts",
      "app/lib/page-open-collection.test.tsx",
      "app/hooks/use-documents.page-open.test.tsx",
    ],
  },
  {
    id: "editor.private-image-icons",
    surface: "editor",
    label:
      "Reuse private uploaded image icons on pages, properties, and callouts",
    uiEntrypoints: [
      "app/components/editor/EmojiPicker.tsx",
      "app/components/editor/extensions/NotionExtensions.tsx",
      "app/components/icons/private-icon-assets.ts",
    ],
    durableEffect:
      "Private image assets stay outside SQL; authorized element references store asset IDs and are checked against the current page or property before serving the image.",
    uiImplementation:
      "The icon picker reads owned assets through list-private-icon-assets; page and property actions validate assignments, and callouts authorize private asset references through register-private-callout-icon before editing the live body.",
    status: "action-backed",
    actions: ["list-private-icon-assets", "register-private-callout-icon"],
    exception:
      "Uploading an image and serving its binary bytes use file-upload and non-JSON routes; durable assignment uses the shared actions.",
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "server/lib/private-icon-references.db.test.ts",
      "app/components/icons/private-icon-assets.test.ts",
    ],
  },
  {
    id: "editor.breadcrumbs-and-link-targets",
    surface: "editor",
    label:
      "Show page breadcrumbs and peer menus, and resolve page-link blocks and local-source reference previews",
    uiEntrypoints: [
      "app/components/editor/DocumentEditor.tsx",
      "app/components/editor/DocumentToolbar.tsx",
      "app/components/editor/extensions/NotionExtensions.tsx",
      "app/components/editor/ContentReferencePreview.tsx",
      "app/hooks/use-content-links.ts",
    ],
    durableEffect: null,
    uiImplementation:
      "Breadcrumbs read the bounded active-item navigation context and load peer menus from the Files navigation page when opened; page-link blocks and reference previews resolve only their own targets instead of listing the workspace.",
    status: "action-backed",
    actions: ["resolve-content-links"],
    exception:
      "resolve-content-links is hidden with agentTool: false because it only resolves link targets for rendering; agents read linked pages with get-document and search-documents.",
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/resolve-content-links.db.test.ts",
      "app/hooks/use-content-links.test.ts",
      "app/components/editor/DocumentToolbar.breadcrumb.test.tsx",
    ],
  },
  {
    id: "editor.backlinks",
    surface: "editor",
    label:
      "See the pages that link to or mention a page, in its Info panel or from the count by its title",
    uiEntrypoints: [
      "app/components/editor/DocumentBacklinks.tsx",
      "app/components/editor/DocumentInfoPanel.tsx",
      "app/components/editor/DocumentEditor.tsx",
      "app/hooks/use-backlinks.ts",
    ],
    durableEffect:
      "Every save of a page body records which pages its links, page mentions and sub-page blocks point to, one row per linking page and target. A recurring sweep records the links in pages saved before the index existed.",
    uiImplementation:
      "Info's Linked from section and the count by the title read list-backlinks as the signed-in person, which keeps only linking pages they can open and leaves out pages in Trash until they are restored. A page write from another tab or an agent refreshes an open list.",
    status: "action-backed",
    actions: ["list-backlinks"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/page-links.db.test.ts",
      "shared/page-links-in-body.test.ts",
      "app/components/editor/DocumentBacklinks.test.tsx",
      "app/hooks/content-action-refresh.backlinks.test.ts",
    ],
  },
  {
    id: "editor.clip-embeds",
    surface: "editor",
    label:
      "Turn a pasted Clips link into a Clip block, play it, and comment on its moments in the page's margin",
    uiEntrypoints: [
      "app/components/editor/extensions/VideoLinkForm.tsx",
      "app/components/editor/clip-embed/ClipEmbedBlock.tsx",
      "app/routes/p.$id.tsx",
    ],
    durableEffect:
      "The page body stores a ClipEmbed tag naming the recording; playback grants and comment threads are fetched from Clips per view and never stored. A Clip's comments are saved in Clips through add-clip-comment and resolve-clip-comment, never in Content.",
    uiImplementation:
      "The video block's Link tab reads where Clips lives through get-clips-links and inserts the ClipEmbed block; the player reads get-clip-playback and list-clip-comments, which check document access before asking Clips. The page's comment margin shows each open Clip thread as a card at its moment, and posts, replies, and resolves through add-clip-comment and resolve-clip-comment, which also need page comment access. Agents write the same ClipEmbed tag with edit-document, read a Clip's threads with list-clip-comments, comment with add-clip-comment, and view-screen names the recording of a selected Clip.",
    status: "action-backed",
    actions: [
      "get-clips-links",
      "get-clip-playback",
      "list-clip-comments",
      "add-clip-comment",
      "resolve-clip-comment",
    ],
    exception:
      "get-clips-links and get-clip-playback are hidden with agentTool: false because they feed the player short-lived media URLs; agents read the ClipEmbed tag with get-document and the selected Clip with view-screen.",
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/clip-embed-actions.test.ts",
      "app/components/editor/clip-embed/ClipEmbedBlock.test.tsx",
      "app/components/editor/extensions/VideoLinkForm.test.tsx",
    ],
  },
  {
    id: "editor.clip-uploads",
    surface: "editor",
    label: "Upload a video into a page as a Clip while Clips in pages is on",
    uiEntrypoints: [
      "app/components/editor/extensions/VideoBlock.tsx",
      "app/components/editor/clip-embed/ClipUploadGate.tsx",
      "app/components/editor/clip-embed/ClipEmbedBlock.tsx",
      "app/components/editor/VisualEditor.tsx",
    ],
    durableEffect:
      "Clips saves the file as a private Clip bound to the page, and the page body stores the ClipEmbed tag naming it. The file is held only in the uploading tab's memory and never passes through Content.",
    uiImplementation:
      "The Upload tab reads where the Clip would be saved through get-clip-upload-status. Picking, dropping, or pasting a video calls create-clip-upload, which checks edit access and the flag before asking Clips for a ticket; the browser then posts the chunks straight to Clips. view-screen reports this tab's uploads and whether each is sending, being made, or failed. An outside agent holding a video file calls create-video-upload over MCP: it runs the same check and start, hands the agent the chunk URL and the ClipEmbed tag, and the agent posts the chunks to Clips and writes the tag with edit-document.",
    status: "action-backed",
    actions: [
      "get-clip-upload-status",
      "create-clip-upload",
      "create-video-upload",
    ],
    exception:
      "get-clip-upload-status and create-clip-upload are hidden with agentTool: false because they serve the editor's Upload tab and the file its tab holds. create-video-upload is MCP-only (agentTool: false, mcpTool: true): an outside agent can read a local file and post it to Clips, but the app's own agent has no files to send. Agents see the editor's uploads through view-screen and link an existing Clip by writing the ClipEmbed tag with edit-document.",
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/clip-upload-actions.test.ts",
      "server/lib/clips-peer.test.ts",
      "app/components/editor/extensions/video-block-clip-upload.test.tsx",
      "app/components/editor/clip-embed/clip-uploads.test.ts",
    ],
  },
  {
    id: "editor.analytics-charts",
    surface: "editor",
    label:
      "Turn a pasted Analytics panel link into a chart that keeps the panel's numbers, refresh it (on its own, when an editor opens the page), and see when its panel changed",
    uiEntrypoints: [
      "app/components/editor/analytics-chart/analytics-chart-paste.ts",
      "app/components/editor/analytics-chart/AnalyticsChartBlock.tsx",
      "app/components/editor/DocumentToolbar.tsx",
      "app/routes/p.$id.tsx",
    ],
    durableEffect:
      "The page body stores an AnalyticsChart tag holding the panel's numbers as Analytics ran them for the editor who added or refreshed it, plus the dashboard's sharing at that moment. Readers see only those numbers; Content never queries a data source. A citation row per page and dashboard lets the dashboard list the pages that hold its charts.",
    uiImplementation:
      "Pasting a panel link reads where Analytics lives through get-analytics-links, then capture-analytics-chart checks edit access and has Analytics run the panel as the editor; the editor confirms first when more people can open the page than the dashboard. Refresh calls capture-analytics-chart again and replaces the block's data. get-analytics-chart-status reads each dashboard's sharing and panel fingerprints for the editor's changed mark. Sharing a page with charts from narrower dashboards asks first; making it public also weighs the charts in the sub-pages that go public with it, read through list-sub-page-analytics-charts. A table never goes wider than its dashboard, in the page or its sub-pages. Every save of a page body records which dashboards its charts come from; Analytics' Cited in list reads list-analytics-chart-citations as the signed-in person, which keeps only pages they can open that still hold a chart from the dashboard. Agents call capture-analytics-chart and write the returned tag with edit-document.",
    status: "action-backed",
    actions: [
      "get-analytics-links",
      "capture-analytics-chart",
      "get-analytics-chart-status",
      "list-sub-page-analytics-charts",
      "list-analytics-chart-citations",
    ],
    exception:
      "get-analytics-links, get-analytics-chart-status and list-sub-page-analytics-charts are hidden with agentTool: false because they serve the editor's paste handler, changed mark and share dialog; agents read the chart's numbers from the AnalyticsChart tag with get-document and refresh it with capture-analytics-chart.",
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/analytics-chart-actions.test.ts",
      "server/lib/analytics-chart-sharing.test.ts",
      "app/components/editor/analytics-chart/AnalyticsChartBlock.test.tsx",
      "app/components/editor/analytics-chart/analytics-chart-paste.test.ts",
      "app/components/editor/analytics-chart/analytics-chart-share.test.ts",
      "actions/analytics-chart-citations.db.test.ts",
    ],
  },
  {
    id: "editor.design-screens",
    surface: "editor",
    label:
      "Turn a pasted Design screen link into a pinned picture of the screen, refresh it, and see when the screen changed or has open comments",
    uiEntrypoints: [
      "app/components/editor/design-screen/design-screen-paste.ts",
      "app/components/editor/design-screen/DesignScreenBlock.tsx",
      "app/components/editor/DocumentToolbar.tsx",
      "app/routes/p.$id.tsx",
    ],
    durableEffect:
      "The page body stores a DesignScreen tag naming the design and screen, the width and fingerprint it was captured at, the design's sharing at that moment, and who pinned it when. The picture Design rendered for that editor is kept as one of the page's private images, so it loads only for people who can open the page.",
    uiImplementation:
      "Pasting a screen link reads where Design lives through get-design-links, then capture-design-screen checks edit access, has Design render the screen as the editor, and keeps the picture with the page's private images; the editor confirms first when more people can open the page than the design, and a public page only takes screens from public designs. Refresh calls capture-design-screen again at the same width and replaces the block's data. get-design-screen-status reads the design's sharing, each screen's fingerprint and its open comments for signed-in readers who can open the design. Sharing a page with screens from narrower designs asks first; making it public also weighs the screens in the sub-pages that go public with it, read through list-sub-page-design-screens. Agents call capture-design-screen and write the returned tag with edit-document.",
    status: "action-backed",
    actions: [
      "get-design-links",
      "capture-design-screen",
      "get-design-screen-status",
      "list-sub-page-design-screens",
    ],
    exception:
      "get-design-links, get-design-screen-status and list-sub-page-design-screens are hidden with agentTool: false because they serve the editor's paste handler, the block's changed and comments marks and the share dialog; agents read the screen from the DesignScreen tag with get-document and refresh it with capture-design-screen.",
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/design-screen-actions.test.ts",
      "server/lib/design-peer.test.ts",
      "app/components/editor/design-screen/DesignScreenBlock.test.tsx",
      "app/components/editor/design-screen/design-screen-paste.test.ts",
      "app/components/editor/design-screen/design-screen-share.test.ts",
    ],
  },
  {
    id: "editor.link-cards",
    surface: "editor",
    label:
      "Turn a pasted Design, Slides or Clips link into a card that shows the item's title to readers who can open it",
    uiEntrypoints: [
      "app/components/editor/link-card/link-card-paste.ts",
      "app/components/editor/link-card/LinkCardBlock.tsx",
      "app/routes/p.$id.tsx",
    ],
    durableEffect:
      "The page body stores a LinkCard tag naming only the owning app and the link, never the title. Markdown, HTML and PDF exports carry the plain link.",
    uiImplementation:
      "Pasting a link alone on a line reads where the apps live through get-link-card-origins and swaps the line for the card as its own undo step; a link that carries a token or key stays a plain link. Each card asks read-link-summaries, which asks the owning app's read-link-summary as the signed-in reader and returns the title only when that reader can open the item; signed-out readers make no call. Agents write the same LinkCard tag with edit-document.",
    status: "action-backed",
    actions: ["get-link-card-origins", "read-link-summaries"],
    exception:
      "get-link-card-origins and read-link-summaries are hidden with agentTool: false because they serve the editor's paste handler and each reader's card; agents read and write the LinkCard tag with get-document and edit-document.",
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/link-card-actions.test.ts",
      "shared/link-card-block.spec.ts",
      "app/components/editor/link-card/LinkCardBlock.test.tsx",
      "app/components/editor/link-card/link-card-paste.test.ts",
    ],
  },
  {
    id: "editor.suggested-edits",
    surface: "editor",
    label: "Propose reviewable suggested edits (track changes)",
    uiEntrypoints: [
      "app/components/editor/DocumentEditor.tsx",
      "app/components/editor/ReviewDiscussionTools.tsx",
      "app/components/editor/CommentsSidebar.tsx",
    ],
    durableEffect:
      "Pending suggestions are stored as authored proposal records; the canonical page body stays unchanged until a reviewer accepts.",
    uiImplementation:
      "The editor's suggesting mode creates proposals through the core create-resource-suggestion action with tracked-change operations; agents propose typed find/replace suggestions through suggest-document-edit.",
    status: "action-backed",
    actions: ["suggest-document-edit"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: ["actions/suggest-document-edit.db.test.ts"],
  },
  {
    id: "editor.blocks-field-word-count",
    surface: "editor",
    label: "Inspect per-field word counts",
    uiEntrypoints: ["app/components/editor/DocumentInfoPanel.tsx"],
    durableEffect:
      "Authorized Blocks-field word counts read the current field without combining sibling fields.",
    uiImplementation:
      "Page Info projects live per-field counts; agents request the same exact field through a read-only action.",
    status: "action-backed",
    actions: ["get-blocks-field-word-count"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/get-blocks-field-word-count.test.ts",
      "app/components/editor/DocumentInfoPanel.test.ts",
    ],
  },
  {
    id: "editor.client-formatting-and-insertions",
    surface: "editor",
    label:
      "Rich text formatting, selection state, slash block insertion, and copy actions",
    uiEntrypoints: [
      "app/components/editor/BubbleToolbar.tsx",
      "app/components/editor/SlashCommandMenu.tsx",
      "app/components/editor/DocumentToolbar.tsx",
    ],
    durableEffect: null,
    uiImplementation:
      "Formatting and insertion controls mutate the local editor transaction; persistence is covered by the document save row.",
    status: "client-only-ephemeral",
    actions: [],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "none",
    followUpPR: null,
  },
  {
    id: "editor.inline-table-structure",
    surface: "editor",
    label:
      "Change an inline table's rows, columns, cells, headers, page width and colours",
    uiEntrypoints: [
      "app/components/editor/TableHoverControls.tsx",
      "app/components/editor/BlockActionsMenu.tsx",
      "app/components/editor/table-commands.ts",
    ],
    durableEffect:
      "The page body's table changes: rows and columns inserted, deleted, moved, duplicated or cleared, cell text, the header row and column, fit to page width, and row, column and cell colours.",
    uiImplementation:
      "The row, column and block menus and the drag handles change the table in the editor transaction, which the document save row persists; agents call edit-table, which changes only that table's lines through the revisioned edit-document mutation.",
    status: "action-backed",
    actions: ["edit-table"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "shared/table-edits.spec.ts",
      "actions/edit-table.db.test.ts",
    ],
  },
  {
    id: "editor.interactive-html-block",
    surface: "editor",
    label:
      "Add, edit, run, open full screen, link to and read the source of an interactive HTML block",
    uiEntrypoints: [
      "app/components/editor/extensions/InteractiveHtmlBlockView.tsx",
      "app/components/editor/SlashCommandMenu.tsx",
      "app/components/editor/block-menu-registry.ts",
    ],
    durableEffect:
      "The page body holds the block's HTML as an `html interactive` code block; running it, opening it full screen and showing its source save nothing.",
    uiImplementation:
      "The slash menu and the block's source change the editor transaction, which the document save row persists. Agents write and edit the same fence with edit-document, which refuses a block that could not work, and read each block's link from get-document and pull-document.",
    status: "action-backed",
    actions: ["edit-document", "get-document", "pull-document"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "app/components/editor/interactive-html-block.spec.ts",
      "app/components/editor/interactive-html/sealed-frame.spec.ts",
      "shared/interactive-html.spec.ts",
      "shared/interactive-html-fallback.spec.ts",
      "actions/_document-edit-mutation.db.test.ts",
      "actions/get-document.agent-read.db.test.ts",
    ],
  },
  {
    id: "editor.agent-assist-prompts",
    surface: "editor",
    label: "Ask AI from slash generation or comment context",
    uiEntrypoints: [
      "app/components/editor/SlashCommandMenu.tsx",
      "app/components/editor/CommentsSidebar.tsx",
    ],
    durableEffect:
      "No direct durable mutation; the prompt asks the agent to use document actions when it decides to write.",
    uiImplementation:
      "Client composes context and sends it to agent chat rather than directly calling an LLM or mutating data.",
    status: "client-assist",
    actions: [],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "none",
    followUpPR: null,
  },
  {
    id: "editor.page-checks",
    surface: "editor",
    label:
      "Add, change, pause, delete, run and skip a page's checks, and read what each found",
    uiEntrypoints: [
      "app/components/editor/page-checks/PageCheckDialog.tsx",
      "app/components/editor/page-checks/PageCheckMarks.tsx",
      "app/components/editor/page-checks/PageChecksSection.tsx",
      "app/components/editor/page-checks/page-checks-context.tsx",
    ],
    durableEffect:
      "Checks, their stored results and skipped places are saved per page; viewers and public readers are sent none of them.",
    uiImplementation:
      "The add box tries a sentence with the same shared counting try-page-check uses; the dots, the Info list and the header count read list-page-checks; Check now and the typing pause call run-page-checks; agents use the same actions.",
    status: "action-backed",
    actions: [
      "add-page-check",
      "delete-page-check",
      "list-page-checks",
      "run-page-checks",
      "skip-page-check",
      "try-page-check",
      "update-page-check",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/page-checks.db.test.ts",
      "shared/page-checks.spec.ts",
    ],
  },
  {
    id: "sharing.document-discoverability-and-export",
    surface: "sharing",
    label: "Share, hide from search, export, and reveal documents",
    uiEntrypoints: [
      "app/components/editor/DocumentToolbar.tsx",
      "app/hooks/use-documents.ts",
    ],
    durableEffect:
      "Search discoverability, shareable copies, exports, and OS reveal requests are managed through Content actions.",
    uiImplementation:
      "Toolbar actions call sharing/export/discoverability actions; local source reveal is host-only and hidden from model tools.",
    status: "action-backed",
    actions: [
      "export-document",
      "read-composer-source",
      "read-document-file",
      "reveal-local-source-file",
      "set-document-discoverability",
      "share-local-file-document",
    ],
    exception:
      "read-composer-source is MCP-only (agentTool: false, mcpTool: true): Design's and Slides' prompt boxes call it over A2A to attach a page as a reference, under the caller's own access. Content's own UI has no entry point for it, and its agent reads pages with list-documents, search-documents and get-document. read-document-file is MCP-only the same way: Mail's Attach from Content calls it over A2A to attach a page as a Markdown file or a collection as a CSV, under the caller's own access; Content's own agent and UI export with export-document.",
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/_local-file-documents.test.ts",
      "actions/read-composer-source.db.test.ts",
      "actions/read-document-file.db.test.ts",
    ],
    evalScenarioIds: ["local-file-source-truth"],
  },
  {
    id: "sharing.titles-in-other-apps",
    surface: "sharing",
    label: "Show a page's title where another app links to it",
    uiEntrypoints: ["app/routes/_app.page.$id.tsx"],
    durableEffect:
      "None. Content answers each request with the title the caller may see, and the asking app stores nothing.",
    uiImplementation:
      "Design's Built from line asks read-link-summary for the titles of the pages a design was built from, over A2A as the signed-in reader, and links each one to its page here.",
    status: "action-backed",
    actions: ["read-link-summary"],
    exception:
      "read-link-summary is for other apps only (agentTool: false, mcpTool: \"search\"), under the caller's own access. Content's own UI has no entry point for it, and its agent reads pages with get-document.",
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: ["actions/read-link-summary.db.test.ts"],
  },
  {
    id: "sharing.page-in-a-chat",
    surface: "sharing",
    label: "Show a page an agent made in the chat that asked for it",
    uiEntrypoints: ["app/routes/view.page.tsx"],
    durableEffect:
      "None. The chat's view draws the page create-document returned and stores nothing.",
    uiImplementation:
      "create-document's result view draws the new page read-only at /view/page inside the chat. When the host kept the page from the view, the view reads it again through the host with get-page-view, which returns the same fields cut to the same size, records no view and refreshes no linked source.",
    status: "action-backed",
    actions: ["get-page-view"],
    exception:
      "get-page-view serves only that view (agentTool: false), under the caller's own access. It is listed for the app alone (visibility [\"app\"]), so a host that checks its tool list lets the view call it. Content's own UI never calls it, and agents read pages with get-document.",
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/create-document-view.db.test.ts",
      "app/__tests__/page-view.test.tsx",
    ],
  },
  {
    id: "sharing.mail-notes",
    surface: "sharing",
    label: "Keep notes about people from Mail",
    uiEntrypoints: ["app/routes/_app.page.$id.tsx"],
    durableEffect:
      "Each note is a dated line on that person's page in a private Mail notes collection in the user's Personal space, one row per email address. Mail stores no copy.",
    uiImplementation:
      "Mail's Notes widget reads a person's page with get-mail-note and adds a line with add-mail-note, over A2A as the signed-in user. The collection and its pages open and edit here like any other.",
    status: "action-backed",
    actions: ["add-mail-note", "get-mail-note"],
    exception:
      "get-mail-note and add-mail-note are for Mail only (agentTool: false, mcpTool: true), under the caller's own access. add-mail-note opts in to direct A2A writes (publicAgent.directWrite), the one Content write Mail can make; it only creates the caller's own Mail notes collection, a row in it and a line at the end of that row's page. Content's own agent and UI use the ordinary collection and page actions on the same pages.",
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: ["actions/_mail-notes.db.test.ts"],
  },
  {
    id: "sharing.agent-text-lock",
    surface: "sharing",
    label: "Set what agents can do on a page",
    uiEntrypoints: [
      "app/components/editor/DocumentToolbar.tsx",
      "app/components/editor/AgentsShareTab.tsx",
    ],
    durableEffect:
      "The level is stored on the document. At Can comment and Can view every action that writes a page's text or icon refuses an agent's call; at Can view agents are also refused comments, replies, reactions, suggested edits, Notion comment sync and Clip comments, and Ask AI can't answer there. The exception is a GitHub folder sync an agent starts: pages following a GitHub file are view-only in Content anyway, and it doesn't name one page.",
    uiImplementation:
      "The Share panel's Agents tab calls the set-document-agent-text-lock Action with the level picked: Can view, Can comment or Can edit.",
    status: "action-backed",
    actions: ["set-document-agent-text-lock"],
    exception:
      "set-document-agent-text-lock is hidden with agentTool: false because the level has to hold against agents, so only a person can change it.",
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/agent-text-lock.db.test.ts",
      "app/components/editor/AgentLevel.ui.test.tsx",
      "app/components/editor/AgentsShareTab.ui.test.tsx",
    ],
  },
  {
    id: "database.tab-freeze-rule",
    surface: "database",
    label: "Freeze a collection's tab while a row's status has chosen values",
    uiEntrypoints: [
      "app/components/editor/DocumentBlockFields.tsx",
      "app/hooks/use-document-properties.ts",
    ],
    durableEffect:
      "The rule is stored on the tab's column. While a row's status or select column has one of its values, every save to that row's tab is refused, from people and agents alike, and the tab's column and the column it keys on can't be deleted or retyped, nor a named value removed, until the rule is lifted.",
    uiImplementation:
      "The tab menu's Freeze while submenu calls the set-blocks-field-freeze-rule Action; the frozen tab shows a lock and a read-only note.",
    status: "action-backed",
    actions: ["set-blocks-field-freeze-rule"],
    exception:
      "set-blocks-field-freeze-rule is hidden with agentTool: false because the rule holds agents to it, so only a person with full access to the collection can set or lift one. Agents meet the rule as a COLUMN_RULE_FROZEN refusal from set-document-property and the block actions.",
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/column-rules.db.test.ts",
      "shared/column-rules.test.ts",
    ],
  },
  {
    id: "header.page-full-width",
    surface: "header",
    label: "Turn a page's Full width layout on or off",
    uiEntrypoints: [
      "app/components/editor/DocumentToolbar.tsx",
      "app/components/editor/use-page-full-width.ts",
    ],
    durableEffect:
      "The setting is stored on the page, so everyone who opens it sees the same layout. On, the page's text and tables use the page's whole width; off, its text keeps the reading width.",
    uiImplementation:
      "The page's ••• menu has a Full width switch that calls the set-document-full-width Action and redraws the open page at once.",
    status: "action-backed",
    actions: ["set-document-full-width"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/set-document-full-width.db.test.ts",
      "app/components/editor/DocumentToolbar.full-width.ui.test.tsx",
    ],
  },
  {
    id: "header.import-markdown-files",
    surface: "header",
    label: "Import Markdown files as pages and undo the import",
    uiEntrypoints: [
      "app/components/editor/DocumentToolbar.tsx",
      "app/components/editor/VisualEditor.tsx",
      "app/components/editor/ContentImportDialog.tsx",
    ],
    durableEffect:
      "Imported pages with an import History entry, provenance, and the original file; undo moves unedited imports to Trash. Each page records the file name and aliases it answers to in [[wiki links]], and greyed links elsewhere in the space connect to it when it arrives; set-page-names records those names on a page already in Content.",
    uiImplementation:
      "The page menu and a dropped .md file open one dialog that previews with dryRun, applies, and offers Undo through the import actions.",
    status: "action-backed",
    actions: ["import-content", "undo-content-import", "set-page-names"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: ["actions/import-content.db.test.ts"],
  },
  {
    id: "sharing.os-reveal-local-source",
    surface: "sharing",
    label: "Reveal a local source file in the system file manager",
    uiEntrypoints: [
      "app/components/editor/DocumentToolbar.tsx",
      "actions/reveal-local-source-file.ts",
    ],
    durableEffect: null,
    uiImplementation:
      "A trusted host opens the OS file manager for a local file path; the action is intentionally hidden from the model with agentTool: false.",
    status: "host-only",
    actions: ["reveal-local-source-file"],
    exception:
      "OS reveal depends on trusted local host capabilities and should not spend agent tool surface or imply portable hosted behavior.",
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "seeded",
    followUpPR: "Local folder exception/docs PR",
  },
  {
    id: "database.lifecycle-and-trash",
    surface: "database",
    label: "Create, soft-delete, restore, list, and inspect content databases",
    uiEntrypoints: [
      "app/components/editor/SlashCommandMenu.tsx",
      "app/hooks/use-content-database.ts",
      "app/hooks/use-documents.ts",
    ],
    durableEffect:
      "Database pages and database records are created, read, soft-deleted, restored, and listed.",
    uiImplementation:
      "Database creation and lifecycle controls call content database actions.",
    status: "action-backed",
    actions: [
      "create-content-database",
      "create-inline-content-database",
      "delete-content-database",
      "describe-content-database",
      "get-content-database",
      "list-content-databases",
      "list-trashed-content-databases",
      "restore-content-database",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-database-lifecycle.db.test.ts",
      "actions/list-content-databases.db.test.ts",
      "server/plugins/agent-chat.spec.ts",
      "../../packages/core/src/server/agent-chat/content-a2a-capabilities.spec.ts",
    ],
    evalScenarioIds: ["database-source-scope"],
  },
  {
    id: "database.table-query-page",
    surface: "database",
    label: "Query one constrained table page while retaining database metadata",
    uiEntrypoints: [
      "app/components/editor/database/DatabaseView.tsx",
      "app/hooks/use-content-database.ts",
    ],
    durableEffect: null,
    uiImplementation:
      "The table view loads changed search, filter, and sort results through a page-only action while the base database response remains visible; the sidebar uses the same action's separate bounded navigation projection.",
    status: "action-backed",
    actions: ["query-content-database-items"],
    exception:
      "This UI-only bounded projection is intentionally hidden with agentTool: false; agents use get-content-database for database reads and list-documents, get-document, search-documents, and navigate for workspace navigation.",
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-database-lifecycle.db.test.ts",
      "app/hooks/use-content-database.test.ts",
    ],
  },
  {
    id: "database.collection-to-table",
    surface: "database",
    label: "Turn an inline collection into a table",
    uiEntrypoints: [
      "app/components/editor/BlockActionsMenu.tsx",
      "app/components/editor/use-turn-collection-into-table.ts",
    ],
    durableEffect:
      "The page body swaps the inline collection's block for a table of its rows; the save that drops the block soft-deletes the collection, and one that brings the block back restores it.",
    uiImplementation:
      "The block menu reads the rows the inline view shows through a read-only action, builds a table in the editor and saves the page.",
    status: "action-backed",
    actions: ["read-collection-table"],
    exception:
      "This UI-only read is hidden with agentTool: false; agents read a collection with get-content-database or a CSV from export-document, and write the table into the page with edit-document.",
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/read-collection-table.db.test.ts",
      "actions/content-database-lifecycle.db.test.ts",
      "e2e/table-controls.spec.ts",
    ],
  },
  {
    id: "database.form-submissions",
    surface: "database",
    label:
      "Submit a collection's form as a new row, from its Form view or a form link",
    uiEntrypoints: [
      "app/components/editor/database/FormView.tsx",
      "app/components/form-link/FormLinkPage.tsx",
      "app/routes/form.$token.tsx",
    ],
    durableEffect:
      "One submission engine checks every answer against the collection's rules, then creates the row page, its property values and a receipt together; resending the same key returns the first receipt instead of a second row.",
    uiImplementation:
      "The Form view calls the same submission action exposed to agents. The page a form's link opens reads the form with get-content-form and sends its answers with submit-content-form under one idempotency key, written to the browser's draft with the exact answers before each send, the same pair an agent uses for its person. A form without a page is answered from the questions get-content-form returns. While a form isn't accepting answers, get-content-form returns only its title, the form_closed refusal and the signed-in sender's own receipts, for the page and agents alike. The page names who it shows as answering (answeringAs: anonymous or the signed-in email) on its read, its Submit and every draft save and read; when the form would now record or show someone else, the action refuses with sender_changed before reading or writing anything, and the page reads the session and form again, keeps the browser's answers under the account that typed them, says so, and sends nothing more until the person acts. A send whose outcome isn't known keeps its exact answers and key in the browser and is retried unchanged until it settles, even if the form's questions change meanwhile.",
    status: "action-backed",
    actions: [
      "submit-content-database-form",
      "get-content-form",
      "submit-content-form",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/submit-content-database-form.db.test.ts",
      "actions/content-forms.db.test.ts",
      "actions/content-form-link.db.test.ts",
      "app/components/form-link/FormLinkPage.test.tsx",
    ],
  },
  {
    id: "database.form-settings",
    surface: "database",
    label:
      "Set who may answer a collection's form through its link, and its thank-you message",
    uiEntrypoints: [
      "app/components/editor/form-canvas/ShareFormPanel.tsx",
      "app/components/editor/DocumentToolbar.tsx",
      "app/components/editor/form-canvas/FormCanvasView.tsx",
    ],
    durableEffect:
      "content_forms stores one Form view's link token, who may answer (anonymous, signed in, or the collection's organization), whether it accepts answers, one answer per person, the thank-you message and the form's page.",
    uiImplementation:
      "The form's page is set when a Form view is added or written as a page (database.form-page). The Share form panel, opened beside Share on the form's page or from the collection's Form view, reads the settings with get-content-form-settings and changes who's answering, one answer per person, accepting answers, the thank-you message and the link with configure-content-form, as agents do. The panel sends one change at a time per form, folding changes made meanwhile into the next, so the last choice made is the one stored and shown.",
    status: "action-backed",
    actions: ["configure-content-form", "get-content-form-settings"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-forms.db.test.ts",
      "actions/content-form-link.db.test.ts",
      "app/components/editor/form-canvas/ShareFormPanel.test.tsx",
    ],
  },
  {
    id: "database.form-page",
    surface: "database",
    label:
      "Add a form to a collection as one plain page whose question blocks ask for its columns",
    uiEntrypoints: [
      "app/components/editor/database/DatabaseView.tsx",
      "app/components/editor/form-canvas/FormCanvasView.tsx",
      "app/components/editor/form-canvas/FormPageProvider.tsx",
    ],
    durableEffect:
      "A page inside the collection (not one of its rows, with the collection's owner) holds the form's question blocks among ordinary blocks, and content_forms points the Form view at it; the Form view then asks exactly the page's questions.",
    uiImplementation:
      "Adding a Form view makes its page with create-content-form-page and opens it in Content's editor; a Form view without a page offers to write one. The editor finds the form behind a page with get-content-form-page, and the Form view renders the page read-only with live answer fields that submit through submit-content-database-form.",
    status: "action-backed",
    actions: ["create-content-form-page", "get-content-form-page"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-form-page.db.test.ts",
      "app/components/editor/form-canvas/FormCanvasView.test.tsx",
    ],
  },
  {
    id: "database.form-questions",
    surface: "database",
    label:
      "Ask a new question or an existing column on a form's page, and rename, require, explain or retype it",
    uiEntrypoints: [
      "app/components/editor/form-canvas/FormQuestionBlock.tsx",
      "app/components/editor/SlashCommandMenu.tsx",
    ],
    durableEffect:
      "A new question makes its column at once, named after its wording; renaming a question changes only that column's name; a question's required flag, help and placeholder live in its block on the page; its kind of answer is its column's type, changed only while the column holds no answers. Removing a question's block keeps its column and answers.",
    uiImplementation:
      "The slash menu inserts a question block and creates its column with add-content-form-question, or brings in a column the collection has. The block renames its column with update-content-form-question, one rename at a time, and edits required, help and placeholder in place on the page; agents set those with update-content-form-question and edit the rest of the page with edit-document.",
    status: "action-backed",
    actions: ["add-content-form-question", "update-content-form-question"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-form-page.db.test.ts",
      "app/components/editor/form-canvas/FormQuestionBlock.test.tsx",
      "app/components/editor/form-canvas/form-slash-items.test.ts",
      "app/components/editor/form-canvas/latest-wins-queue.test.ts",
    ],
  },
  {
    id: "database.form-drafts",
    surface: "database",
    label: "Keep a signed-in sender's unsent answers to a form",
    uiEntrypoints: ["app/components/form-link/FormLinkPage.tsx"],
    durableEffect:
      "content_form_drafts holds one signed-in sender's unsent answers per form until they submit, clear them, or the draft expires.",
    uiImplementation:
      "The page a form's link opens keeps answers in the browser under whoever is answering (a signed-in account, or signed out) and restores nothing until the session is known; signing in from the link page moves the signed-out answers to that account once. For a signed-in sender it reads their draft with get-content-form-draft and saves it with save-content-form-draft as they type, one save at a time, each naming the account it saves for (answeringAs) so a session changed under the page is refused with sender_changed instead of reading or writing another account's draft. Submit waits for the first draft read to land and the last save; if the read fails the page says so and offers to try again or go on with the answers shown. Submitting clears the draft. save-content-form-draft refuses with form_closed while the form isn't accepting answers.",
    status: "action-backed",
    actions: [
      "save-content-form-draft",
      "get-content-form-draft",
      "clear-content-form-draft",
    ],
    exception:
      "Hidden with agentTool: false: a draft keeps a person's answers between visits to the answering page, while an agent answering a form sends every answer at once with submit-content-form and has nothing to keep.",
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-forms.db.test.ts",
      "actions/content-form-link.db.test.ts",
      "app/components/form-link/FormLinkPage.test.tsx",
      "app/components/form-link/form-link-drafts.test.ts",
    ],
  },
  {
    id: "database.form-inline",
    surface: "database",
    label:
      "Put a collection's form on any page, where the page's readers answer it in place",
    uiEntrypoints: [
      "app/components/editor/form-inline/ContentFormBlock.tsx",
      "app/components/editor/form-inline/content-form-paste.ts",
      "app/components/form-link/FormLinkPage.tsx",
    ],
    durableEffect:
      "The page's body holds a ContentForm block with only the form link's token; answers go through the form's own submission action and rules, and the page shows the form and nothing else of its collection.",
    uiImplementation:
      "Pasting a form's link from this app on its own line in a page turns it into the form; pasting it on a form's page leaves it a link. The block reads and answers the form with get-content-form and submit-content-form, the pair the form's link page uses, so it has the same answer fields, drafts, Submit, thank-you, What you sent and refusals, and stays answerable while the page is edited. For someone who can edit the collection, get-content-form-location names the collection, Form view and page behind the link, and the block offers Edit form and Share form. A replaced link shows page editors why and takes the new link in the block's settings; a removed form shows a plain notice. Agents put a form on a page by writing <ContentForm link=\"<form link>\" /> with edit-document.",
    status: "action-backed",
    actions: [
      "get-content-form",
      "submit-content-form",
      "get-content-form-location",
      "edit-document",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-form-inline.db.test.ts",
      "app/components/editor/form-inline/ContentFormBlock.test.tsx",
      "app/components/editor/form-inline/content-form-paste.test.ts",
      "shared/content-form-block.spec.ts",
      "app/components/form-link/FormLinkPage.test.tsx",
    ],
  },
  {
    id: "database.form-provenance",
    surface: "database",
    label:
      "See which form a record came through and how its sender was known, and filter a view to one form",
    uiEntrypoints: [
      "app/components/editor/DocumentProperties.tsx",
      "app/components/editor/database/DatabaseView.tsx",
      "app/components/editor/database/filter-kit.ts",
      "app/components/editor/form-canvas/ShareFormPanel.tsx",
    ],
    durableEffect:
      "A built-in Form column (type form_response) reads each record's content_form_submissions row: the Form view it came through, that view's name, and its sender, the signed-in email or anonymous. A saved view filter on that column keeps one form's answers.",
    uiImplementation:
      "Making a form's page adds the Form column once. The table and the record's properties show the form's name and sender, anonymous for an anonymous answer; the filter menu offers the collection's forms. See answers in the Share form panel calls show-content-form-answers, which reuses or adds a table view filtered to that form, and opens it. Agents add the column with configure-document-property (type form_response) and filter a view with update-content-database-view, or call show-content-form-answers.",
    status: "action-backed",
    actions: [
      "show-content-form-answers",
      "configure-document-property",
      "update-content-database-view",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-form-inline.db.test.ts",
      "app/components/editor/DocumentProperties.scalar.ui.test.tsx",
      "app/components/editor/database/filter-kit.test.ts",
      "shared/database-query.test.ts",
      "app/components/editor/form-canvas/ShareFormPanel.test.tsx",
    ],
  },
  {
    id: "database.form-link-media",
    surface: "database",
    label:
      "Show the images and Clips on a form's page to whoever its link lets in",
    uiEntrypoints: [
      "app/components/form-link/FormLinkPage.tsx",
      "app/components/editor/clip-embed/use-clip-playback.ts",
    ],
    durableEffect: null,
    uiImplementation:
      "get-content-form returns hour-long links to the private images the form's page itself shows and that are bound to it, drops any other private image, and drops links, bookmarks and cards that point into Content (a link keeps its words). The Clip block on the link page plays through get-content-form-clip-playback, which checks the link lets the reader in, the form is accepting answers and the form's page shows that Clip as the Clip player reads it.",
    status: "action-backed",
    actions: ["get-content-form", "get-content-form-clip-playback"],
    exception:
      "get-content-form-clip-playback is hidden with agentTool: false: it returns short-lived video URLs for a browser's player, while agents get the form's own text and image links from get-content-form.",
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-form-link.db.test.ts",
      "shared/form-link-canvas.spec.ts",
    ],
  },
  {
    id: "database.rows",
    surface: "database",
    label: "Add, duplicate, move, open, edit, and remove database rows",
    uiEntrypoints: [
      "app/components/editor/DocumentDatabase.tsx",
      "app/components/editor/database/DatabaseView.tsx",
    ],
    durableEffect:
      "Database row memberships and ordering are created, duplicated, moved, edited, and removed without deleting the backing page; bounded migrations atomically update row bodies and properties through the same canonical data model.",
    uiImplementation:
      "Row controls call row actions; the editor and agent share stable Blocks identities for one-block edits; selected-row duplicate/removal call bounded batch actions, while bounded whole-database schema-and-body migrations use one validated, receipt-backed action instead of many partial writes.",
    status: "action-backed",
    actions: [
      "add-database-item",
      "update-database-item",
      "upsert-database-item-by-key",
      "list-content-database-blocks",
      "mutate-content-database-block",
      "remove-database-items",
      "duplicate-database-items",
      "duplicate-database-item",
      "update-database-items",
      "patch-database-items",
      "migrate-content-database-rows",
      "manage-content-database-migration",
      "move-database-item",
      "set-document-property",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/database-row-batch-actions.db.test.ts",
      "actions/upsert-database-item-by-key.db.test.ts",
      "actions/patch-database-items.db.test.ts",
      "actions/migrate-content-database-rows.db.test.ts",
      "actions/content-database-block-actions.db.test.ts",
      "parity/__tests__/database-row-batch-reliability.test.ts",
    ],
    evalScenarioIds: [
      "database-bulk-row-reliability",
      "database-distinct-row-patches",
    ],
  },
  {
    id: "database.private-preview-drafts",
    surface: "database",
    label: "Persist and reconcile a user's private database-page preview draft",
    uiEntrypoints: [
      "app/components/editor/database/DatabaseView.tsx",
      "app/hooks/use-documents.ts",
    ],
    durableEffect:
      "A user's private preview draft is read, saved, conflict-checked, or deleted without changing the shared database page until the normal save flow applies it.",
    uiImplementation:
      "The database preview uses the shared draft actions to preserve in-progress body edits across hydration and conflict states.",
    status: "action-backed",
    actions: [
      "get-preview-document-draft",
      "resolve-preview-document-draft",
      "update-preview-document-draft",
    ],
    exception:
      "These per-user editor-state actions are intentionally hidden from agent tools because preview drafts are a private UI recovery mechanism.",
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: ["actions/preview-document-draft.db.test.ts"],
  },
  {
    id: "database.properties-and-view-config",
    surface: "database",
    label: "Configure properties, values, ordering, and saved views",
    uiEntrypoints: [
      "app/components/editor/DocumentProperties.tsx",
      "app/components/editor/DocumentDatabase.tsx",
      "app/components/editor/database/DatabaseView.tsx",
      "app/hooks/use-document-properties.ts",
    ],
    durableEffect:
      "Property schemas, property values, property order, filters, sorts, grouping, hidden columns, view type, and view settings are stored.",
    uiImplementation:
      "Property popovers and database view controls call document property and view actions.",
    status: "action-backed",
    actions: [
      "configure-document-property",
      "delete-document-property",
      "duplicate-document-property",
      "get-content-database-personal-view",
      "list-document-properties",
      "reorder-document-property",
      "search-content-database-rows",
      "set-document-property",
      "update-content-database-personal-view",
      "update-content-database-view",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/database-setup-mcp.db.test.ts",
      "actions/bind-content-database-source-field.db.test.ts",
      "actions/content-database-source-actions.test.ts",
      "actions/resync-content-database-source.db.test.ts",
    ],
    evalScenarioIds: ["database-source-scope"],
  },
  {
    id: "database.fill-column-with-ai",
    surface: "database",
    label:
      "Fill a collection column with AI from each row's page, stop the fill, retry a failed cell, and follow up on a cell in chat",
    uiEntrypoints: [
      "app/components/editor/database/column-fill.tsx",
      "app/components/editor/database/DatabaseView.tsx",
      "app/components/editor/DocumentProperties.tsx",
    ],
    durableEffect:
      "A fill stores its column, instruction, and each row's cell status. Each row runs one quiet agent, five at a time, that reads the row's page and saves the cell through a generation-guarded property write, so an edit made during the run stays. Runs keep going with no tab open and their chats stay out of chat history.",
    uiImplementation:
      "The column header menu opens Fill with AI, which shows the cell count before starting. The header shows progress with Stop, cells show waiting, running, or failed, and a cell's editor holds Edit in chat, Try again, and Open chat; all of it goes through the same Actions the agent calls.",
    status: "action-backed",
    actions: [
      "fill-column-cell",
      "list-column-fills",
      "retry-column-fill-cell",
      "start-column-fill",
      "stop-column-fill",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "server/lib/column-fill.db.test.ts",
      "app/components/editor/database/column-fill.ui.test.tsx",
    ],
  },
  {
    id: "database.rules",
    surface: "database",
    label:
      "Add, change, turn off, and delete collection rules that set a column when a row is added or a column changes, and read their runs",
    uiEntrypoints: [
      "app/components/editor/database/ContentRulesDialog.tsx",
      "app/components/editor/DocumentToolbar.tsx",
    ],
    durableEffect:
      "content_rules stores each rule's trigger, condition, and the column it sets. A write that adds a row or changes a watched column records a content_rule_runs row in the same transaction; a worker runs it right after commit, and the recurring sweep retries it on the webhook schedule. The rule's change is a keyed row update made as the rule's owner, so a retry after a crash finds the receipt and changes nothing, and a rule's own change records no runs.",
    uiImplementation:
      "The collection page's menu opens Rules, behind the Rules Lab. Its Rules tab adds, edits, turns off, and deletes rules with the app's own selects, and its Runs tab lists each run with its row, who started it, and done, skipped, waiting, or failed; all of it goes through the same Actions the agent calls.",
    status: "action-backed",
    actions: [
      "create-content-rule",
      "delete-content-rule",
      "list-content-rule-runs",
      "list-content-rules",
      "update-content-rule",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "server/lib/content-rules.db.test.ts",
      "app/components/editor/database/ContentRulesDialog.ui.test.tsx",
    ],
  },
  {
    id: "database.change-webhooks",
    surface: "database",
    label:
      "Register, list, and remove webhooks that send a signed event when a row is added, a connected source syncs changed rows, a property changes, or a comment is created or resolved",
    uiEntrypoints: [
      "app/components/editor/database/DatabaseView.tsx",
      "app/components/editor/database/DatabaseWebhooksPanel.tsx",
    ],
    durableEffect:
      "content_webhooks stores the URL, scope, event filter, and a reference to the signing secret in app secrets; a property, comment or row event writes content_webhook_deliveries rows in the same transaction as its change, and they are sent right after commit and retried by the recurring sweep with the same event ID. Adding a row in the app, by an agent, through a form, as a duplicate or by a source sync queues row.created in the transaction that writes it. A GitHub sync that changes rows, or a Builder refresh that adds rows, queues one source.synced after it commits, best effort, not in that transaction; a source's first import, including a Builder model's first read over several steps, sends only source.synced, and switching a Builder source to add rows sends neither. Only edits to a value send property.changed: deleting a property, a type change that clears values, deleting rows or pages, imports, a source sync's edits to existing rows, and row migrations send no property.changed.",
    uiImplementation:
      "Collection settings' Webhooks page lists a collection's webhooks with their recent deliveries, adds one and shows its signing secret once, and removes one, through the same actions agents and MCP clients call. Only collection admins see it.",
    status: "action-backed",
    actions: [
      "create-content-webhook",
      "list-content-webhooks",
      "delete-content-webhook",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-webhooks.db.test.ts",
      "actions/content-row-webhooks.db.test.ts",
      "actions/content-row-created-webhook-paths.test.ts",
      "actions/github-source.db.test.ts",
      "app/components/editor/database/DatabaseWebhooksPanel.ui.test.tsx",
      "server/lib/content-webhook-signature.test.ts",
    ],
  },
  {
    id: "source-sync.database-source-bindings",
    surface: "source-sync",
    label:
      "Attach, inspect, refresh, disconnect, join, and bind database sources",
    uiEntrypoints: [
      "app/components/editor/DocumentDatabase.tsx",
      "app/components/editor/DocumentProperties.tsx",
      "app/components/editor/database/AnalyticsSourcePanels.tsx",
      "app/components/editor/database/DatabaseView.tsx",
      "app/components/editor/database/GitHubLinkDialog.tsx",
      "app/components/editor/database/GitHubSourcePanel.tsx",
      "app/components/editor/database/GitHubSourceStatusLine.tsx",
      "app/components/editor/database/GitHubUnlinkDialog.tsx",
      "app/hooks/use-content-database.ts",
      "app/hooks/use-github-folder.ts",
    ],
    durableEffect:
      "Mounted database source metadata, fields, source role, join keys, and source-field/property bindings are stored and refreshed.",
    uiImplementation:
      "Database settings and property UI call source actions through Content database hooks.",
    status: "action-backed",
    actions: [
      "add-content-database-source-field-property",
      "add-github-pull-requests",
      "attach-content-database-source",
      "bind-content-database-source-field",
      "change-content-database-source-role",
      "check-github-connection",
      "create-github-collection",
      "create-github-pull-request-collection",
      "disconnect-content-database-source",
      "get-content-database-source",
      "link-github-folder",
      "list-builder-cms-models",
      "list-notion-database-sources",
      "preview-content-database-source-attach",
      "refresh-content-database-source",
      "resolve-github-sync-conflict",
      "suggest-source-join-key",
      "sync-github-folder",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/_analytics-panel-source-adapter.test.ts",
      "actions/bind-content-database-source-field.db.test.ts",
      "actions/content-database-source-actions.test.ts",
      "actions/github-pull-requests-source.db.test.ts",
      "actions/github-source-review.db.test.ts",
      "actions/github-source.db.test.ts",
      "actions/resync-content-database-source.db.test.ts",
      "app/components/editor/database/DatabaseView.github-sources.ui.test.tsx",
      "app/components/editor/database/GitHubLinkDialog.ui.test.tsx",
      "app/components/editor/database/GitHubSourcePanel.ui.test.tsx",
      "app/components/editor/database/GitHubSourceStatusLine.ui.test.tsx",
      "app/components/editor/database/github-availability.test.ts",
      "app/hooks/use-github-folder.test.ts",
      "app/lib/github-link-dialog.test.ts",
    ],
    evalScenarioIds: ["database-source-scope"],
  },
  {
    id: "source-sync.builder-cms-review-and-write-gates",
    surface: "source-sync",
    label:
      "Review, stage, validate, cancel, and execute Builder CMS source writes",
    uiEntrypoints: [
      "app/components/editor/DocumentDatabase.tsx",
      "app/components/editor/DocumentProperties.tsx",
      "app/components/editor/database/DatabaseView.tsx",
      "app/components/editor/database-sources/BuilderSourceReviewDialog.tsx",
    ],
    durableEffect:
      "Builder source write mode, staged publish and unpublish picks, staged reviews, pre-dispatch cancellations, validation records, and bounded execution records are created through guarded actions.",
    uiImplementation:
      "Builder source dialogs call review, write-mode, validation, staging, and execution actions; the Builder status property's picker calls set-builder-entry-status.",
    status: "action-backed",
    actions: [
      "cancel-prepared-builder-source-update",
      "execute-builder-source-batch",
      "execute-builder-source-execution",
      "prepare-builder-source-execution",
      "prepare-builder-source-review",
      "preview-builder-source-review",
      "review-content-database-source-change-set",
      "set-builder-entry-status",
      "set-content-database-source-write-mode",
      "stage-builder-source-bulk-update",
      "stage-builder-revision",
      "validate-builder-source-execution",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/builder-source-review-gates.db.test.ts",
      "actions/cancel-prepared-builder-source-update.db.test.ts",
      "actions/execute-builder-source-execution.test.ts",
      "actions/set-builder-entry-status.db.test.ts",
      "actions/stage-builder-source-bulk-update.db.test.ts",
    ],
    evalScenarioIds: ["builder-source-review-readonly"],
  },
  {
    id: "source-sync.builder-article-autosave",
    surface: "source-sync",
    label:
      "Save a new Builder article to Builder on its own while it is a draft",
    uiEntrypoints: [
      "app/components/editor/DocumentProperties.tsx",
      "app/components/editor/database/DatabaseView.tsx",
      "app/components/editor/database-sources/BuilderArticleAutosave.tsx",
    ],
    durableEffect:
      "An article created in a Builder collection keeps a per-article switch and the outcome of its last automatic save; each save goes through the same review and guarded execution as Review Builder update.",
    uiImplementation:
      "The collection and row page poll list-builder-article-autosaves, call run-builder-article-autosave for rows whose edits have sat still, and flip the switch with set-builder-article-autosave.",
    status: "action-backed",
    actions: [
      "list-builder-article-autosaves",
      "run-builder-article-autosave",
      "set-builder-article-autosave",
    ],
    exception:
      "These actions are hidden from the model with agentTool: false because they drive an open editor's automatic saves; agents push the same changes through prepare-builder-source-review and execute-builder-source-execution.",
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/builder-article-autosave.db.test.ts",
      "actions/_builder-article-autosave-rules.test.ts",
      "app/components/editor/database-sources/BuilderArticleAutosave.ui.test.tsx",
    ],
  },
  {
    id: "source-sync.builder-body-hydration-worker",
    surface: "source-sync",
    label: "Process queued Builder CMS body hydration work",
    uiEntrypoints: [
      "app/components/editor/DocumentEditor.tsx",
      "app/components/editor/database/DatabaseView.tsx",
      "app/hooks/use-content-database.ts",
    ],
    durableEffect:
      "Queued Builder body hydration entries are processed into readable Content document/database body state.",
    uiImplementation:
      "Editor and database views trigger bounded queue processing through the shared action surface after source sync exposes hydration work.",
    status: "action-backed",
    actions: ["process-builder-body-hydration"],
    exception:
      "This action is intentionally hidden from the model with agentTool: false because it is an internal bounded queue worker; agents should use source refresh, review, and execution actions rather than manually driving hydration internals.",
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: ["actions/_database-source-utils.test.ts"],
  },
  {
    id: "source-sync.builder-required-field-materialization",
    surface: "source-sync",
    label: "Add required Builder publishing fields to a connected collection",
    uiEntrypoints: [
      "app/components/editor/database/DatabaseView.tsx",
      "app/hooks/use-content-database.ts",
    ],
    durableEffect:
      "Required Builder fields are materialized as editable Content properties in one local mutation.",
    uiImplementation:
      "Connected-source settings call the shared materialization action and refresh the database cache.",
    status: "action-backed",
    actions: ["materialize-builder-required-fields"],
    exception:
      "This bounded safe-model setup action is intentionally hidden from the agent tool list; the visible source settings surface invokes it.",
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: ["actions/materialize-builder-required-fields.test.ts"],
  },
  {
    id: "source-sync.builder-documents",
    surface: "source-sync",
    label: "List, pull, check, and push Builder docs/blog MDX documents",
    uiEntrypoints: [
      "actions/list-builder-docs.ts",
      "actions/pull-builder-doc.ts",
      "actions/check-builder-doc.ts",
      "actions/push-builder-doc.ts",
    ],
    durableEffect:
      "Builder docs/blog entries can be read into Content, checked locally, and pushed through guarded Builder document actions.",
    uiImplementation:
      "Currently agent/action-facing rather than a primary visible UI surface.",
    status: "action-backed",
    actions: [
      "check-builder-doc",
      "list-builder-docs",
      "pull-builder-doc",
      "push-builder-doc",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "seeded",
    followUpPR: null,
  },
  {
    id: "source-sync.provider-api-and-staged-datasets",
    surface: "source-sync",
    label:
      "Inspect provider APIs and stage/query/delete large provider datasets",
    uiEntrypoints: [
      "actions/provider-api-catalog.ts",
      "actions/provider-api-docs.ts",
      "actions/provider-api-request.ts",
      "actions/query-staged-dataset.ts",
    ],
    durableEffect:
      "Provider API metadata and staged dataset scratch storage support scoped agent/source analysis.",
    uiImplementation:
      "Agent-facing provider API substrate; UI parity is capability parity rather than a visible button-by-button mapping.",
    status: "action-backed",
    actions: [
      "delete-staged-dataset",
      "list-staged-datasets",
      "provider-api-catalog",
      "provider-api-docs",
      "provider-api-request",
      "query-staged-dataset",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "seeded",
    followUpPR: null,
  },
  {
    id: "local-files.import-export-mounted-folder",
    surface: "local-files",
    label: "Import, check, export, push, and remove local folder source files",
    uiEntrypoints: [
      "app/routes/_app.local-files.tsx",
      "actions/import-content-source.ts",
      "actions/export-content-source.ts",
    ],
    durableEffect:
      "Local Markdown/MDX source files are imported into Content documents, editable Content documents are exported back to source-friendly files, and imported source entries can be removed without deleting files on disk.",
    uiImplementation:
      "UI reads/writes browser or Desktop folder handles around import/export actions.",
    status: "action-backed",
    actions: [
      "connect-local-folder-source",
      "disconnect-local-folder-source",
      "export-content-source",
      "import-content-source",
      "remove-local-file-source",
      "resolve-local-folder-conflict",
      "sync-local-folder-source",
      "sync-manifest-local-folder-source",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/_local-file-documents.test.ts",
      "actions/local-folder-source.db.test.ts",
    ],
    evalScenarioIds: ["local-file-source-truth"],
  },
  {
    id: "local-files.host-folder-handles",
    surface: "local-files",
    label: "Choose, persist, remove, and write trusted local folder handles",
    uiEntrypoints: ["app/routes/_app.local-files.tsx"],
    durableEffect:
      "Host directory handles and browser/Desktop write permissions are managed outside SQL action state.",
    uiImplementation:
      "Browser File System Access and Desktop bridge APIs own the physical folder handles and writes.",
    status: "host-only",
    actions: [],
    exception:
      "Mounted local folders require browser/Desktop host handles that agents cannot safely or portably hold as normal tools.",
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "none",
    followUpPR: "Local folder exception/docs PR",
  },
  {
    id: "local-files.components-workspace",
    surface: "local-files",
    label: "Register, list, and write local MDX component workspaces",
    uiEntrypoints: [
      "app/routes/_app.local-files.tsx",
      "actions/register-local-component-workspace.ts",
      "actions/list-local-component-files.ts",
      "actions/write-local-component-file.ts",
    ],
    durableEffect:
      "Trusted local component workspace registration and component file reads/writes support local MDX previews.",
    uiImplementation:
      "Desktop-host workspace registration is hidden from model tools; listed/written files use Content actions once registered.",
    status: "host-only",
    actions: [
      "list-local-component-files",
      "register-local-component-workspace",
      "write-local-component-file",
    ],
    exception:
      "Workspace registration depends on a trusted Desktop folder path and is intentionally hidden with agentTool: false.",
    reliabilityRisk: "none",
    spinePriority: "P1",
    testCoverage: "seeded",
    followUpPR: "Local folder exception/docs PR",
  },
  {
    id: "notion.route-backed-document-sync",
    surface: "source-sync",
    label:
      "Notion document sync status, link, unlink, pull, push, resolve, create, search, and disconnect",
    uiEntrypoints: [
      "app/hooks/use-notion.ts",
      "app/components/editor/DocumentToolbar.tsx",
      "app/components/editor/NotionSyncBar.tsx",
      "app/components/editor/DocumentEditor.tsx",
    ],
    durableEffect:
      "Notion connection state, page search, link metadata, and local/remote document body sync state are read or mutated through Content actions.",
    uiImplementation:
      "Notion document sync hooks call the shared action surface; OAuth auth-url/callback routes remain route-shaped because they depend on browser redirects.",
    status: "action-backed",
    actions: [
      "connect-notion-status",
      "create-and-link-notion-page",
      "disconnect-notion",
      "link-notion-page",
      "list-notion-links",
      "pull-notion-page",
      "push-notion-page",
      "refresh-notion-sync-status",
      "resolve-notion-sync-conflict",
      "search-notion-pages",
      "sync-notion-comments",
      "unlink-notion-page",
    ],
    exception:
      "Notion OAuth auth-url and callback routes remain route-shaped because they initiate and receive browser redirects rather than normal app data mutations.",
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: ["parity/__tests__/matrix-route-gap-classify.test.ts"],
    routePatterns: ["/api/notion/auth-url", "/api/notion/callback"],
  },
  {
    id: "comments.ai-intents",
    surface: "comments",
    label:
      "Mention AI in a comment to reply, suggest an edit, or apply it and resolve feedback, then undo an applied change",
    uiEntrypoints: [
      "app/components/editor/CommentsSidebar.tsx",
      "app/components/editor/comment-ai.tsx",
    ],
    durableEffect:
      "Requests retain the submitted mode, selected provider and model, source feedback, and document revisions. Auto persists one classified intent before a separately scoped execution run records the reply, suggestion, or verified edit receipt. An applied edit keeps a bounded before/after preview, and its requester can reverse the exact edits and reopen the thread.",
    uiImplementation:
      "A structured AI recipient in the Comment composer starts the request through the shared action surface. Auto classification can submit only a finite intent; execution can call only the context action and the operation bound to that persisted intent.",
    status: "action-backed",
    actions: [
      "apply-comment-ai-request",
      "create-comment-ai-suggestion",
      "get-comment-ai-context",
      "list-comment-ai-requests",
      "reconcile-comment-ai-session",
      "reply-to-comment-ai-request",
      "retry-comment-ai-request",
      "start-comment-ai-request",
      "submit-comment-ai-classification",
      "undo-comment-ai-request",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/comment-ai-flow.test.ts",
      "actions/undo-comment-ai-request.db.test.ts",
      "app/components/editor/comment-ai.test.tsx",
      "server/lib/comment-ai-progress.test.ts",
    ],
  },
  {
    id: "comments.t3-code-agents",
    surface: "comments",
    label:
      "Tag one of your own T3 Code agents in a comment, pick the thread it answers in, see it working, and get its answer as a reply",
    uiEntrypoints: [
      "app/components/editor/CommentComposer.tsx",
      "app/components/editor/T3ThreadPicker.tsx",
      "app/components/editor/T3AgentRequestLine.tsx",
    ],
    durableEffect:
      "add-comment stores the tag as a mention and, in the same transaction, a t3_agent_requests row owned by the comment's author; an agent's comment never makes one. sync-t3-agent-requests starts a thread on the author's T3 Code or messages the picked one with the comment as the request, the discussion as background and the page, follows that turn, and posts the thread's final message once as a reply attributed to the agent, for the author.",
    uiImplementation:
      "With the T3 Code agents Lab on and T3 Code connected, the @ menu lists the author's own agents under Your agents and a pill under the comment box picks the thread. While a request is unfinished, the author's open page calls the sync action every few seconds and shows a line under the comment; everyone sees the reply.",
    status: "action-backed",
    actions: [
      "add-comment",
      "list-t3-agent-requests",
      "sync-t3-agent-requests",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: ["actions/t3-agent-requests.db.test.ts"],
  },
  {
    id: "comments.email-preferences",
    surface: "comments",
    label:
      "Read and turn the current user's comment, reply, and mention emails on or off",
    uiEntrypoints: [
      "app/components/settings/notification-settings.tsx",
      "app/routes/_app.settings.tsx",
    ],
    durableEffect:
      "The per-user content-user-prefs setting stores emailNotifications, which the comment senders read before emailing each recipient.",
    uiImplementation:
      "Settings reads the preference and saves the switch optimistically, with rollback, through the same Actions the agent calls.",
    status: "action-backed",
    actions: [
      "get-content-notification-prefs",
      "update-content-notification-prefs",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: [
      "actions/content-notification-prefs.test.ts",
      "app/components/settings/notification-settings.test.tsx",
    ],
  },
  {
    id: "comments.reactions",
    surface: "comments",
    label: "React to a comment or reply with an emoji, or remove your reaction",
    uiEntrypoints: [
      "app/components/editor/CommentEntry.tsx",
      "app/components/editor/CommentReactions.tsx",
    ],
    durableEffect:
      "One row per person, emoji, and comment in agent_review_comment_reactions; list-comments returns per-comment counts with the viewer's own reactions, and deleting a comment removes its reactions.",
    uiImplementation:
      "The reaction chips and add-reaction picker call react-to-comment with an optimistic update, and agents use the same action.",
    status: "action-backed",
    actions: ["react-to-comment", "list-comments"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: ["actions/react-to-comment.db.test.ts"],
  },
  {
    id: "comments.threads",
    surface: "comments",
    label: "List, add, reply, resolve, reopen, and delete comment threads",
    uiEntrypoints: [
      "app/components/editor/CommentsSidebar.tsx",
      "app/hooks/use-comments.ts",
    ],
    durableEffect:
      "Comment threads, replies, anchors, mentions, resolution state, and deletion are stored through comment actions.",
    uiImplementation:
      "Comment hooks call comment actions; comment positioning is client-only editor geometry.",
    status: "action-backed",
    actions: [
      "add-comment",
      "delete-comment",
      "get-comment-image-storage",
      "list-comments",
      "update-comment",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "seeded",
    followUpPR: null,
  },
  {
    id: "comments.collection-overview",
    surface: "comments",
    label:
      "See which Collection rows and Property values have open comments, and read every row's threads at once",
    uiEntrypoints: [
      "app/components/editor/database/database-item-comments.tsx",
      "app/components/editor/property-comments.tsx",
    ],
    durableEffect:
      "Collection reads return each readable row's open-thread count and per-Property counts; list-content-database-comments returns every readable row's threads with their text or Property target.",
    uiImplementation:
      "Table rows and cells show counts from the Collection read and open the row's Comments; agents read all threads through list-content-database-comments.",
    status: "action-backed",
    actions: ["list-content-database-comments", "add-comment"],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P2",
    testCoverage: "covered",
    followUpPR: null,
    coverageRefs: ["actions/content-database-comments.db.test.ts"],
  },
  {
    id: "versions.history-and-restore",
    surface: "versions",
    label:
      "Open version history, name versions, compare one with the current page, and restore a previous document version",
    uiEntrypoints: [
      "app/components/editor/VersionHistoryPanel.tsx",
      "app/hooks/use-document-versions.ts",
    ],
    durableEffect:
      "Document versions are listed with named ones first, can be named or unnamed, compare with the current page, and restore the document while snapshotting current state; one History entry's changes can be read, and undone while later edits stay.",
    uiImplementation:
      "Version panel reads, names, compares, and restores through document version actions.",
    status: "action-backed",
    actions: [
      "list-document-versions",
      "list-document-history",
      "list-document-history-checkpoints",
      "get-document-history-checkpoint",
      "get-document-history-change",
      "name-document-version",
      "compare-document-versions",
      "restore-document-version",
      "undo-document-change",
    ],
    exception: null,
    reliabilityRisk: "none",
    spinePriority: "P0",
    testCoverage: "seeded",
    followUpPR: null,
  },
];
