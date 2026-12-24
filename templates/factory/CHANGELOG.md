# Changelog

All notable user-facing changes to Chat are documented here. Open it any
time from the command menu (Cmd+K → "What's new").

## 2026-12-22

### Fixed

- When a workflow needs a provider, the error now points to Settings > Agent > Model.

## 2026-12-09

### Fixed

- The Google sign-in button now shows a loading spinner while sign-in is starting.

## 2026-11-18

### Added

- New hosted signups now set up a Builder account automatically, so AI features are ready on first load.
- Workflows can now add a row to an Agent-Native Content collection, or update the row with the same key, with the new "Content: add or update a row" step. It writes as the workflow's owner, so connect Content for yourself first: Settings, Integrations, Add custom integration, with Content's MCP server and "Personal" chosen.

## 2026-11-05

### Improved

- Failed saves now show a clear error message instead of failing silently.

## 2026-11-02

### Improved

- A step can now send a failed item down its own error output, so a workflow can post an alert instead of the item silently waiting in Needs you.

### Fixed

- The bug-triage workflow now starts Builder for the person who reported the bug, read from their Slack account, and stops with a clear error when that email cannot be read.
- The Builder-to-merge workflow now merges real pull requests: it takes its repository from the workflow's repository setting, treats skipped checks as fine and cancelled checks as a wait, reads pull requests with more than 100 checks, and says to refresh the GitHub token when GitHub rejects it.

## 2026-10-31

### Fixed

- The bug-triage workflow no longer lets the AI rewrite a report's thread, author or title when it groups reports, and a rerun of the same report always finds the same Builder task.
- The bug-triage workflow now sends Builder the actual report text, and names reports by their first line instead of the author.

## 2026-10-30

### Added

- Added an API request step that reads any endpoint of a connected provider.
- Added steps that add or remove a label on a GitHub issue or pull request in the factory's own repository, and put a reaction on a Slack message. The app's own reaction is never read as a person claiming a report or answering a question.

### Improved

- The merge step now asks an AI check whether a pull request's verification notes plausibly show the fix, and holds it for a person when unsure.

### Fixed

- A saved Builder sign-in or key that this deployment cannot read now shows as Needs attention, with the key named, instead of Not connected or Couldn't check.
- A workflow's Slack, GitHub and Sentry sources now start from the moment the workflow is switched on instead of working through what was already there.
- A workflow's Slack source now leaves out the app's own notices and replies in the channel it reads, so it never takes its own post as a new report, and the step says how many it left out.
- Pylon ticket sources no longer skip tickets when more arrive between runs than one run takes: they take the oldest first and continue from there next run, and a run fails instead of skipping tickets when Pylon sends only part of them.
- Settings no longer shows Sentry as connected when its organization slug is missing or cannot be decrypted; the status now says which key to add or save again.
- Support tickets in the Pylon routing example no longer fail the whole run on long email threads: each ticket's thread is cut to a fixed size and the example takes 8 tickets a run.
- Testing a step now falls back to items from an earlier run when the newest runs gave it none, and the tooltip says so.
- Testing a step that has no items to run on now says so instead of reporting a clean result.
- The bug-triage workflow now follows the branch Builder actually starts, instead of rejecting every start because Builder renames the branch.
- The bug-triage workflow's AI check is now told plainly what a clear bug and a product question are, so a UI or copy bug with an evident fix should no longer be held for a person.
- Workflow lookups for Stripe billing, Gong transcripts, Sentry, PostHog, GitHub search, Slack threads and open reports now hand on a bounded answer that says when it was cut, so a few busy records no longer fail a whole run with an output-too-large error.

## 2026-10-29

### Improved

- The merge step now holds a Builder pull request that changes code without a test, or whose description has no Verified section, and the message to the triage owner says which.

### Fixed

- Opening a step's details right after you click Run no longer closes them.
- When a workflow's AI step cannot sign in to Builder, the run now asks you to connect Builder instead of naming the provider of the step that used its answer.

## 2026-10-28

### Added

- Unsaved workflow edits are kept as a private draft and come back when you reopen the workflow, even when the workflow has problems.

### Improved

- A run now marks only the steps that did work, so steps nothing reached no longer show a green check.
- Connect opens in a new tab, so the workflow you are editing stays open.
- Typing a Slack channel ID in a channel field finds that channel even in a large workspace.
- Factory skips fork pull requests assigned to verified BuilderIO members

### Fixed

- A step's Output now shows its data as soon as a Test step or Dry run finishes.
- Items no longer say there was no activity for an item that has a history.
- Side panels opened from step details now appear on top, the path menu scrolls with the mouse wheel, and Ask the agent no longer opens behind the details window.
- External pull requests stay in Factory's manual review queue, and their manual decisions remain visible while approval status is reconciled.
- Factory keeps manual approval and reconciliation states when GitHub results are ambiguous or pull requests close.
- Factory keeps completed pull requests closed when it recovers an approval.
- Factory pauses automatic pull request approvals until reconciliation is complete
- Factory preserves manual review holds when GitHub approval verification is interrupted
- Factory rechecks pull-request feedback before reusing an approval and avoids approving terminal items.
- Factory skips fork pull requests assigned to BuilderIO members.
- Prevent duplicate Factory approvals while ambiguous provider results are reconciled
- Previously approved fork pull requests now move to manual handling when assigned to a Builder team member.

### Changed

- Dry run is now a single button on the canvas instead of one there and one in the top bar.

## 2026-10-23

### Fixed

- Prompt automation jobs created, edited, restored, or started by external agents require approval.

  Single-line automation settings now reject line breaks.

## 2026-10-10

### Improved

- Factory automations can route grouped findings to a dedicated Slack channel.

## 2026-09-15

### Fixed

- Factory automation prompts version on save, show skill alignment separately, and stop duplicating injected blocks.

## 2026-09-14

### Improved

- Factory PR babysit uses a fair queue so re-queued pull requests are not starved, re-prioritizes open PRs when new review work arrives without a commit, and posts a v2 ping comment with per-thread disposition guidance.
- PR babysit now terminalizes merged and closed pull requests instead of re-listing them with "Seen before".

### Fixed

- Factory automations keep display names, Slack channels, and custom prompts through metadata repair, tab switches, and accidental clears.

## 2026-09-11

### Improved

- The Audit tab shows pull request numbers beside GitHub item titles, collapses long summaries with view more, and uses a clear Open thread button.
- GitHub inbox rows now show source, pull request number, and author on one line; Slack list rows resolve stored member names instead of raw ids, and Slack detail drops the duplicate heading once the thread loads.
- The Inbox list now shows separate Routing and Automation columns so babysit and Slack workflow progress is visible beside escalation status.
- PR babysitting now follows unresolved bot review feedback, defers while Builder is active, and shows recommendation, decision, and because on the Audit tab.

## 2026-09-10

### Added

- Inbox items can now be marked resolved or sent back to automation by hand, from the row menu or the item detail view, independent of the automation pipeline.

### Improved

- Slack feedback marks clear bugs with 👀 again and requires that reaction before dispatching Builder.

### Fixed

- Factory automations keep display names, Slack channels, and author filters after poll runs and metadata repair.
- Factory PR babysitting now nudges Builder on Clips, Design, and Content pull requests instead of parking them as owner-managed.

## 2026-09-09

### Added

- A pull request that another request cannot unblock is now parked as stuck for a human to look at, rather than asked again on the next round.

### Improved

- Slack feedback jobs skip threads whose parent already has 👀 or 🤖, instead of tagging Builder again.

### Fixed

- Factory asks Builder to fix pull-request feedback once per round of work, instead of repeating the request each time GitHub recalculates whether the branch merges cleanly.
- Slack feedback keeps a claimed 👀/🤖 marker after polling, so those threads stay out of the review queue.
- Slack feedback no longer moves an already-started thread to needs-manual just because the parent already has 👀 or 🤖.

## 2026-09-08

### Fixed

- A second GitHub or Sentry automation no longer flips to Slack, and author filters, destinations, and Run now keep the job you actually saved.
- The automation editor now shows the saved values after you save, refuses to Run now while edits are unsaved, and says so when the automation you opened no longer exists.
- Factory automations keep Slack channels and display names after enable, disable, or schedule updates.
- Tagging @builderio-bot now works for factories whose GitHub repository comes from their automation instead of the factory's own field, and a dispatch that would post to a different repository than the factory is configured for is refused instead of posting there.
- GitHub polling now looks past a page of filtered-out authors or already-queued items to find the pull requests and issues you asked for, and a run that stopped early is recorded as incomplete with the reason named — more pages remained, the author filter skipped something, or the inbox limit was reached — instead of blaming the author filter for all three.
- PR governance now accepts the repository configured on the automation, so pull requests polled into the inbox are no longer rejected as out of scope when the factory's own repository field is empty.

## 2026-09-04

### Improved

- Inbox rows now show the GitHub pull request or issue title instead of the first line of its description, and the detail view gives every item a title, a single metadata line, and separated Reason, Evidence, and Log sections so Slack and GitHub items read the same way.

### Fixed

- Audit run rows now show the GitHub pull request or issue title in the collapsible header instead of the first line of its description, and Slack rows keep using the message text because those items have no title of their own.
- An automation's GitHub author filter now applies when items are polled instead of only when the inbox is read, so pull requests from other authors no longer fill the inbox and consume the item limit ahead of the authors you asked for.
- PR babysitting now accepts the repository configured on the automation, so pull requests that were polled into the inbox no longer sit unreviewed when the factory's own repository field is empty.
- The Automations tab still lists Factory jobs after their domain tag is missing.
- The built-in Factory map can be saved the first time without a stale-version error.
- Agent view-screen follows the Factory tab you are looking at when more than one is open.

## 2026-09-03

### Fixed

- An AI map save no longer renames the built-in Factory before it has been saved.
- Disabled Factory automations can clear a saved Slack channel, repository, or Sentry destination again.
- Slack channel IDs on a Factory automation no longer disappear after Run now.

## 2026-09-02

### Improved

- PR babysitting no longer fills an inbox item with the same “needs attention” line every few minutes. After it asks once, it steps out of the review queue until new human review feedback or a real merge conflict shows up.

### Fixed

- The Automations tab now has one create control, and it stays on screen when chat is open.
- Creating a factory or automation from chat now opens Inbox or Automations instead of rewriting the map.
- Factory automations stay listed, savable, runnable, and on schedule after a scheduler run updates their status.
- PR babysitting now asks Builder when a reviewer leaves body-only feedback, not only inline comments.
- PR babysitting no longer reopens a parked pull request when the author replies on an existing review thread.
- PR babysitting now reopens a parked pull request for a new reviewer body, and for a later merge conflict after an earlier one was cleared.

## 2026-09-01

### Fixed

- Deleting a factory now removes its automations, their run history, and polling cursors so leftover jobs cannot keep running.
- PR babysitting posts one ask to Builder and does not poke again when GitHub finishes mergeability or the bot pushes a commit.

## 2026-08-31

### Improved

- Audit runs now show what was added to the inbox, what the job worked on, and which actions it took.

### Fixed

- The connect banner now opens the workspace Dispatch host, and a vault outage no longer looks like a missing Slack connection.
- Creating or editing a Slack, GitHub, or Sentry job now shows a Dispatch connect banner above Run when that source is missing, and Create stays off until the channel, repo, or Sentry slugs are filled.
- Creating a Slack, GitHub, or Sentry job now works when the token is already in the vault, not only when Dispatch Integrations is connected.
- You can disable a Slack, GitHub, or Sentry job even when that connector is missing or the vault is down.
- Inbox and Audit stay usable when a connector lookup fails, and disabled job drafts can still set a destination.

## 2026-08-29

### Added

- New factories start with an empty Automations tab. Create one Slack, GitHub, or Sentry job at a time, with author ids and hard inbox and work limits.

### Improved

- Audit recent runs support automation and day filters, pagination, and smooth scroll when a run is selected.

### Changed

- `dispatch-factory-item` no longer always adds 👀. Pass optional `reaction` (for example `robot_face`) to mark the item source when Slack or GitHub can; omit it to add none.
- Factory now names its dispatch and PR review actions after what they do, so the agent can tell a write apart from a proposal.

## 2026-08-28

### Improved

- PR babysit runs now list each reviewed pull request and skip reason on the audit page.

### Fixed

- PR babysitting now reviews the next GitHub pull requests like Slack reviews the next messages, and only acts on authors named in that factory's prompt.
- PR babysitting now leaves out-of-scope pull requests out of the review window until the author changes, and audit runs count only new or changed PRs.
- PR babysitting now reads review comments and CI through the workspace GitHub connection, so watching Builder-bot pull requests no longer needs Builder AI services credentials.

### Changed

- Factory automations now use only the workspace Slack and GitHub connections, so this template does not need Builder AI services credentials and is not locked to that vendor API.

### Removed

- Inbox no longer has Approve and start. Clear bugs are started by tagging Builder in Slack or @builderio-bot on a GitHub issue.

## 2026-08-27

### Added

- Inbox can filter by date, status, risk, and source. Filters stay in the URL and clear when you leave Inbox.

### Improved

- Audit recent runs stack name, status, time, and outcome when the list is narrow, including when chat is open.
- Opening a factory now lands on Inbox, with signal, decision, and run counts above the list.
- GitHub source settings accept a repository page URL. Trailing slashes and extra path are stripped automatically.

### Fixed

- Long automation names in Audit recent runs wrap instead of overflowing the list.
- The Builder-bot PR babysitter can refresh open pull requests when it runs, instead of stopping before it looks at the queue.

### Changed

- Enabling Slack, GitHub, or Sentry polling no longer turns on the related automations. Enable those jobs from Automations when you want them to run.

## 2026-08-26

### Improved

- Inbox opens the full list first, then a full-screen thread with named people, standard emoji, and a back arrow.
- Inbox is a two-pane workbench with the Slack thread and item actions beside the reason, and Audit now labels runs clearly and shows the full message when a row is open.

## 2026-08-24

### Added

- You can permanently delete a user-created Factory from Settings after typing its name.

### Improved

- Workspace teammates can edit and run Factory jobs, not only the person who created them.

### Fixed

- Slack checking now works for factories created by someone other than the deploy owner.
- Slack polling now recognizes the Agent-Native bot when Slack reports its handle as @agentnative.

## 2026-08-21

### Improved

- Activity run history labels each run with the automation's display name instead of its full resource path.
- Create Factory and Settings now share the same labeled source cards, Enable polling toggles, and uncrowded scheduler health rows.
- Factory settings now show a sticky Save and Discard bar at the top as soon as a field changes, instead of a save button buried below the page.

### Fixed

- Automations remain visible while running, with live status updates in Automations and Activity.
- Factory Slack, GitHub, and Sentry automations now run for nested factories instead of failing before they can poll.

## 2026-08-11

### Fixed

- Chrome no longer offers to install Factory as a desktop app.

## 2026-08-10

### Improved

- Full-page chat now uses the available width up to 1000px for more comfortable prompts and responses.

## 2026-08-08

### Improved

- Scheduler health now stays in Settings until diagnostics are needed.

## 2026-08-07

### Added

- Factory can keep Builder bot pull requests moving by requesting fixes for review feedback, CI failures, and merge conflicts.

## 2026-08-05

### Improved

- Factory now keeps production automations running, shows scheduler health and run errors, and can email failure diagnostics.

## 2026-08-04

### Added

- Added organization-owned Factory automations for Slack bug triage, Builder handoffs, Sentry/GitHub intake, and governed PR approval.

### Improved

- Improved Factory automation editing with reliable tab navigation, a model picker that explains Auto, and map selection that no longer creates false unsaved changes.

## 2026-07-31

### Added

- Added Factory, an inspectable foundation for agent factories with Slack and pull-request evidence, shadow decisions, feedback, and guarded agent handoffs.

### Improved

- Clicking the Agent-Native logo now toggles the app sidebar.

## 2026-07-29

### Improved

- Sidebar footers now keep Feedback, Search, and Collapse together without a separate language shortcut.

## 2026-07-25

### Improved

- Settings navigation now keeps Manage agent as a dedicated linked destination at the bottom.

## 2026-07-24

### Improved

- Secondary controls and dashboard surfaces now use quieter borderless styling.
- Sidebar utility controls now follow a consistent footer order.

## 2026-07-23

### Improved

- Full-page chat is better centered, with quieter chat history and a left-aligned New chat action.

## 2026-07-22

### Improved

- The sidebar footer now keeps Feedback and the collapse control on one compact row.
- Manage agent navigation now uses the connected-nodes icon.
- Recent chats now expand from a compact five-item list with New chat anchored at the bottom.

### Fixed

- Full-page chat keeps the active conversation when moving to and from the sidebar.

## 2026-07-17

### Fixed

- The agent chat sidebar stays closed until you open it or start a chat handoff.

## 2026-07-15

### Removed

- The main navigation is now focused on Chat, Agent, and essential workspace settings.

## 2026-07-14

### Fixed

- Chat opens reliably on hosted deployments instead of failing during startup
- Fixed chat template startup with older core versions

## 2026-07-13

### Added

- A full Agent page now brings context, files, connections, jobs, and external access together

## 2026-07-10

### Improved

- Chat now makes AI connection setup clear without shifting the composer.

## 2026-07-08

### Improved

- Settings are cleaner and searchable, with a consistent navigation that jumps straight to any setting.

## 2026-06-29

### Improved

- Chat layouts adapt when the agent sidebar is open.

## 2026-06-28

### Improved

- Left sidebar collapse motion and footer controls now feel smoother and use less divider chrome.

## 2026-06-27

### Fixed

- Traditional Chinese copy now uses Taiwan terminology and clearer technical wording.

## 2026-06-24

### Added

- A new Settings page gives quick access to language, workspace, and agent preferences.
- Added a language picker and localized app chrome for supported languages.

For the full list of updates, see the [changelog folder](./changelog/).
