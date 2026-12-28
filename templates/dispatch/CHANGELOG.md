# Changelog

All notable user-facing changes to Agent-Native Dispatch are documented here. Open it any
time from the command menu (Cmd+K → "What's new").

## 2026-12-21

### Fixed

- Members no longer see admin-only Approvals, Audit and Operations controls, and Metrics explains when workspace usage is admin-only.
- Workspace members who are not the owner can create apps with + New app, and a Builder refusal now shows Builder's reason instead of saying the failure is temporary.

## 2026-12-15

### Fixed

- Opening an app from the home Apps grid now shows the app instead of a blank new chat.

## 2026-12-10

### Fixed

- Chat and Docs show distinct app icons in Dispatch's collapsed switcher

## 2026-12-03

### Added

- Added a public download page for the Agent-Native desktop app, linked from the account menu.
- Type @ in the chat composer to tag an app; tagged apps show as chips on your message and set the chat's icon.

## 2026-11-30

### Added

- Notifications, including usage alerts, now appear under Notifications in the sidebar, next to Admin and Settings.

## 2026-11-29

### Added

- Allow Mail, Calendar, and Brain to list Google IDs from a connected Dispatch account when Cross-app Google access is enabled.

## 2026-11-18

### Added

- New hosted signups now set up a Builder account automatically, so AI features are ready on first load.

## 2026-11-13

### Fixed

- Fix a startup error when opening Dispatch.

## 2026-11-09

### Improved

- More save failures now say why, such as being offline or lacking permission.

## 2026-11-05

### Improved

- Failed saves now show a clear error message instead of failing silently.

## 2026-11-02

### Fixed

- Dispatch now opens on the chat home with a smaller heading and more room above it, and the Connect AI card sits inside the composer edges.

## 2026-10-30

### Added

- App lists now group apps into Pinned apps, Workspace apps, and Agent-Native.com hosted apps, every app has a visible pin button, the sidebar shows your pinned apps, and admins can hide Agent-Native.com hosted apps in Settings › Organization › Apps.

### Fixed

- Builder team members can find their workspace from standalone Dispatch.

## 2026-10-29

### Improved

- Sharing is one panel: invite people and your organization's agents from one field, see everyone with access in one list, and find Copy link and Send to at the bottom.

## 2026-10-23

### Fixed

- Workspace app sharing is managed only by app owners and organization admins.

## 2026-10-22

### Improved

- Approval links from a connected agent, such as Claude Code, now open the review inside the app, in its own theme.

## 2026-10-21

### Added

- You can pin a shared chat just for yourself, or hide it from your list and undo that from the toast.
- Owned and shared chats appear in separate history sections, with each shared chat's owner shown as an avatar and a Copy link action on every chat.

### Improved

- Customer AI credit questions route to account health instead of workspace spend metrics.

### Fixed

- Workspace apps load reliably with organization sign-in, and failures identify the request and status

## 2026-10-19

### Changed

- Apps no longer keep server functions and databases warm by default; set `AGENT_NATIVE_ENABLE_KEEP_WARM=1` to opt in.

### Security

- Vault secrets, grants, link tokens, app access, and workspace connections now ask you to approve each change the agent or another app makes.

## 2026-10-14

### Fixed

- Gong questions go to Analytics instead of the chat scanning every call and stalling.

## 2026-10-13

### Fixed

- Preserve integration permissions when reconnecting or editing a connection.

## 2026-10-08

### Removed

- Removed the deprecated standalone integrations page; legacy links now open the Settings integrations tab.

## 2026-10-06

### Fixed

- Signing in to another app through Dispatch no longer leaves the used activation code in that app's address bar.
- Historical usage without billing metadata is shown as unclassified.
- Sign-in pages show the ocean wave without a fallback flash and keep it clear of the marketing copy.

## 2026-10-05

### Fixed

- Cross-app calls continue working when apps use different local organization IDs.
- Restored default apps in Dispatch and kept their links on the current environment.
- Sign-in and signup pages now share the animated Agent-Native wave.

## 2026-10-01

### Improved

- Dispatch workspace pages show content-shaped skeletons while loading

### Fixed

- Dispatch pages load without repeated dependency re-optimization during development

## 2026-09-30

### Improved

- The chat header now spans the full pane, with messages closer beneath it.

### Fixed

- Chat stays ready for your next draft while a message is being sent.
- Prompts sent from the home page stay in the active conversation.

## 2026-09-29

### Improved

- Clean up Dispatch chat chrome and keep homepage prompts in chat

### Fixed

- The chat history menu stays open when opened from the header.
- New workspaces can open Dispatch pages without a server rendering error.
- Apps and app launchers only show apps installed in this workspace

## 2026-09-28

### Improved

- Dispatch admin pages now use a consistent settings layout.

### Fixed

- Desktop sign-in now carries over to Mail and other eligible apps.

## 2026-09-27

### Improved

- Workspace connection changes now show clear confirmations in chat.

## 2026-09-25

### Improved

- Dispatch settings now live on Dispatch › General (Chat-first workspace, Resources, and Connect apps), and Members keeps the Dispatch access column.

## 2026-09-23

### Fixed

- App launchers show only apps connected to the current workspace.
- Usage alerts explain that their thresholds notify you without limiting usage or spend.

## 2026-09-04

### Improved

- Dispatch metrics now handle unavailable active-user values, rank apps by tracked usage, show nine cards before expanding, and remove the Recent prompts panel.

## 2026-08-31

### Improved

- Dispatch sign-in now shows its product preview and learn-more link

## 2026-08-26

### Fixed

- Signing out now goes straight to the sign-in page instead of briefly returning to the app with a loading error.

## 2026-08-20

### Fixed

- Dispatch chat now loads its OpenRouter provider reliably in production.

## 2026-08-12

### Improved

- Search and pin workspace apps from the app catalog
- Workspace integration access now shows exactly which apps can reuse each connection.

### Fixed

- Dispatch now appears in authorized workspace app directories for fleet-wide administration

## 2026-08-11

### Added

- Dispatch shows usage trends, recent prompts, and an agent review path

### Improved

- Dispatch no longer shows the generic Chat starter among default app launchers
- Dispatch settings now link directly to Admin
- New apps accept human-friendly names and convert them to URL-safe IDs automatically.
- Integrations and scheduled work open as first-class Electron pages without a duplicate Dispatch navigation shell.
- Sidebar text is slightly easier to read in light and dark mode.

### Fixed

- Chrome no longer offers to install Dispatch as a desktop app.
- Clicking the Dispatch logo returns to the Overview page
- Dispatch omits its own app entry from the app switcher.

## 2026-08-10

### Added

- Desktop workspace sign-in can now be rolled out gradually while ordinary app sign-in remains unchanged by default.

### Improved

- Full-page chat now uses the available width up to 1000px for more comfortable prompts and responses.

## 2026-08-08

### Added

- Chat-first navigation keeps conversations central while opening workspace apps and watched sessions beside them.

## 2026-08-07

### Changed

- Language selection now lives in Settings instead of the Dispatch header.

## 2026-08-06

### Improved

- Dispatch keeps everyday navigation focused while management tools live in a dedicated Admin area
- Ready workspace apps stay one click away in a compact Dispatch navigation rail

### Security

- Shared Vault values and management are now restricted to workspace owners and admins

## 2026-08-05

### Fixed

- Transactional email catalogs and delivery activity are available in Dispatch again.

## 2026-08-04

### Improved

- Dispatch keeps connected chats out of local history by default and lets you show all sources on demand.

## 2026-08-03

### Improved

- Automation details now show scheduler checks, past runs, and actionable failure diagnostics

## 2026-07-30

### Improved

- Delegated Dispatch work can now continue reliably in the background.
- Thread Debug now lists recent failed agent runs across connected workspace apps for one-click inspection.

## 2026-07-29

### Added

- Browser chat can securely connect the Agent-Native Chrome extension to Dispatch with page context.

### Fixed

- Workspace members without admin access now see a clear permission message when opening usage metrics.

## 2026-07-28

### Improved

- Pending apps are hidden by default and app ownership details are available from the overflow menu

## 2026-07-27

### Improved

- Creating an app from a curated template now uses clearer, more direct language.
- Thread Debug can open a run directly from the copied request ID in an Agent-Native chat.

## 2026-07-26

### Fixed

- Slack replies now recover after a connected app finishes an update, without repeating the update or losing the delivered reply from future thread context.

## 2026-07-25

### Improved

- App branding now uses the product name without the Agent-Native prefix.
- Settings navigation now keeps Manage agent as a dedicated linked destination at the bottom.

## 2026-07-24

### Improved

- Secondary controls and dashboard surfaces now use quieter borderless styling.
- Sidebar utility controls now follow a consistent footer order.

### Fixed

- Signing in now reliably puts you in your company's workspace instead of stranding you in a personal one, and the workspace switcher stays reachable when the sidebar is collapsed.

## 2026-07-23

### Improved

- Agent settings are clearly labeled Manage agent in the sidebar.
- Dispatch keeps messaging setup and destination details behind focused expandable panels.

## 2026-07-22

### Improved

- Manage agent navigation now uses the connected-nodes icon.

## 2026-07-21

### Fixed

- Slack agent requests recover automatically when the first background handoff is interrupted.

## 2026-07-17

### Added

- Dispatch now offers curated workspace templates that can be used to create private apps.

### Improved

- Dispatch now links to other available apps from the Apps page.

### Fixed

- The agent chat sidebar stays closed until you open it or start a chat handoff.

## 2026-07-14

### Fixed

- Dispatch now distinguishes connected agents from locally mounted apps when routing cross-app work.

## 2026-07-13

### Added

- New Agent page: see and manage your agent's context, files, connections, jobs, and external access in one place

## 2026-07-11

### Improved

- Dispatch MCP connections now start with safer app access and stay signed in more reliably in ChatGPT.
- Overview and Chat now share a cleaner flow with cross-app prompting, smoother transitions, and a stable bottom chat field.

### Fixed

- Data loading failures now show a clear error with a retry option instead of appearing as empty lists.

## 2026-07-10

### Added

- Connect Slack workspaces with OAuth, Agent view, and direct messages, then manage channel identity, memory, routines, policies, and AI budgets.
- Microsoft Teams bots and Discord slash commands can now connect with verified webhooks, while Telegram topics and WhatsApp replies preserve conversation context.

### Improved

- Dispatch now has a cleaner chat history and quieter sidebar identity.
- Dispatch now groups its workspace controls more clearly and adds an Operations console for agent monitoring, experiments, feedback, and Code-mode database inspection.
- Slack and Telegram now route uptime-monitor requests to Analytics and return the created monitor link

## 2026-07-08

### Added

- Added an Automations page to review, pause, and create scheduled or event-triggered jobs.

### Improved

- Destinations now shows outbound delivery-queue health, and Overview links quietly to Automations and other workspace tools.
- Settings are cleaner and searchable, with a consistent navigation that jumps straight to any setting.

## 2026-07-07

### Improved

- Overview is now just Ask Dispatch and a list of apps you can open.

## 2026-06-29

### Fixed

- Integration layouts now adapt cleanly when the agent sidebar narrows the app.

## 2026-06-27

### Fixed

- Traditional Chinese copy now uses Taiwan terminology and clearer technical wording.

## 2026-06-24

### Added

- A new Settings page gives quick access to language, workspace, and agent preferences.
- Added a language picker and localized app chrome for supported languages.

For the full list of updates, see the [changelog folder](./changelog/).
