# Changelog

All notable user-facing changes to Agent-Native Mail are documented here. Open it any
time from the command menu (Cmd+K → "What's new") or from Settings.

## 2027-01-01

### Fixed

- Replying to or forwarding messages whose subjects already start with `Re:` or `Fwd:` in different casing or with leading whitespace no longer adds a duplicate prefix.

## 2026-12-27

### Improved

- Speed up first inbox load by parallelizing inbox reads, skipping inactive-tab previews, and preserving the inbox query cache across reloads.

### Fixed

- Search suggestions now close on their own once your results load, so they no longer cover the results.

## 2026-12-24

### Improved

- When another app's agent asks to send, cancel or change a queued or scheduled email, the approval page shows its subject and recipients, not only its ID.

## 2026-12-20

### Fixed

- You can use the sidebar to leave an empty inbox, even when the Inbox Zero photo fills the window.
- Inline images stored as Gmail attachments now appear inside the message.

## 2026-12-14

### Fixed

- Owner matching errors no longer reveal unrelated organization email addresses

## 2026-12-09

### Fixed

- The Google sign-in button now shows a loading spinner while sign-in is starting.

## 2026-11-29

### Added

- List Gmail message IDs in agent chat using a Google account you shared from Dispatch.

## 2026-11-28

### Improved

- Unread and Starred are now filters: the Filter button beside the sort menu narrows any inbox tab, or All Mail, to unread or starred mail, and the filtered list is a link you can share or bookmark. The old Unread page and Shift+U open the inbox filtered by Unread; the old Starred page, G S, and Go to Starred open All Mail filtered by Starred, so starred mail you archived stays in view.

## 2026-11-27

### Added

- Summarize an open email with the sparkle button or the `i` key: Mail's low-cost AI model writes a one-line summary and a few points at the top of the conversation, keeps them with the thread, refreshes them when a new message arrives, and shows the cost in Settings → Usage.

### Improved

- Moving through the list with J and K keeps the next email in view. The list scrolls before the marked email reaches its top or bottom edge, leaving about an email and a half showing past it, so you can see what's next and whether it's read.

### Fixed

- Go-to shortcuts such as `g` then `e` now open their folder when an email you opened from a link is on screen, instead of archiving, trashing or starring that email.

## 2026-11-26

### Added

- The panel beside an open email shows your upcoming and past meetings with that person, from Agent-Native Calendar when your Google account is connected there, and otherwise from the Google Calendar of the accounts connected to Mail.

### Improved

- When new mail arrives above the part of the list you're reading, Mail keeps your place and shows a "3 new" button at the top. Click it to go to the new mail, or press Home to go to the top of the list. With the reading pane on and nothing open, the pane names the marked email's sender and subject and says J or Enter opens it.

## 2026-11-25

### Added

- Notes in the panel beside an open email save to a private page per person in a "Mail notes" collection in Content: type a note and press Enter to add a dated line that links back to the email, and open the page from the arrow.
- The Attachments widget lists the files a person sent you, newest first; click one to open the email it came in. Recent emails in the panel now open when clicked too.
- The panel beside an open email has one "Add to this panel" menu: switch built-in widgets on or off for every email, connect HubSpot, Apollo, Gong or Pylon, turn your own widgets on or off, or ask the agent to build one from an example.

### Fixed

- Sending a draft a teammate requested now works. Every send had failed with "Failed to send draft." On a newly set-up Mail database, scheduling an email works too; it had failed the same way.
- Show conversations in every matching inbox split.

### Changed

- Drafts now holds everything you haven't sent yet. Drafts a teammate asked for are at the top, then scheduled emails (soonest first, with Send now and Cancel), then your own drafts. The sidebar no longer has separate Scheduled and Draft queue items; the number beside Drafts counts the requests waiting on you, and New draft request and Requested by me are in Drafts' header (on a phone, both are in its ⋯ menu). Old Scheduled and Draft queue links open Drafts.

## 2026-11-24

### Added

- Copy a link to an email from its toolbar or the command menu, to paste in a task or a message. The link opens the email in your own Mail, even after you archive it; it doesn't share the email with anyone.

### Improved

- When Google limits Mail's requests, the notice above the list now says when the list was last updated and that some mail may be missing.

### Fixed

- Keep inbox splits accurate and preserve saved conversations when Gmail is busy.
- Pressing U, or clicking Mark unread, now changes the email's row in the list the first time. Before, the row could stay read for a few seconds or until the third press.

## 2026-11-23

### Improved

- AI tags are now called AI labels, since they are the same Gmail labels as the rest, and the chat panel says it's Mail's agent.

### Fixed

- Mail now asks Gmail for at most 10 emails per batch instead of 50, so Gmail turns it away for too many requests less often, and a busy Google contacts or calendar service no longer pauses your mail. The "Too many recent requests to Google" notice should show up less often.
- J and K now start from the email you're on: from the top of a fresh list, or from the email open beside the list, not from wherever the pointer last passed. They and Escape keep working after you click a toolbar button, and the email you're on is marked once: no extra outline, and no highlight on the row under a resting pointer while you use the keyboard.
- The label menu's tag icons no longer touch the label names, and the sort menu's "Connect an AI provider" hint stays on one line beside Priority. Scheduled and Snoozed now show their name above the list, like Drafts and Trash, and the sidebar's Labels list shows only your labels and saved searches, not Inbox or its tabs.
- Choosing "I have a Builder.io account" from the sort menu's "Connect an AI provider" keeps its window open, instead of closing it and the dialog at once.
- The signature box and the AI triage instructions in Settings no longer use the name Steve in their examples.

### Changed

- Mail's header has one refresh button instead of a separate sync icon beside it: the button spins while Mail syncs and pauses while Gmail has Mail waiting. The dark mode switch moved from the bottom of the sidebar to the ⌘K menu, where other Agent-Native apps keep it.

## 2026-11-22

### Added

- Agents connected to Mail through MCP can now find and use most of its tools, such as inbox triage, snoozes, snippets and queued drafts, and they ask you first before sending mail, answering an invite, changing filters or rules, or handing a draft to a teammate.

## 2026-11-21

### Added

- Create Gmail labels from the app and apply them from the keyboard: l adds a label and keeps the email in Inbox, v moves it, and New label… sits in the selection menu and the sidebar.

## 2026-11-20

### Improved

- The sidebar now stays docked beside your mail and collapses to a strip of icons that Mail remembers; windows narrower than 1280 px start with the icons.

### Fixed

- Switching views from the sidebar, such as Inbox to Unread, shows the new list again instead of freezing on the old one.

## 2026-11-19

### Added

- Attach a Content page to an email as a PDF file: Attach from Content now offers PDF or Markdown for pages, with PDF first.
- Attach a Content page to an email from the compose window or a reply: a page attaches as a Markdown file and a collection as a CSV file.

### Improved

- Counts in the sidebar and inbox tabs now say what they count, the split-inbox switch explains itself and works with one account, and accounts are picked only from the top bar.

### Fixed

- Keyboard focus in the email list now moves with the highlighted email instead of staying on the row you clicked.

## 2026-11-18

### Added

- New hosted signups now set up a Builder account automatically, so AI features are ready on first load.

## 2026-11-16

### Added

- Wide screens now show your email list and the open email side by side, with a resizable divider and designed emails shown edge to edge.

### Fixed

- Editing a Gmail draft you reopened from Drafts now updates that draft instead of saving a second copy.

## 2026-11-14

### Fixed

- Mailbox updates now refresh for the account that owns them.

## 2026-11-13

### Fixed

- Mail opens reliably in embedded views without a first-run page error

## 2026-11-12

### Fixed

- Forwarding a message with attachments, or reopening a saved draft that has them, no longer fails with Failed to save draft

## 2026-11-11

### Fixed

- Links to an email from an agent or chat open that email instead of the inbox list.

## 2026-11-09

### Improved

- More save failures now say why, such as being offline or lacking permission.

## 2026-11-08

### Improved

- Hovering an email action shows its name and shortcut, and keys now follow Superhuman: Space pages, X selects, Enter replies all in an open email, ? asks the agent, and Shift+U opens Unread.

## 2026-11-07

### Fixed

- Gmail's copy of a draft now matches Mail's when you and the agent edit it at the same time, instead of sometimes keeping the edit that lost.

## 2026-11-05

### Improved

- Failed saves now show a clear error message instead of failing silently.

## 2026-11-04

### Improved

- The agent finds the right Mail action more often when you describe a task in your own words, such as auto-archive rules or send later.

## 2026-11-03

### Improved

- Opening Gmail messages is faster.
- Opening Gmail threads is faster.

### Fixed

- Closing a draft addressed to a saved group no longer shows a "Failed to save draft" error.
- AI rule backfills now wait out Gmail rate limits and retry instead of failing right after you create or edit a rule.

## 2026-11-02

### Fixed

- Draft edits from another tab or the agent no longer overwrite each other. If you both change the same field, you choose which version to keep and can get the other one back.
- Show an agent's draft as an editable card in chat again, next to the conversation it answers. Send and Delete open the draft in Mail.

## 2026-10-30

### Fixed

- Keep Continue disabled until a setup preference is entered.

## 2026-10-28

### Improved

- Inbox rule requests with invalid actions now report which part is wrong.

## 2026-10-27

### Fixed

- Configured Mail labels now show archived messages, and checkbox selection keeps the email list open.
- Priority sort refreshes scores when its AI provider changes.

## 2026-10-26

### Improved

- Mail AI rules and Priority sort can use OpenAI when Jev is unavailable.

## 2026-10-22

### Improved

- Approval links from a connected agent, such as Claude Code, now open the review inside the app, in its own theme.

## 2026-10-21

### Added

- Connected agents can create and update email drafts for review in Mail.

### Improved

- When an agent in Claude or ChatGPT drafts an email, Mail shows a compact card with the conversation and the editable draft, ready to send.

## 2026-10-20

### Improved

- Mail keeps the newest 2,000 inbox threads per account in its local cache and drops archived mail from it within minutes.
- Mail's inbox loads faster, opens threads sooner after you hover them, and stops polling Gmail on pages other than the inbox.
- Connected Gong settings now open the shared integration manager.
- Gong connection details now match the call data available in Mail.
- Improve Gong setup with a click-to-connect flow and permission gating
- Mail lets you retry when it cannot check your Gong access.
- The inbox and recently opened threads now open instantly from a cache on your device, cleared when you sign out, then refresh in the background.

### Fixed

- Cached conversations stay with the mailbox they belong to.

## 2026-10-19

### Changed

- Apps no longer keep server functions and databases warm by default; set `AGENT_NATIVE_ENABLE_KEEP_WARM=1` to opt in.

## 2026-10-16

### Improved

- Search surfaces cached inbox matches sooner and uses fewer Gmail reads.

## 2026-10-14

### Fixed

- Inbox previews show apostrophes, quotes and ampersands as text instead of HTML codes.
- Allowing automations to send no longer lets them delete mail or change Gmail settings without approval.
- Automations that add a Gmail label no longer wait for send approval that never arrives.

## 2026-10-09

### Improved

- Chats open on their own shareable URL at /chat/<id>, and /chat always starts a blank chat.

## 2026-10-06

### Fixed

- Sign-in pages show the ocean wave without a fallback flash and keep it clear of the marketing copy.

## 2026-10-05

### Fixed

- Sign-in and signup pages now share the animated Agent-Native wave.

## 2026-10-02

### Improved

- Builder.io setup copy now clarifies the account action and available credits.

### Fixed

- Pressing R on a message in the list opens the reply window even right after Mail updates, and the error screen now offers Reload.

## 2026-10-01

### Improved

- Mail keeps its inbox or app shell visible while routing and recovering

### Fixed

- Mail stops repeating actions when Gmail remains in a cooldown.
- When Gmail rate-limits Mail it keeps showing your saved inbox with a small notice and retries on its own, and an account Google rejected now asks you to reconnect instead of retrying forever

## 2026-09-30

### Improved

- Builder credit connections now use the Builder.io name.
- The Mail navigation stays readable over the inbox and uses locale-formatted label counts

### Fixed

- Mail refreshes chat readiness after a successful Builder connection.
- Mail scopes cached message bodies to the signed-in account and mailbox.
- Opening an agent-focused draft restores its composer when minimized.
- Restored emails return to Inbox and cached messages are cleared at sign-out.

### Security

- Switching accounts or mailboxes no longer shows cached messages from the previous mailbox.

## 2026-09-29

### Improved

- Pin the Mail sidebar to keep folder navigation visible.
- Mail triage settings separate status-fetch errors from rule failures and offer safe retries.
- Mail loading screens match the current inbox layout.
- Mail shows the first messages sooner and keeps them visible while background sync finishes.

### Fixed

- Chat prompts clear immediately while the assistant thinks.
- Chat stays ready for your next draft while a message is being sent.
- Failed Mail rule runs now show their status once and keep Undo available after an interrupted update.
- The open chat panel is separated from your inbox by a visible divider.
- Sent chat prompts clear immediately, while reply progress appears in the conversation.
- Existing compose drafts keep their attachments when revised
- Scheduled email changes refresh the inbox and schedule list

## 2026-09-28

### Improved

- AI triage now appears before Automations in Mail settings.
- The app canvas now meets the right chat sidebar without a dark seam or rounded corner.
- Google sign-in shows progress while authentication finishes.
- General and AI triage settings now share a consistent full-width layout.
- Mail background work stays within its time budget and checks fewer connected accounts per sweep.
- Mail onboarding saves inbox rules before provider setup and sorts recent mail after connection.
- Mail syncs large inboxes progressively with shared Gmail quota control and resumable bulk archiving.
- Settings now opens in the new layout, with Account, Connections, Agent, Organization, and app sections.
- Builder credit notices appear above sidebar actions in a full-width layout.
- Mail automation rules use a consistent neutral color treatment.
- Open the current agent conversation in a full-page view

### Fixed

- Your inbox now loads without getting stuck on loading placeholders.
- Inbox category tabs stay in the inbox view
- Inbox rule sorting now offers a retry when starting fails and reports undo errors.
- Large archives finish without manual retries
- Mail actions follow the active inbox tab and ignore rows retained from previous filters
- Mail automations start from the current inbox point after setup or a sync gap.
- Mail preserves sorting progress and undo access when a retry is needed
- Mail retries Gmail status errors and avoids repeating Google sign-in in manual setup.
- Mail setup keeps saved rules available when browser storage or onboarding completion fails.
- Mail setup stays recoverable when model settings or sorting status checks fail.
- Mail updates an existing compose draft in place when you ask for a revision.
- Rule backfills show why recent mail could not be processed
- Scheduled Mail jobs recover after interrupted sweeps without duplicating sends
- Search results no longer trigger a duplicate mailbox fetch
- Avoid automatic retries after Gmail quota cooldowns

## 2026-09-27

### Added

- Mail can mark prompt-matched messages Important and show browser notifications while Mail is open; mobile app notifications are coming soon.

### Improved

- AI triage links open the relevant rule group.
- Inbox Priority shows each email's score with quick feedback and rule settings.
- Mail rule changes in chat now link to the matching Settings section
- Updated drafts now include a review link in chat
- Add AI inbox triage to Mail's first-run onboarding.
- Scheduled-send cards show the subject and local send time
- Successful draft, filter, and inbox rule changes now appear as concise action cards in chat.

### Fixed

- Emails show as soon as their text arrives instead of waiting for every image, and no longer go blank when an open email refreshes.
- Failed queued draft sends now report an error instead of appearing successful.
- Gmail cooldown messages now show when to try again.
- Inbox sorting recovers automatically when background processing is interrupted
- Mail resumes inbox organization after temporary Gmail limits
- Mail retries inbox rules after temporary Google token refresh failures
- Mail setup stays visible while triage availability loads
- Mail setup waits for first-run onboarding, and empty importance prompts require an explicit skip.
- Inbox tabs are visible on mobile, and the full toolbar scrolls together horizontally.
- Triage examples stay placeholders until you choose them
- Undo resumes safely after an interrupted mail restore
- Fixed the inbox crash when the sidebar is pinned
- Inbox navigation stays in a hamburger drawer, and filter tabs use available toolbar space before scrolling.
- Inbox sorting finishes reliably across larger mailboxes
- Scheduled email cards keep subjects that match the default label
- Scheduled sends reject timestamps outside the supported date range before saving.

## 2026-09-26

### Improved

- AI triage explains how prompts handle matching mail, including how filtered mail is labeled and archived.
- Drafts and Gmail filter rules appear as compact cards in chat
- Loading screens now reflect the app's home layout.
- Mail chat suggestions start with examples for filtering, priority, and auto-archive.
- See how many conversations Mail filtered or kept in chat
- AI inbox rules now apply to recent mail, appear as inbox tabs, and can be refined in chat.

### Fixed

- Removing a member from your organization now completes instead of failing with a pending cleanup error
- Chat-created inbox rules appear immediately while recent mail is processed in the background.
- Chat-created Mail rules save and queue recent-mail processing before background model checks run.
- Fixed AI rule setup progress and chat updates
- Fixed an inbox crash when the sidebar is pinned
- Mail AI rules now use the configured OpenRouter provider and rank new mail by its score.
- Setup examples no longer become archive or spam rules unless you edit them.
- The Filtered inbox view stays available when Gmail labels are migrated.
- Fixed importance actions, label display, and triage loading feedback.
- Inbox setup now keeps result counts and undo available while rules refresh.
- Mail cancels stale thread-read cooldown retries after a newer unread action

### Changed

- The app entry now opens the shared sign-in and sign-up screen instead of a separate marketing page.

## 2026-09-25

### Improved

- Mail settings now live in tabs on Mail > General (Drafting, Snippets, Rules, AI filter, Gmail filters, Aliases, Tracking), and Slack draft requests sit on Channels > Slack.
- Settings now opens from your name at the bottom of the sidebar, or with ⌘,.
- Mail now guides users to connect Jev before setting up triage and lets them remove existing rules if Jev becomes unavailable.
- Tune inbox priorities with Jev, label messages clearly, and teach importance with feedback.

### Fixed

- Fix Google sign-in and connect popups that stayed blank and asked you to allow pop-ups
- Slack conversations can now use all available Mail actions
- Editing importance rules preserves disabled instructions and recovers from duplicate-rule deletion failures
- Handle astral Unicode letters in autocomplete word boundaries
- Keep existing AI filter rules intact when saving a prompt
- Keep inbox tab counts consistent when switching tabs

## 2026-09-24

### Improved

- Add an All inbox tab that shows every inbox thread and can be hidden in tab settings.
- Priority sort keeps results when switching inbox tabs, and loading tabs show a skeleton
- The composer keeps its taller layout in a narrower window.
- The compose window opens larger, leaving more room to write with quieter toolbar icons.

### Fixed

- Gmail inboxes refresh reliably when push notifications are delayed.
- Priority sorting stays in place when you return to the inbox

### Security

- Mail session replays mask email text in the mailbox while keeping agent requests and replies readable, including email quotes
- Mail automations no longer fall back to shared deployment LLM keys; connect a provider in Settings to enable them.

## 2026-09-23

### Improved

- Jev email matches now show match probability instead of calling it confidence.

### Fixed

- Mail keeps Priority sort selected when Jev availability is temporarily unavailable.

## 2026-09-22

### Improved

- Jev-powered Mail rules and Priority sort work with an enabled Builder space or your personal Jev key.
- Apps start with an app-shaped skeleton while session data loads immediately.

### Fixed

- Signed-out desktop tabs now show sign-in instead of retrying the inbox every 20 seconds.
- Mail keeps cached messages visible when an account refresh fails

## 2026-09-19

### Fixed

- New Mail drafts stay pinned to the bottom of the viewport.
- OpenAI automation settings load without a missing engine package error

## 2026-09-18

### Added

- Mail rules can tag messages or move spam out of Inbox with Jev-powered previews and feedback

## 2026-09-17

### Fixed

- Mail undo keeps newer thread actions intact

## 2026-09-16

### Fixed

- Light and dark mode choices now persist while navigating in the desktop app.
- Moving a conversation to a label now shows it in that label's list immediately, and when two quick actions touch the same conversation, undoing or failing one no longer makes the other one reappear in the inbox.
- Reporting spam, blocking a sender, or muting a conversation now updates the inbox immediately, and if the action fails only that conversation comes back instead of other recent changes being undone.

## 2026-09-15

### Improved

- Account menus are now shorter, with workspace apps and agent management available in Settings.
- Mail labels recipient and account controls for keyboard and assistive-technology parity.
- Match Superhuman's compact compose card geometry on desktop

### Fixed

- Google connections now open reliably in embedded browsers
- Inbox archive and read-state changes stay consistent during rapid actions
- Mail keeps rapid archive and read actions in sync
- Mail recovers cleanly when an email view or navigation takes too long to load.
- New drafts focus the To field immediately for keyboard-first composing

## 2026-09-14

### Added

- Find implemented keyboard shortcuts by context from the Command menu.

### Improved

- Choose a send time by typing a date or time in natural language.
- Keyboard navigation keeps recipient suggestions visible
- Mail Trash shortcuts now also support #
- Make Mail search clear buttons keyboard-activatable while preserving input focus
- New and reopened drafts open in a compact compose card, with fullscreen opt-in.
- Replies can be sent and marked Done with a shortcut or preference
- Screen readers can identify Mail's Search and clear controls.
- Send Later and Send + Mark Done are available in the compose command palette

### Fixed

- Canceled inbox swipes no longer suppress the next tap on a message.
- Expired multi-key shortcuts no longer fire after a layout refresh.
- Mail move actions stay on the selected mailbox account
- Mail now prompts you to finish or clear recipient text before sending or scheduling.
- Mail triage actions stay on the selected mailbox account
- Recipient autocomplete resets its highlighted suggestion when the search query changes.
- Search works on keyboard layouts that require Shift to type the slash key.
- Starting another draft brings it into view even when an existing draft is minimized.
- The message-list A shortcut now opens a Reply All draft
- Forward drafts now retain the original message attachments
- Undo for archive and trash actions now targets only the latest operation and expires after 10 seconds.

## 2026-09-13

### Added

- Compose can suggest common phrases on desktop when autocomplete is enabled

### Improved

- Escape clears the command search before closing the palette and returns focus to the control that opened it.
- Tab stays in compose fields, and a shortcut opens Bcc directly.

### Fixed

- All Mail and Archive now show their correct keyboard shortcuts in the command palette.
- Drafts and sent messages now use the selected Gmail account.
- Fixed Mail to keep scheduled sends bound to the selected account, validate recipients, and report incomplete account and move operations.
- G+A now opens All Mail instead of Archive.
- Gmail drafts report account refresh failures clearly, and multi-account inbox sync avoids repeated lookups.
- Harden scheduled sends and mixed-account moves; localize move confirmations.
- Mail chooses a usable connected account when the default mailbox cannot refresh
- Mail fetches labels from a managed Gmail account when its cache is empty alongside OAuth accounts
- Mail no longer shows a failed OAuth account as connected through a same-address workspace grant.
- Mail reports Gmail account read failures instead of showing incomplete results as empty.
- Search and recipient autocomplete keep keyboard selection aligned with current suggestions
- Search opens and focuses from the command menu

## 2026-09-12

### Improved

- Inbox tabs are easier to distinguish
- New-message compose opens in the main workspace by default

### Fixed

- Closing a draft preserves its saved account and backend so recovery actions affect the correct mailbox.
- Harden draft close recovery and keyboard interaction states
- Keep mail autocomplete accessibility references valid while suggestions close or filter
- Mail keeps saved drafts on their owning backend and preserves them through Send Undo and close-all.
- Saved drafts stay in their original mailbox when reopened, autosaved, or discarded.
- Send status now follows provider results, undo stays available only before dispatch, and draft-save failures are visible. Closing drafts no longer claims a save is complete before persistence, and deleting a draft targets the draft endpoint.

## 2026-09-11

### Fixed

- Inbox tabs now load from a synced local index: counts match the rows shown, custom label and filter tabs only show unarchived mail, and the inbox stays fast under Gmail rate limits.
- Inline images in Gmail emails display reliably, including embedded image data
- Nested Gmail labels now render under their parent labels in the label list.
- On mobile the sidebar shows a close button instead of a pin control that did nothing.
- Opening a label no longer fails with a 502 while Gmail is rate limiting; the app now reports the brief pause with a retry time.
- The inbox tab bar stays on one line and scrolls instead of wrapping.

## 2026-09-10

### Fixed

- Attachments use your connected Builder.io storage in hosted Mail
- Fixed Google sign-in being blocked with an 'unverified password account' error for workspace users provisioned through cross-app SSO.

## 2026-09-09

### Improved

- Account avatars use a slimmer border.

### Fixed

- Select the first top label by default on open, cycle labels with Tab from anywhere, and eliminate skeleton flicker on label change

## 2026-09-08

### Improved

- Login pages use the same mouse-reactive wave background as the docs and booking experiences.

### Fixed

- Mail renders Gmail signature email and social links correctly

## 2026-09-04

### Fixed

- Mail sidebar remains toggleable while agent chat is open.

## 2026-09-03

### Improved

- Faster Mail screen previews
- Mail keeps Gmail labels and agent-created drafts in sync with the inbox.

### Fixed

- Mail filters exclude archived messages, Tab navigation no longer reloads the page, and inbox tabs open faster.

## 2026-09-02

### Improved

- Mail now links pasted URLs, offers a combined inbox, and restores recipient contact autocomplete.

## 2026-08-28

### Fixed

- Mail Settings now shows scheduled automations created from Mail chat.

## 2026-08-22

### Improved

- Gmail can now connect with the shared Google OAuth app in one click

### Fixed

- Gmail Filters in Settings now shows the actual reason for a failure, like needing to connect Google, instead of a generic server error.
- Visiting an unrecognized mail URL now shows the 404 page instead of silently loading the inbox.

## 2026-08-18

### Fixed

- Pinned labels now keep loading until matching inbox messages are found.

## 2026-08-17

### Fixed

- Gmail signatures now preserve images and support paste or upload in Mail
- Mail now updates durable drafting preferences without opening a draft

## 2026-08-12

### Fixed

- Agent-sent messages appear in Mail immediately after Gmail sends them.

## 2026-08-11

### Improved

- Google sign-in now opens the Gmail connection flow directly

### Fixed

- Chrome no longer offers to install Mail as a desktop app.

## 2026-08-06

### Improved

- Long-running mail requests now continue in the background instead of stopping at the foreground time limit.

## 2026-08-03

### Improved

- Inbox automations now prefer the lowest-cost Luna model when a Luna-capable provider is available.

## 2026-07-29

### Improved

- Sidebar footers now keep Feedback, Search, and Collapse together without a separate language shortcut.

## 2026-07-25

### Improved

- App branding now uses the product name without the Agent-Native prefix.
- Settings navigation now keeps Manage agent as a dedicated linked destination at the bottom.

## 2026-07-24

### Improved

- Secondary controls and dashboard surfaces now use quieter borderless styling.
- Sidebar utility controls now follow a consistent footer order.

## 2026-07-23

### Fixed

- Scheduled emails now send only once when multiple requests race.

## 2026-07-22

### Improved

- Manage agent navigation now uses the connected-nodes icon.

### Fixed

- Email messages no longer flash with an unstyled page while loading

## 2026-07-17

### Fixed

- The agent chat sidebar stays closed until you open it or start a chat handoff.

## 2026-07-16

### Fixed

- Mail previews now expand to show the full message without an inner scrollbar

## 2026-07-15

### Fixed

- Unread inbox cleanup now completes reliably in one verified operation while preserving excluded conversations.

## 2026-07-14

### Added

- Connected agents can now securely upload local attachments, honor an exact send you explicitly authorized in chat, and otherwise pause real sends for browser approval.

## 2026-07-13

### Added

- Mail can now return a compact coverage-aware direct inventory across selected connected inboxes.
- New Agent page: see and manage your agent's context, files, connections, jobs, and external access in one place

### Fixed

- Settings links now support opening in a new tab.

## 2026-07-11

### Improved

- Compose resizing and secondary-page navigation now move smoothly without sluggish layout animation.
- Swipe to archive or snooze now responds to quick flicks, not just long drags

### Fixed

- The assistant now sees the same inbox you do — snoozed mail stays hidden and rate limits are handled gracefully

## 2026-07-10

### Improved

- Mail navigation now uses a clean, borderless drawer.
- Mail settings now group drafting, automation, and connected-service controls for quicker scanning.
- Slack intake settings now distinguish the legacy custom integration from the recommended workspace connection flow.

### Fixed

- Email content backgrounds now blend cleanly with dark mode
- Fixed calendar RSVP buttons in emails firing duplicate responses after theme changes
- Organization settings now opens directly from the workspace menu.

## 2026-07-08

### Improved

- Rapid archive and mark-read now batch Gmail updates so the inbox stays snappy under rate limits
- Settings are redesigned with a consistent, edge-to-edge navigation and a search box that jumps straight to any setting.

### Fixed

- Mail attachments in hosted environments now require file storage instead of falling back to database-stored file bytes.

## 2026-07-06

### Added

- Paste or drop images straight into the composer to send them inline
- Save reusable snippets and insert them from the compose slash menu

### Improved

- Bulk archive, trash, star, and mark-read now complete in one fast batch
- Dark mode sidebars and notifications now use the softer gray Mail theme.
- Inbox automations pick up new mail faster
- Inbox lists stay fast as scheduled and snoozed mail accumulates
- Long inboxes scroll smoothly and stay fast as more mail loads
- Search shows instant matches from already-loaded mail while Gmail search runs

### Fixed

- A queued draft can no longer be sent twice by simultaneous send attempts
- Scrolling older mail keeps loading correctly when no Gmail account is connected
- Sends now fail with a clear error instead of quietly missing attachments

### Removed

- The mail header no longer shows the global notifications bell.

## 2026-07-03

### Improved

- Mail error screens now include a feedback button with debug context and a prefilled GitHub issue fallback.

## 2026-06-30

### Fixed

- Compose floating toolbars now use theme-aware colors in light and dark mode.

## 2026-06-29

### Fixed

- The contact panel now adapts to the available mail pane width when the agent sidebar is open.

## 2026-06-28

### Improved

- The pinned sidebar now collapses into an animated icon rail with quieter footer controls.

## 2026-06-27

### Fixed

- Traditional Chinese copy now uses Taiwan terminology and clearer technical wording.

## 2026-06-26

### Improved

- Mail avoids unnecessary message list reloads after background updates.

## 2026-06-25

### Improved

- Settings now open to General by default and use the standard blue active highlight.

### Fixed

- Account avatars stay stable while Mail refreshes Google account status.
- Archive failures now explain when Gmail needs reconnecting, permission, or a retry.
- Archived conversations stay hidden while Gmail catches up, and failed archives now show an error.
- Background draft saves and thread prefetches no longer show as inbox crashes when Gmail returns a transient error.

## 2026-06-24

### Added

- Added a language picker and localized app chrome for supported languages.

### Improved

- Interface language support now covers more Mail controls and email workflows.
- Settings now link directly to Agent settings for model, API key, automation, and voice preferences.

For the full list of updates, see the [changelog folder](./changelog/).
