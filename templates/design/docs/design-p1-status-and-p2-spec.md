# Design: P1 status and P2 tech spec

Two parts: where P1 stands in the code today, then the plan for P2 and the P1 gaps.
Requirement IDs come from the Design requirements doc. P2 ships Dec 14 with drafts and `Merge to main`.

Paths are under `templates/design/` unless they start with a package or repo name.
`ai-services` and `builder-internal` are the other two repos. builder-internal only hosts Design (identity, proxy, branch binding, flag `agent-native-design-as-editor`, default off).

# Part 1: P1 status notes

## What is built

| ID | Ask | Status | Evidence |
|---|---|---|---|
| AO1 | Sign in | Done | Builder identity exchange in builder-internal; core auth in agent-native |
| AO2 | Project open only to invitees | Done | Core sharing, `packages/core/src/sharing/access.ts` |
| AO3 | Owner has full control; several Owners | Partial | Creator is the one Owner (`ownerEmail`); extra "owners" are core `admin` shares mapped to Owner in `server/lib/design-roles.ts` |
| AO4 | Editor edits, builds, shares | Done | `server/lib/design-roles.ts` |
| AO5 | Commenter: read-only preview and comments, no canvas or agent | Partial | Canvas editing gated (`use-editor-generation-and-access.ts:1231`); agent chat hidden only when the AN Studio flag is on (`app/components/layout/Layout.tsx:143`) |
| AO6 | Owners invite Editor/Commenter; Editors invite Commenter | Done | `packages/core/src/sharing/actions/share-resource.ts:95`, `actions/invite-design-commenter.ts` |
| AO7 | Agent acts with the asker's role | Done | Every write checks editor or higher before using the owner's Builder credentials (`server/lib/owner-access.ts:23`, `server/lib/undo-turn.ts:30`) |
| AO8 | Can't lose the last Owner | Done | Creator is stored as `ownerEmail` and unshare only deletes share rows (`access.ts:960`) |
| AO9 | All see comments; delete own; Owner/Editor resolve any | Done | `packages/core/src/review/actions/list-review-comments.ts:179`, `app/pages/design-editor/view/overview-canvas.tsx:361` |
| AN1 | UI/agent parity; agent knows view and selection | Partial | `navigation`, `design-selection` and `agent-selection` state exist; refresh and comment have no Design action |
| AN2 | Every edit, turn, build, capture, refresh, comment recorded with who and when | Partial | Comments and pending build edits have author and time (`server/db/schema.ts:328`); direct canvas edits do not |
| S1 | Chat works with only sign-in | Partial | Works with AN Studio on (`server/lib/create-design-app-project.ts:49`); without it, Home shows the Builder setup card |
| S2 | Home prompt (plus screenshot or URL) builds a React app | Partial | App mode sends only the prompt; attachments are dropped (`app/pages/Index.tsx:1110`, `:1195`) |
| S3 | Remote container, opens in Interact | Partial | Fusion container via ai-services; no Interact view (I1) |
| S4 | Builder git provider by default | Missing | No Builder-hosted default provider in builder-internal |
| B1 | Capture in Interact (three modes); empty Design view offers `Capture this screen` | Partial | `actions/capture-screen-to-canvas.ts`; empty view shows only a status card (`editor-canvas-area.tsx:633`) |
| B2 | Frame label `Hero /home` and origin info | Partial | Label is name plus `route · state` (`MultiScreenCanvas.tsx:15859`); origin panel has page, width, capture time, no device (`edit-panel/app-frame-origin-section.tsx:26`) |
| B3 | States only on request | Partial | A state frame needs a manual `?an-state=` fixture flow (`.agents/skills/full-app-build/SKILL.md:145`); `create-design-state` makes panel rows, not frames |
| B4 | Frames match, editable HTML/CSS | Done | Sanitized captures, `shared/capture-sanitize.ts` |
| B5 | Element → source trace | Done | `CapturedElement.anchor` in `shared/app-frames.ts` |
| B6 | Stop | Done | `actions/stop-agent-run.ts`, ai-services `abort-branch.ts` |
| R1 | Smart click, double-click in, readable layer names | Done | Tag-to-name labels (`bridge/editor-chrome.bridge.ts:14676`); double-click into groups covered by `group-frame-click-depth.bridge.spec.ts` |
| R2 | Properties panel | Done | `app/components/design/EditPanel.tsx` |
| R3 | Instant edit and changed marker | Partial | Edits apply instantly; only a per-frame pending count shows, no per-element marker (`MultiScreenCanvas.tsx:13796`) |
| R4 | Pending changes stay on canvas; Build gating | Done | `use-pending-changes.ts`, `BuildMenu.tsx` |
| R5 | Build menu with before/after | Done | `app/components/design/BuildMenu.tsx` |
| R6 | Build is one agent run | Partial | `actions/build-frame-changes.ts` runs one build per design; also auto-starts in the background |
| R7 | Built frames refresh in place with history; misses stay pending | Partial | Changes "stay pending until each frame is refreshed" (`build-frame-changes.ts:47`); refresh is manual |
| R8 | Copies | Done | "All N copies" or "Just this one" in `EditPanel.tsx` and `shared/pending-changes.ts` |
| R9 | Data values read-only | Done | Data-bound text flagged with Ask agent, `app/components/design/bridge/data-bound-text.ts` |
| K1 | One status badge | Done | `server/lib/frame-status.ts` |
| K2 | Manual refresh keeps history | Partial | Refresh re-captures (`refreshFrameId`, `capture-screen-to-canvas.ts:394`); history is the version list |
| G1 | Selection scoping | Partial | `agent-selection` state scopes edits |
| G2 | Agent turn on frames with pending changes offers Build / Discard / Cancel | Missing | Dialog only on mode switch (`app/pages/DesignEditor.tsx:366`) |
| I1 | Full-screen Interact with chat and read-only Code panel | Missing | No Interact route in `app/routes/`; Code panel strings unused (`app/i18n/en-US.ts:1352`) |
| I2 | Design ↔ Interact round trip | Done | Leaving Interact focuses the matching frame (`domains/use-interact-location.ts:112`); frames open in Interact (`use-editor-modes.ts:671`); AN Studio designs only |
| I3 | Interact chat changes show when the agent finishes | Done | Preview reloads on `lastRunFinishedAt` (`use-editor-live-edits-and-presence.ts:936`) |
| H1 | Undo/redo excludes the agent | Missing | Adopted agent content is pushed into undo history (`effects/adopt-db-file-content.ts:198`) |
| H2 | Reject or undo an agent turn | Done | `actions/reject-agent-turn.ts`, `actions/undo-agent-turn.ts` |
| H3 | Reopen restores everything | Done | Pending rebuilt from frame baselines (`use-pending-changes.ts:84`); chat from `app/lib/design-chat-history.ts` |
| SH1 | Share builds a preview | Done | `actions/create-app-preview.ts` |
| SH2 | Link opens Interact read-only with comments | Partial | `app/pages/SharePreview.tsx` opens the preview only |
| SH3 | Access-only links | Done | Core sharing general access |
| SH4 | Owner invites, changes, removes | Done | `app/components/design/share/share-helpers.ts` |
| C1 | Desktop only, phone notice | Done | `appPreview.desktopOnly` notice in `app/pages/SharePreview.tsx` |
| C2 | Comment pins to element and version, in Interact or Design | Partial | Pins to a design node id; no version, nothing on the running app |
| C3 | Interact pins and comment-mode toggle | Partial | Pins in Design only |
| V1 | Comments panel | Partial | `ReviewCommentsPanel.tsx`; no open-in-Interact |
| F1 | Home list | Done | Thumbnails and edited time, `app/components/home/DesignRecentGrid.tsx` |
| M1 | Events | Done | `server/lib/design-tracking.ts` |
| DS1 | Base UI design system scaffold | Missing | Scaffold prompt has none (`actions/create-builder-app.ts:166`) |
| DS2 | Variants | Done | `actions/present-design-variants.ts` |
| DS3 | Tokens first | Done | `actions/apply-starter-tokens.ts` |

## Built but not in the P1 spec

| Area | What exists | Where |
|---|---|---|
| Agent turns | Reject latest turn, undo an older turn, runs list, broken-app banner | `actions/reject-agent-turn.ts`, `actions/undo-agent-turn.ts`, `actions/list-app-runs.ts`, `server/lib/undo-turn.ts` |
| Build pipeline | One running build per design, retry one change, landed / missed / failed per change, 200-change cap | `actions/build-frame-changes.ts`, `server/lib/build-frame-changes.ts`, `shared/build-status.ts` |
| Drafts | Merge and discard of the single draft, version snapshots and restore | `actions/merge-draft.ts`, `actions/restore-design-version.ts` |
| Comments | Notification modes, review-agent pipeline (request, propose, apply, reply) | `actions/start-review-agent-request.ts`, `actions/propose-review-agent-changes.ts`, `actions/apply-review-agent-changes.ts` |
| Sharing | Core share UI with general access, preview copies archived on each new share | `app/components/design/share/`, `actions/create-app-preview.ts` |
| Limits | Credit and app-limit gating | `server/lib/an-studio-limits.ts` |
| Canvas | Presence, selection rewrites, tweaks, component linking, visual-edit handoff | `app/components/design/` |
| Design mode | Shaders, effects, 3D, Figma and `.fig` import, HubSpot email export | `actions/`, `app/components/design/` |
| ai-services | Per-user and per-space rate limits; `createdVia=design-preview` is write-protected; lock fails closed; secure-ingress rollout mode per space; idle-DB email skipped for Design | `service/projects/agent-native-user.ts`, `projects/endpoints/branches.ts`, `app-session/mode.ts`, `kubernetes/endpoints/neon-reconciler.ts` |
| builder-internal | Host bundle build and release, same-origin proxy for `/design-host/**` and `/an/design/**`, landing states, identity refresh and 5xx retry, local `builder.io launch`, one screen per served route | `packages/agent-native-design-host/`, `packages/api/src/agent-native-design-proxy.ts`, `packages/app/components/content-editor/agent-native-design-*.ts` |

## What P1 still needs

| ID | Missing |
|---|---|
| AO3, AO5 | Several real Owners; agent chat hidden from Commenters always |
| AN1, AN2 | Refresh and comment actions; who/when on canvas edits |
| S1–S4 | Chat without AN Studio, screenshot and URL on the prompt, Interact on open, Builder git default |
| B1–B3 | `Capture this screen` empty state, `Hero /home` label with device, states without a manual fixture |
| R3, R6, R7, K2 | Per-element changed marker, Build only on click, auto-refresh after Build |
| G1, G2 | Pending-change dialog before an agent turn |
| I1 | Interact route with chat and Code panel |
| H1 | Keep agent edits out of undo |
| SH2, C2, C3, V1 | Comments on the share page and in Interact, version pins |
| DS1 | Design system in the scaffold |

# Part 2: P2 tech spec

Each row: approach, files, dependencies, size (S ≤ 2 days, M ≤ 1 week, L > 1 week), risks and open questions.
Phases run in order; rows inside a phase can run in parallel.

## Phase 0: finish P1

| ID | Approach | Files | Depends on | Size | Risks / open questions |
|---|---|---|---|---|---|
| G2 | Before an agent turn sends, check pending changes on the frames in scope. If any, show the same `Build` / `Discard` / `Cancel` dialog as the Interact switch. The agent's own action path checks too and returns a typed "pending changes" error. | `app/components/design/PendingChangesSwitchDialog.tsx`, `app/pages/DesignEditor.tsx`, `server/plugins/agent-chat.ts` | none | S | Scope = selection, or every frame on the screen when nothing is selected. |
| R7, K2 | When a build finishes, re-capture each frame it touched from the running app and push the old capture to history. Changes that missed stay pending. | `actions/build-frame-changes.ts`, `actions/capture-screen-to-canvas.ts` (`refreshFrameId`), `server/lib/frame-captures.ts` | Container keep-alive (ai-services) | M | Re-capture needs the dev server to have reloaded; wait on the build's landed status, not a timer. |
| B1 | Empty Design view shows one `Capture this screen` button that runs the whole-page capture. | `app/pages/design-editor/view/editor-canvas-area.tsx`, `app/i18n/*` | none | S | New copy needs every locale. |
| I1 | Full-screen Interact route with chat and a read-only Code panel fed by the bundle download URL. Local run stays the desktop app's existing path. | `app/routes/`, `app/pages/design-editor/interact-routes.ts`, `app/i18n/en-US.ts` (Code panel strings already there) | none | M | Code panel size for big repos: list files, load one at a time. |
| SH2, C2, C3 | Reuse the Design pin overlay on the share page and in Interact. Pin to the element's source anchor plus the preview version, not a node id. Add a comment-mode toggle in Interact. | `app/pages/SharePreview.tsx`, `app/components/visual-editor/ReviewCanvasPins.tsx`, `shared/interact-capture.ts`, `packages/core/src/review/` | I1 | L | Pins inside a cross-origin iframe need the capture bridge; the bridge is already injected (ai-services `packages/dev-tools/cli/launch/design-bridge-bootstrap.ts`). |
| AN1 | Add a Design `refresh-frame` action (thin wrapper on capture with `refreshFrameId`) and a Design `comment` action over core `create-review-comment`. | `actions/` | R7 | S | none |
| AN2 | Write a row per canvas edit batch and per comment with author and time into the existing pending-changes and review tables; no new table. | `server/db/schema.ts`, `actions/edit-design.ts` | none | S | Batch edits per gesture or the log is noise. |
| AO5 | Hide agent chat for Commenters always, not only behind the AN Studio flag, and reject Commenter chat on the server. | `app/components/layout/Layout.tsx`, `server/plugins/agent-chat.ts` | none | S | none |
| H1 | Tag adopted agent content so it skips the undo stack; undo only walks user edits. | `app/pages/design-editor/effects/adopt-db-file-content.ts`, `use-editor-history.ts` | none | S | User edits on top of an agent change: undo must rebase, not revert the agent. |
| S2 | Pass Home attachments (screenshot, URL) to `create-builder-app` instead of dropping them. | `app/pages/Index.tsx`, `actions/create-builder-app.ts` | none | S | Screenshots go through blob storage, never SQL. |
| DS1 | Scaffold every new app with a Base UI design system: tokens from `shared/starter-tokens.dtcg.json` and the seven core components. Add the instruction to the scaffold prompt. | `actions/create-builder-app.ts`, `actions/apply-starter-tokens.ts` | none | M | Builder's build step must keep the scaffold; check on 10 prompts. |

## Phase 1: drafts

| ID | Approach | Files | Depends on | Size | Risks / open questions |
|---|---|---|---|---|---|
| A3 | Replace the single `draftBranchId` with a `design_drafts` table (id, designId, branchId, name, status, createdBy). Frames, pending changes and comments get a nullable `draftId`; null means the current single draft, so the change is additive. Draft switcher in the top bar. | `server/db/schema.ts`, `shared/full-app.ts`, `server/lib/create-design-app-project.ts`, `actions/merge-draft.ts`, `actions/stop-agent-run.ts`, `server/lib/undo-turn.ts` | none | L | Each draft is its own Fusion branch and container: cost per user. When are idle drafts cleaned up? |
| A1 | Top bar shows `N not in main` from the branch's commits ahead of main, and Interact labels draft or main. | `app/components/design/BuildMenu.tsx`, Interact toolbar | A3 | S | Count source: Fusion branch API or local git log. |
| A4 | New project starts with an empty main, not the starter template (`packages/core/src/server/fusion-app.ts:684`); first prompt already builds in draft 1. | `packages/core/src/server/fusion-app.ts`, `server/lib/create-design-app-project.ts` | A3 | M | An empty main has no dev server; Interact on main needs an empty state. |
| A2 | After merge, close the draft and its canvas, then start a new draft on the next edit. Publish is SH9 (P3): P2 merges only. | `actions/merge-draft.ts`, ai-services `/projects/git/merge-pull-request` | A3 | M | Merge conflicts between two drafts: offer the agent fix in the draft, never auto-merge. |
| AO10 | `merge-draft` allows an Editor when the draft's `createdBy` is the caller; Owners merge any. | `actions/merge-draft.ts`, `server/lib/design-roles.ts` | A3 | S | none |
| SH5 | Preview copies record `source: draft | main`; the share link and page show it. Main gets the same `Share`. | `actions/create-app-preview.ts`, `app/pages/SharePreview.tsx`, ai-services `branches.ts` (`checkoutBranch`) | A3 | S | none |
| V3 | One stable link per design and source; each share adds a version under it instead of a new `previewId`. Version switcher on the share page. | `actions/create-app-preview.ts` (stop archiving older previews), `server/db/schema.ts`, `app/pages/SharePreview.tsx` | SH5 | M | Old previews are archived today (`create-app-preview.ts:99-110`); keeping N versions keeps N preview branches. Cap at 10? |
| ai-services | Count Design preview page loads and route changes as container activity. Lock the draft branch per spec. | ai-services `projects/kubernetes/`, `app-session/mode.ts` | none | M | Owned by the Fusion team. |

## Phase 2: history and comments

| ID | Approach | Files | Depends on | Size | Risks / open questions |
|---|---|---|---|---|---|
| H4 | Timeline panel reads the AN2 rows plus agent runs, with author and `in main` per row; reject from a row calls `reject-agent-turn`. Same panel in Interact. | `app/components/design/FusionAppRunsMenu.tsx` (replace), `actions/list-app-runs.ts` | AN2, A1 | M | none |
| H5 | Restore to a row: git reset of the draft to that commit plus pending changes from that point's frame baselines. Comments untouched. | `actions/restore-design-version.ts`, `server/lib/undo-turn.ts` | H4 | M | Restore on a draft shared as a preview: the preview keeps its own commit. |
| C4 | On frame refresh, compare each commented element's anchor HTML; if changed, mark the thread `outdated` and keep the screenshot taken at comment time. | `server/lib/review-node-status.ts`, `packages/core/src/review/` | R7, C2 | M | Screenshot storage goes through blob storage, never SQL. |
| AO11 | Add `collaborator` to `DesignRole`, mapped from a new share role. Same rights as Commenter, plus send-to-agent. | `server/lib/design-roles.ts`, `packages/core/src/sharing/`, `app/components/design/share/share-helpers.ts` | none | M | Core sharing role list is shared by every app; add the role without changing others. |
| C5 | Collaborator send-to-agent always runs `propose-review-agent-changes` (no write). An Editor approves, which runs `apply-review-agent-changes`. | `actions/propose-review-agent-changes.ts`, `actions/apply-review-agent-changes.ts`, `app/components/design/ReviewThreadRow.tsx` | AO11 | M | Proposal is code on a branch: approve rebases it onto the draft. Open: how results show in the main agent thread. |
| V2 | Add `Send to agent` to every thread in the comments panel, not only canvas pins; show the result in the thread. | `app/components/design/ReviewCommentsPanel.tsx`, `app/components/visual-editor/ReviewCanvasPins.tsx` | none | S | none |

## Phase 3: build, refine, scope

| ID | Approach | Files | Depends on | Size | Risks / open questions |
|---|---|---|---|---|---|
| B7 | Stream the element anchors the agent is editing from tool calls; outline them on the canvas while the turn runs. | `server/lib/app-runs.ts`, `shared/app-events.ts`, `app/components/design/MultiScreenCanvas.tsx` | none | M | Mapping a file edit to elements is approximate; show per-frame when unsure. |
| B8 | `Capture this state` button in Interact runs `capture-design-state` with a name and makes a frame. | Interact toolbar, `actions/capture-design-state.ts` | I1 | S | none |
| I4 | Open Interact from a state's frame or a state menu: load the route, then replay the state's fixture. | `actions/view-screen.ts`, `shared/interact-capture.ts` | I1, B8 | M | What a fixture can mock (API only, or auth and data) is still open. |
| R10 | After the R7 refresh, pixel-diff the drawn frame against the new capture; show the diff in the Build menu. | `server/lib/frame-captures.ts`, `app/components/design/BuildMenu.tsx` | R7 | M | Fonts and anti-aliasing noise: threshold per pixel. |
| R12 | Store the designer's sizing intent (hug / fill / fixed) on the element's pending change and keep it on the refreshed frame. | `shared/pending-changes.ts`, `app/components/design/EditPanel.tsx` | R7 | S | none |
| R13 | On select, highlight elements with the same source anchor. | `app/components/design/MultiScreenCanvas.tsx` | none | S | none |
| K3 | Done: a frame shows `Code changed` when a run edits a file in its element anchors or a shared style, token or config file. | `server/lib/frame-status.ts:25` | none | none | none |
| K4 | `Exploring` flag on frames; status, refresh and `Update` skip them. | `server/db/schema.ts`, `server/lib/frame-status.ts` | none | S | none |
| G3 | Agent instruction: when a request needs elements outside the selection, list them and ask before editing. | `AGENTS.md` and Design skills | none | S | Prompt rule, not a guarantee; measure with M1 events. |
| G4 | Pending changes are already keyed to source anchors (`shared/pending-changes.ts:19`). Scope the selection rewrite check to the selected elements instead of the whole screen's `versionHash` (`actions/propose-node-rewrite.ts:204`). | `actions/propose-node-rewrite.ts` | none | S | none |
| G5 | Attach assets, tokens and references to every Design agent turn's context. | `server/plugins/agent-chat.ts` | none | S | Token cost per turn: send a summary, not the full set. |
| R11 | When an edit needs logic, route it to the Builder agent with the frame and the asked change. | `actions/` (`send-builder-message`) | none | M | Overlaps with Build; keep one entry point. |

## Phase 4: design system

| ID | Approach | Files | Depends on | Size | Risks / open questions |
|---|---|---|---|---|---|
| DS5 | Index token usage at build time (`index-design-tokens`) and show `Used in N places` before a token change. | `actions/index-design-tokens.ts`, `actions/apply-design-token-edit.ts` | DS1 | M | none |
| DS6 | Agent instruction to use tokens and components first; the turn summary lists anything added to the design system. | `AGENTS.md`, `server/plugins/agent-chat.ts` | DS1 | S | none |
| DS7 | Done: token and component actions are shared with the UI. | none | none | none | none |
| DS10 | Themes as token sets; theme switch on a frame and in Interact swaps the set. Today Interact only switches light/dark (`shared/preview-color-scheme.ts:13`). | `shared/starter-tokens.dtcg.json`, `shared/preview-color-scheme.ts`, Interact toolbar | DS1 | M | none |

## Phase 5: accounts and start

| ID | Approach | Files | Depends on | Size | Risks / open questions |
|---|---|---|---|---|---|
| AO12 | Read the Builder org (already passed as `builderOrgId` by builder-internal) and map org Admin → Owner, Member → Editor as starting roles. Private toggle per project. | `server/lib/design-roles.ts`, builder-internal `agent-native-design-in-process.ts` | none | L | One org per workspace: reuse the existing org, never create one. Moving a project between orgs is out of scope for P2. |
| S5 | Feed the staged Figma frame into the app-mode first prompt, as design mode does. | `actions/stage-figma-reference.ts`, `server/lib/first-prompt-intake.ts` | none | S | Needs a Figma connection through the workspace connection catalog. |
| S6 | Settings toggle to run Design and Interact chat on the user's Claude Code or Codex through core harness agents. | `server/plugins/agent-chat.ts`, core harness agents | none | L | Local-only harnesses can't run against a remote container; desktop only for P2? |

## Order

1. Phase 0 (P1 gaps) and the ai-services keep-alive.
2. A3 first in phase 1; the rest of phase 1 builds on it.
3. Phases 2–5 in parallel once A3 lands, AN2 before H4.

## Out of scope for P2

P3/P4 rows the audit also covered: I5, I6, H6–H8, SH6–SH9, C6–C8, D1, K5–K7, A5, A6, S7, S8, R19.
