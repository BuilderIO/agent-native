# Design — Agent Guide

Build prototypes, variants, and handoffs through actions and shared SQL.

## Skills

Read `.agents/skills/<name>/SKILL.md` as needed:

- `design-generation` — web prototype generation.
- `hubspot-email` — HubSpot email work.
- `design-templates` — reusing Design work.
- `responsive-layout` — responsive layout, width previews.
- `design-tokens` — tokens, brand extraction, Figma.
- `design-review-feedback` — persisted review comments.
- `export-handoff` — exports and coding handoffs.
- `full-app-build` — fusion-backed app builds.
- `native-effects` — WebGPU effects and PNG.
- `journey-storyboards` — onboarding storyboards.

Shared guides: `actions`, `adding-a-feature`, `storing-data`, `security`, `secrets`, `sharing`, `frontend-design`, `shadcn-ui`, `real-time-sync`, `context-awareness`, `delegate-to-agent`, `agent-native-toolkit`, `customizing-agent-native`, `client-side-routing`, `performance`, `portability`.

## Framework Docs

Use `pnpm action docs-search --query "<topic>"` or `pnpm action docs-search --slug "<slug>"`.

## Actions

| Action | Purpose |
| --- | --- |
| `list-design-templates` / `list-designs` | Search designs/templates |
| `list-design-pages` / `create-design-page` / `rename-design-page` / `reorder-design-pages` / `delete-design-page` / `move-file-to-page` / `move-layers-to-page` | Pages |
| `read-composer-source` / `apply-starter-tokens` / `rename-design-token` / `delete-design-token` / `reorder-design-tokens` | Read Design/Slides/Figma; starter tokens (`shared/starter-tokens.dtcg.json`) refuse tokens files use |
| `place-figma-frames` / `delete-file` | Figma refs; delete a screen |
| `archive-design` / `restore-design-from-archive` | Archive/restore |
| `create-design-from-template` / `get-design-snapshot` / `get-design-template` | Copy; inspect |
| `open-visual-edit` / `get-visual-edit-collaboration` / `update-visual-edit-collaboration` / `update-visual-edit-preview` | Localhost screens; share; preview |
| `add-localhost-screens` / `update-screen-source` / `capture-screen-to-canvas` / `add-session-replay-screenshots-to-board` | Add screens; source; capture; replay captures |
| `stage-journey-canvas-frames` / `discard-journey-canvas-frame-import` / `create-journey-canvas` | Storyboards |
| `edit-design` / `apply-visual-edit` / `clear-edits` | Adapt; layer edits; discard |
| `move-design-element` / `get-view-settings` / `update-view-settings` | Move layer between screens; view toggles |
| `create-design` / `generate-design` / `present-design-variants` | Start; generate; 2–5 variants |
| `view-screen` / `navigate` | Read screen / move UI |
| `start-design-spotlight` / `stop-design-spotlight` / `get-design-spotlight` / `respond-design-spotlight` / `request-design-spotlight-takeover` / `respond-design-spotlight-takeover` | Spotlight me; viewers accept or deny; takeover |
| `record-design-view` / `list-design-viewers` | Who opened a design |
| `get-shader` / `edit-native-shader` / `get-native-shader-approvals` | Effects |
| `prepare-native-scene-export` / `get-native-render-contexts` / `request-native-local-export` / `get-native-local-export` | Native PNG |
| `generate-screens` / `generate-image` / `take-design-screenshot` / `export-png` | Screens; images |
| `export-html` / `export-hubspot-html` / `export-zip` / `export-design-as-figma-svg` | Exports |
| `export-coding-handoff` | Code export; outside needs approval |

## Core Rules

- UI feedback: target 100 ms, never exceed 400 ms; acknowledge before network work.
- Use actions for design data and writes; never write design rows directly with SQL.
- For external integrations, inspect the workspace/provider connection catalog first; reuse its scoped resolver.
- `[Reprompt selection]` is preview-only: only `propose-node-rewrite` may mutate. `[Selection question]` is read-only; answer without content-writing actions.
- Web files use standalone Alpine/Tailwind HTML; HubSpot email work, including alignment and token edits, follows `hubspot-email` instead. Preserve `data-agent-native-locked="true"` subtrees.
- Source modes are `inline`, `localhost`, and `fusion` (`full-app-build`). `/design/:id` is read-only; `/visual-edit/:id` allows DOM-only localhost edits. Source writes and snapshot publishing require editor access.
- `capability:visual-edit` scopes handoffs: external agents use `get-visual-edit-pending`, browser agents the page-local tool.

## Application State

- `navigation`: current view, design/file id, and related UI state.
- `visual-edit`: last project/connection; same-connection opens resume unless `newDesign`.
- `agent-selection`: screens and layers picked with Select; edit only the `Selected objects` targets.
- `navigate`: transient request to move the requesting tab; deleted once used.
- `design-selection`: active screen/element, `activeFrameType`/`frameType` (`hubspot-email` or null), overview, inspector, zoom, `layoutGrid`, `reviewThreadId` (open thread or null).
- Comment threads attach to a canvas node (`targetNodeId`, `nodeName`, `nodeType`, `screenId`, `nodeStatus`: `present`/`missing`/`unknown`); `list-design-comment-threads`, `view-screen`, `get-review-agent-context` return them. Pass `targetNodeId` to edit actions.
- `design-generation-session:<designId>`, `show-questions`, `guided-questions`: generation planning, variant choice (`design-generation`).
- `design-reprompt-pending:<designId>:<fileId>` and `design-reprompt-proposal:<designId>:<fileId>:<repromptId>` must match before `propose-node-rewrite`.

Pages are empty canvases holding screens: `create-file`, `view-screen`, `navigate` take `pageId`.

## Source Changes

Before building common workspace or agent UI, read `agent-native-toolkit`; read `customizing-agent-native` before adapting shared UI. Editor behavior lives in `app/pages/design-editor/commands/*.ts`; read `design-editor-architecture` before changing it.

Search with `rg --hidden --follow`.


## Actions for outside agents

`read-link-summary` gives another app's card a design link title.
