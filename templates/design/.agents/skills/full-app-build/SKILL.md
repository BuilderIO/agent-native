---
name: full-app-build
description: >-
  Build and iterate on a full real app from Design, backed by a running
  Builder Fusion cloud container instead of an inline HTML prototype. Use
  when the user wants a real/full app end-to-end through publishing, and
  only when FULL_APP_BUILDING_ENABLED is true.
metadata:
  visibility: exported
---

# Full App Building

Full app building turns a Design project into a real, running app instead of
an inline Alpine/HTML prototype. The source of truth is a live dev server
inside a Builder Fusion cloud container — one Builder project branch per
design. Screens are URL-backed iframes of that container's dev server, the
same model as `/visual-edit` localhost screens (`sourceType: "fusion"`), but
the container runs remotely instead of on the user's machine.

## Design Source Modes

A design's source mode is one of:

- `inline` — the current SQL-backed default (HTML prototype files).
- `localhost` — a running local app bridged as URL-backed screens (see
  `visual-edit`).
- `fusion` — flag-gated Builder Fusion cloud container (this skill).

Preserve a design's `fusionApp` / localhost connection data verbatim; never
invent it.

## Flag Gate

This feature is gated by the `full-app-building` lab (a host such as Builder
can turn it on for its users). Trust that the fusion actions are unavailable
or erroring when it is off, and tell the user full app building isn't
enabled yet instead of attempting the actions. `sync-builder-app` is the
exception: with the lab off it only wakes the container and returns status
`unknown`, which is not a build result.

When a design already has a `fusionApp`, every app code change goes to its
branch through `send-builder-message` (or `apply-builder-edits` for queued
visual edits). Builder's work streams into the chat as a
delegated agent; wait for it to finish before reporting the change.

Even when the flag is on, the fusion actions require Builder credentials and
a configured branch project ID. When those aren't set up, actions return a
`not-configured` CTA instead of throwing — see **Not Configured** below.

## When To Use

Reach for full app building only when the user wants a real, working app —
not a prototype — and wants to go end-to-end through publishing: real
routing, real backend behavior, a deployable URL. For UI exploration, visual
review, and iteration on look/feel, stay in the normal inline design flow
(`design-generation`) or `/visual-edit` for connecting an existing local app.
Do not switch a normal design into fusion mode unless the user explicitly
asks for a full/real app.

## Lifecycle

1. **Create the design shell** the normal way (`create-design`), or continue
   from an existing design.
2. **`create-builder-app`** `{designId, prompt, branchName?}` creates the app
   branch via the Builder cloud agent. Returns
   `{status: "building", projectId, branchName, editorUrl}` once started, or
   the not-configured CTA. One branch per design — calling it again on an
   already-linked design returns the existing linkage instead of creating a
   second branch.
3. **Don't poll.** The open canvas checks the container every few seconds
   and adds the screens once the dev server serves. Tell the user the app is
   building and end the turn. When the app is up, the canvas posts a chat
   message asking for the build; answer it with `send-builder-message`
   `{designId, firstPrompt: true}`, which sends the saved prompt and streams
   Builder's work into the chat. Call
   `sync-builder-app` `{designId, paths?}` at most once per turn (e.g. when
   the user asks about it); once `ready`, it updates the app's preview URL (never returned or shared) and upserts
   URL-backed screens (default path `"/"` when `paths` is omitted).
4. **Screens appear as URL-backed artboards** in the overview canvas, same
   as localhost screens: iframe of the preview URL + route, not copied HTML.
5. **Iterate** using the editing rules below, then push and publish when
   ready.

## Editing Rules — the critical distinction

Fusion screens are NOT inline HTML files. Only a captured frame (below) takes
`edit-design`, and it edits that frame, not the app. Never use
`generate-design` or `apply-visual-edit` on a fusion screen. Writing to the
wrong layer silently does nothing to the running app.

Which side an edit goes to:

- A change the user asks for on a captured frame stays on that frame: `edit-design`
  with the frame's `fileId`.
- A request about the app itself (behavior, code, data) goes to code via
  `send-builder-message` or `queue-builder-edit`.
- Syncs happen only when the user asks. Frame to code is `build-frame-changes`;
  code to frame is a refresh of the frame.
- When you sync, report what you decided and why. When in doubt, keep the
  user's frame edits.

Instead:

- **`queue-builder-edit`** `{designId, instruction, screenFileId?, target?}` —
  queue one edit intent. Use `target` (`selector`, `path`, `url`, `nodeName`)
  to point at the specific element/screen the user means, the same way you'd
  describe a selection for `apply-visual-edit`. Queuing does not touch the
  running app yet — it only records intent in `design_fusion_edits`.
- **`list-builder-edits`** `{designId, status?}` — inspect the queue before
  dispatching, e.g. to confirm what's pending or to show the user a summary.
- **`apply-builder-edits`** `{designId, editIds?}` — batches all pending edits
  (or the given `editIds`) into one prompt and dispatches it to the app's
  in-container coding agent. This is fire-and-forget: it marks the edits
  "sent" and returns immediately, it does not wait for the app agent to
  finish.
- **`send-builder-message`** `{designId, prompt}` (or `{designId,
firstPrompt: true}` for the saved build prompt) — for larger freeform
  requests that don't fit the "queue small edits, batch them" model (new
  features, structural changes, "wire up the backend for X"), relay a
  message straight to the app's coding agent instead of queuing edits.

After dispatching (`apply-builder-edits` or `send-builder-message`), tell the
user the change was sent to the app's agent and is being applied
asynchronously — it is not applied synchronously like an inline `edit-design`
call. Screens reflect the change once the in-container agent finishes and the
dev server updates; call `sync-builder-app` again or have the user reload the
screen to see it land.

### Container tools

When your context has the CONTAINER TOOLS instructions (a per-user flag turned
them on),
make code changes yourself in the app's branch container instead of sending
prompts to Builder: `container-read`, `container-edit`, `container-write`,
`container-bash` (search with grep, rg or find through it),
`container-screenshot` and `container-logs`. The turn's first call returns the
project's own instructions; follow them. End every turn that touched the
container with `container-commit` and a one-line summary; if it reports
`failed`, fix the reason and commit again. A pending visual-edit handoff is
applied the same way; pass its revision as `visualEditRevision` to
`container-commit`. `send-builder-message` then only takes `firstPrompt: true`,
except on designs that use the Studio key, where container tools refuse and
the Builder hand-off stays. Without those instructions, or if a container tool
says they are off, use `send-builder-message` as usual.

## Adding More Routes As Screens

Once the preview URL is set (after `sync-builder-app` reports `ready`), use
**`add-builder-screens`** `{designId, paths, width?, height?}` to place
additional routes as screens on the overview canvas — the fusion equivalent
of `add-localhost-screens`.

## Push And Publish Flow

1. **`push-builder-app`** `{designId}` — pushes the branch's code to its git
   remote. Do this before or as part of publishing so the code is durably
   saved, not just running in the container.
2. **`deploy-builder-app`** `{designId, slug?}` — reserves
   `<slug>.builder.cloud` (derived from the design title when `slug` is
   omitted) and triggers a deploy.
3. **`get-builder-deploy-status`** `{designId}` — poll until the deploy status
   is `live`, `failed`, or `canceled`. Report the live `deployedUrl` once it
   resolves; report the failure reason if it doesn't.

## AN Studio Designs

When AN Studio is on for the design's owner, `create-builder-app`
`{designId, prompt}` creates the app's own project and its first draft instead
of a branch, and returns no `editorUrl`. There is no push or deploy step: the
flow below replaces Push And Publish. `get-design-snapshot` returns
`nextRequiredAction` for these designs; follow it.

### Screen States

A captured screen records its route and, optionally, a state. When the user
wants a state the app doesn't reach on its own (an empty list, an error, a
loading or signed-out view), ask the app's agent with `send-builder-message`
to add a development fixture that the app reads from the `an-state` query
parameter, such as `/orders?an-state=empty`, and that changes nothing when the
parameter is absent. Then add that URL with `add-builder-screens`; a capture
taken there keeps the state name.

`read-app-frame-status` `{designId}` lists the captured frames that show
`Code changed`: an agent run since the capture changed a file behind the
frame, a shared style or config file, or used tools whose files can't be
listed. Refreshing such a copy captures a new copy from the running app and
keeps the old copy, with its unbuilt edits, next to it, except right after
the copy's own Build (see the leans below).

### Live Frame And Copies

Each route has one live frame: the running app. It can't be edited. When the
user asks to change what a live frame shows, call `navigate` with
`view: "editor"`, the design id and `copyLiveFrame: true`, wait for the new copy
in `get-design-snapshot`, then edit the copy with `edit-design`. The copy is of
the page the preview shows; if that isn't the page the user meant, ask them to
open it in Interact and copy again. Don't edit the
app code for a visual change unless the user asks to build it. Copies never
update on their own. Outside AN Studio, a copy can't be refreshed or built back
into the app, so tell the user that before they make edits on one.

### Building Edits Made On Captured Frames

Frame edits stay on the frame until the user asks to build them. The user
asks from the selection composer: the message carries the copies' `frameIds`.
When a copy shows `Code changed`, the composer holds the send until the user
picks: building on the latest app sends it as usual; refreshing the copy first
drops it from the message. Build is per frame: `build-frame-changes` `{designId, frameIds}` sends that frame's unbuilt
edits to the app's agent in one run and returns the files the run changed
(`null` means unknown, not none). One Build runs at a time per design.
`read-build-batch` `{designId}` shows each change as unconfirmed, sent
(waiting for a refresh), landed or missed. While a Build runs, its changes
are unconfirmed: they stay on the frame marked building but can't be built
again until the run ends. A change counts as landed only when the refreshed
capture shows its inline value or text. Missed changes, and changes from a run
that timed out or couldn't be confirmed, stay on the frame as unbuilt edits.
A timed-out run may still be applying them, so check the running app before
building them again; build again only what it doesn't show.

By default, a sync follows these leans:

- Code to frame: the refresh that follows a copy's own Build replaces that
  copy in place with the code's version and puts its unbuilt edits back on
  top, even though the copy shows `Code changed`. Any other refresh of a copy
  that shows `Code changed` makes a new copy and keeps the old one next to it.
- Frame to code: the frame wins for what the user edited; code wins
  elsewhere.

A skill may override these leans. Always report each decision to the user.

### Drafts

The running app is the draft. `merge-draft` `{designId}` merges it into the
app's main version and keeps it running. `discard-draft` `{designId}` throws
the draft away and starts a fresh one from main; the canvas picks the new one up. `reject-agent-turn` `{designId, turnSummary?}` asks the app agent
to revert its last turn. Design has no publish or deploy step in this version.

## Not Configured

When Builder credentials or the branch project ID aren't set up, the fusion
actions return a `not-configured` status with a `cta` object instead of
throwing — mirror the guidance `migrate-inline-design-to-app` already gives:
call `connect-builder` to render the inline connect card, tell the user to
connect from it, then retry the same fusion action. This holds even when
another check says Builder is connected: a pending Studio link needs the user
to connect once more. Don't silently fall back to an inline design in
this case — tell the user full app building needs Builder connected first.

## Timing Expectations

Set expectations up front so polling doesn't read as broken:

- Creating the app branch and booting the container can take a few minutes —
  this is a real cloud container starting a real dev server, not an inline
  HTML render. Give the user a short status update and end the turn; the
  canvas shows the app when it is up.
- Edits are asynchronous. `apply-builder-edits` and `send-builder-message`
  return as soon as the prompt is dispatched, not when the app agent finishes
  making the change. Don't promise the screen updated instantly — remind the
  user the app's agent is working on it and the screen will reflect the
  change once it's done and the dev server picks it up.
- Deploys also take real time; poll `get-builder-deploy-status` rather than
  assuming `deploy-builder-app` finished the deploy synchronously.
