# Changelog

All notable user-facing changes to Agent-Native Calendar are documented here. Open it any
time from the command menu (Cmd+K → "What's new") or from Settings.

## 2026-12-28

### Improved

- Booking settings now explain which Google calendars block time.

### Fixed

- Booking confirmations now say an email was sent only when the mail provider accepted it for the person who booked.

## 2026-12-14

### Fixed

- Out of office events no longer auto-decline conflicting invitations unless you explicitly confirm it.

## 2026-12-09

### Fixed

- The Google sign-in button now shows a loading spinner while sign-in is starting.

## 2026-11-30

### Improved

- Calendar loads faster when opening the app

## 2026-11-29

### Added

- List Google Calendar IDs in agent chat using a Google account you shared from Dispatch.

## 2026-11-26

### Fixed

- Apps and agents reading events page by page no longer skip an event when calendars are in different time zones, and see a failed workspace calendar connection as an error instead of an empty calendar.

## 2026-11-24

### Improved

- Week navigation reuses cached events and refreshes calendar changes in the background.

### Fixed

- Calendar keeps saved events visible and retries when Google limits requests.

## 2026-11-23

### Added

- People who book you now get a reminder email before the meeting, 1 day before by default. Change it to 1 hour before, or turn it off, under Reminder email in each booking link's settings. Agents can set it too.

## 2026-11-22

### Added

- Copy a single-use link from a booking link's menu: it takes exactly one booking, then tells anyone else who opens it to ask for a new one. Agents can make, list and revoke single-use links too.

## 2026-11-20

### Added

- Describe what each connected Google account and calendar feed is for, from its color menu in the sidebar. Calendar's agent and outside agents read the description to put new events on the right calendar.

## 2026-11-19

### Added

- Claude, ChatGPT and other outside agents connected to Calendar can now find a time, search events and people, delete events and manage booking links directly, asking you to approve deletes, emails and booking-link changes first.

### Improved

- Signing in with Google asks for calendar access on the same screen, so your calendar is connected as soon as you sign in.

## 2026-11-18

### Added

- New hosted signups now set up a Builder account automatically, so AI features are ready on first load.

## 2026-11-09

### Improved

- More save failures now say why, such as being offline or lacking permission.

## 2026-11-05

### Improved

- Failed saves now show a clear error message instead of failing silently.

### Fixed

- Preserve event seconds and milliseconds when using a time zone.

## 2026-11-04

### Improved

- The agent finds the right Calendar action more often when you talk about meetings, rescheduling, or booking pages in your own words.

## 2026-11-03

### Fixed

- Calendar shows available events and avoids an incorrect 'Connect Google' prompt when a connected account has a temporary sign-in problem.
- Events the agent creates now land at the time you asked for in your Calendar timezone instead of shifting by your UTC offset.
- Find a time now counts events from all your connected Google accounts as busy time.

## 2026-10-29

### Improved

- Sharing is one panel: invite people and your organization's agents from one field, see everyone with access in one list, and find Copy link and Send to at the bottom.

## 2026-10-27

### Fixed

- Calendar keeps successful invitation rules applied while another rule is retried.

## 2026-10-26

### Improved

- Calendar event rules can use OpenAI when Jev is unavailable.

## 2026-10-25

### Fixed

- Moving one event in a recurring series keeps the series on the right weekday after a time-zone change and at the right local time across daylight-saving changes

## 2026-10-22

### Added

- Outside assistants can open invite drafts in Calendar for review, with approval required before deleting all drafts.

### Improved

- Approval links from a connected agent, such as Claude Code, now open the review inside the app, in its own theme.

## 2026-10-21

### Fixed

- Calendar skips notification approval for solo events while preserving it for guest invitations and cancellations.

## 2026-10-19

### Changed

- Apps no longer keep server functions and databases warm by default; set `AGENT_NATIVE_ENABLE_KEEP_WARM=1` to opt in.

## 2026-10-16

### Improved

- Booking links show localized visibility badges.

## 2026-10-08

### Added

- Connected agents can create events, edit events, and RSVP to one recurring occurrence or the entire series directly over MCP

  Creating invitations or out-of-office auto-declines requires approval in connected clients and the Calendar agent.

### Improved

- Calendar highlights proposed times and links to Google Calendar for review
- The week view's all-day section can be resized

## 2026-10-06

### Fixed

- Builder.io setup details render immediately, and model settings hide disconnected defaults and upgrade outdated GPT selections.
- Sign-in pages show the ocean wave without a fallback flash and keep it clear of the marketing copy.

## 2026-10-05

### Fixed

- Notifications sent by the agent or an automation show up again in a bell in the Calendar header.
- On phones, the Calendar header shows the full date range again, with Today as a compact icon.
- Sign-in and signup pages now share the animated Agent-Native wave.

## 2026-10-02

### Improved

- Builder.io setup copy now clarifies account activation and sign-in.
- Owners and admins can save Apollo, HubSpot, Gong, and Pylon keys for the whole organization or just for themselves.

## 2026-10-01

### Improved

- Public booking pages show their background and a layout-matched skeleton while details load

## 2026-09-30

### Fixed

- Chat stays ready for your next draft while a message is being sent.

## 2026-09-29

### Improved

- Settings pages now share the account layout, with dated updates that load in batches.

### Fixed

- Chat prompts clear immediately while the assistant thinks.
- Events longer than 24 hours appear as compact bars at the top of Calendar.
- Sent chat prompts clear immediately, while reply progress appears in the conversation.

## 2026-09-28

### Improved

- The app canvas now meets the right chat sidebar without a dark seam or rounded corner.
- Booking link host, custom-field, visibility, and delete controls now live in a collapsible Advanced section.
- Settings now opens in the new layout, with Account, Connections, Agent, Organization, and app sections.

### Fixed

- Public booking pages no longer get stuck loading.

## 2026-09-27

### Improved

- Calendar time suggestions now format dates and times in your language.
- Invitation rules now link to Automations for actions beyond accept, decline, and hide.
- Events created by the agent now show their date and time with a direct link to Calendar.
- Calendar shows cards for event changes and lets you start an event draft from a suggested time.

### Fixed

- Calendar cards keep your booking link title when it matches the default label
- Calendar event cards retain Meet and Zoom links, show conferencing warnings, and format event times in your selected locale.
- Calendar event cards show times in the supplied offset or Calendar timezone and keep long working-location labels readable.
- Calendar time links keep separate drafts per timezone and preserve edits when reopened

### Security

- Meeting links from invitations now open in a new tab that cannot redirect your Calendar tab

## 2026-09-26

### Improved

- Calendar confirms created events in chat with the time and links to open or join them
- Loading screens now reflect the app's home layout.
- Manage AI invitation rules and recent activity in separate tabs, with Jev connection options

### Fixed

- Calendar users can clear saved invitation rules after Jev is disconnected
- Cancellation emails now send guests back to the correct Calendar booking page.

### Changed

- The app entry now opens the shared sign-in and sign-up screen instead of a separate marketing page.

### Security

- Signing out clears lingering sign-in sessions so another account cannot reappear.

## 2026-09-25

### Added

- Add Jev invitation rules for auto-accept, auto-decline, and auto-hide with automation status.

### Improved

- Calendar settings are reorganized into General, Calendars, Booking, and Notifications in the new Settings.
- Settings now opens from your name at the bottom of the sidebar, or with ⌘,.
- The bookings list shows the latest bookings first and keeps dates and times together.
- Colleague events use the saved accent color shown in the calendar sidebar.
- If Zoom cannot confirm a meeting, Calendar keeps the booking and follows up with meeting details
- Public booking links show their title, description, and duration in previews.

### Fixed

- Bookings with an uncertain Zoom response stay reserved for review without appearing as confirmed calendar events.
- Canceling a booking now resolves its Zoom meeting first.
- Public booking pages reject malformed meeting settings before reserving a slot.
- Shared booking cancellations require editor access, and unresolved Zoom meetings stay protected when meeting settings change.
- Calendar rule Undo stays consistent during RSVP updates, and one failed event no longer blocks later activity.
- Gong requests keep legacy credentials paired with their saved API endpoint
- Reserved bookings reach Google Calendar when Zoom fails, and guests can retry when meeting creation never started.
- Invitation rules continue scanning after a single RSVP lookup fails
- Booking links without a meeting type now show a not-found page.
- Personal booking pages use the host's saved timezone for availability.
- Booking link previews now show their image in browser-based link preview tools
- Calendar feeds with the same URL keep their own names and colors.
- Calendar invitation rules surface expired connections and undo safely without duplicate RSVP updates
- Restore locally hidden events from activity after disconnecting an account

## 2026-09-24

### Fixed

- Calendar no longer shows an internal server error banner when a shared workspace Google connection can't be authorized
- Guest inputs wrap beneath existing guests so the active input stays visible

## 2026-09-23

### Improved

- Calendar opens faster by loading translated catalogs only when you need them.

### Fixed

- Bookings no longer confirm without their configured Zoom meeting
- Release a booking slot when Zoom creation never starts
- Zoom booking timeouts keep the slot reserved to prevent duplicate meetings.

## 2026-09-22

### Improved

- Apps start with an app-shaped skeleton while session data loads immediately.
- Calendar shows an app-shaped skeleton while the calendar workspace loads.

### Fixed

- Opening Calendar signed out inside an embedded tab now shows sign-in instead of a page whose actions all fail.

## 2026-09-21

### Fixed

- Events stay editable when their calendar is connected through multiple Google accounts

## 2026-09-18

### Fixed

- Calendar now preserves grouped guest counts and keeps the event detail panel keyboard accessible.

## 2026-09-16

### Fixed

- Booking links reject unsafe validation rules without freezing the booking page
- Booking link time-zone arrows now scroll to earlier and later times.

## 2026-09-15

### Improved

- Account menus are now shorter, with workspace apps and agent management available in Settings.
- Calendar mirrors Notion Calendar's customizable day ranges and view settings

### Fixed

- Calendar shortcut help renders each command row without duplicate React keys
- Calendar treats already-deleted Google events as absent during cleanup.

## 2026-09-14

### Security

- Calendar requests only the permissions needed for Calendar and account identity

## 2026-09-13

### Improved

- Calendar sidebar overflow is easier to discover with visible scroll controls and edge cues.

### Fixed

- Event mutations stay scoped to the selected calendar when provider IDs collide.
- Reset event detail drafts when switching between same-ID calendar sources

## 2026-09-12

### Fixed

- Deleting a recurring event no longer hides matching events from other calendars.
- Fixed calendar shortcuts and event interactions for more reliable location suggestions, drag confirmations, and recurring-event deletion.
- Prevent optimistic calendar updates and rollback from crossing accounts when provider event IDs collide.
- Primary Google recurring RSVP and deletion actions now update account-scoped cached occurrences.
- Selected events stay bound to the correct calendar when event IDs collide.
- Week navigation now opens on the configured first day of the destination week.

## 2026-09-10

### Fixed

- Calendar keeps shared and overlaid events read-only instead of reporting a false deletion

## 2026-09-09

### Improved

- Calendar's command menu surfaces the right actions for booking links and settings
- Calendar can color Google events by meeting type again
- Connected account avatars use a slimmer border.

## 2026-09-08

### Improved

- Login pages use the same mouse-reactive wave background as the docs and booking experiences.

### Fixed

- Calendar overlay status now queries a valid one-day range
- Calendar shows proposed-time actions for Google event invitations
- Provider-supplied full-day meetings stay in the compact top bar.

## 2026-09-05

### Improved

- Calendar booking pages show the docs hero wave background

## 2026-09-04

### Added

- Booking link hosts now show whether their real working hours are applied, with a one-click request to fix it when they aren't

### Improved

- Generated booking-link OG images now use the shared branded background.

### Fixed

- Calendar controls now add the right source, shared events use their calendar colors, and color changes appear immediately.
- Calendar sidebar remains toggleable while agent chat is open.
- Read-only calendar events keep their date and time controls disabled

## 2026-09-03

### Improved

- Calendar makes all-day event creation discoverable from the visible all-day row
- Shared Google calendars now appear automatically with instant visibility controls and local display colors.
- Calendar now supports reliable batch event updates and booking cancellations.
- The agent now asks for your approval before it deletes events in bulk, emails your guests about a cancellation or change, or moves an event to another calendar.

## 2026-09-02

### Improved

- Creating an event with guests now uses Save while still sending invitations
- Updated the booking-link OG preview image with the new monochrome logo and dark background.

## 2026-09-01

### Added

- Calendars shared with your connected Google accounts can now appear alongside your primary calendars.

### Improved

- Calendar keeps the learn-more link clear of the language control on every screen size.
- Signed-in coworkers now see their own calendar conflicts and booking details are prefilled.

## 2026-08-31

### Improved

- Lower-contrast scrollbars keep desktop surfaces calm
- Per-app auth pages show a product preview and learn-more link

### Fixed

- Booking link availability aligns with its tabs
- Calendar no longer shows duplicate agent controls on Home and can remove saved Google Meet links

## 2026-08-29

### Improved

- Calendar now has a public marketing page with a direct path into the app.

## 2026-08-28

### Improved

- Event popovers match Notion Calendar's density: a 284px blurred panel with one 13px type scale, 30px rows, and compact attendee rows
- Sidebar branding matches the app text color with a tighter mark size.
- Event creators can choose whether a meeting shows as Free or Busy.
- Sidebar branding uses a monochrome Agent-Native mark.

### Fixed

- Calendar organizer-note emails now link back to Agent-Native Calendar on the event's local day
- Calendar shows Google profile photos in the desktop app
- Fixed Calendar navigation, scheduling permissions, action feedback, and event-note links.
- Google Calendar connections use the registered callback on mounted apps
- The Calendar sidebar keeps the settings link compact
- All-day events stay in the compact top bar in day and week views.
- The Calendar sidebar keeps the workspace picker compact

## 2026-08-27

### Fixed

- Public booking pages now pause availability when Google Calendar is disconnected or cannot be checked.

## 2026-08-24

### Improved

- Overlapping calendar events now use more of the available width while keeping same-time meetings readable.

## 2026-08-22

### Improved

- Google Calendar can now connect with the shared Google OAuth app in one click

### Fixed

- Booking link visibility controls now respect shared access and keep disabled links hidden when edited.
- Clicking an out-of-office event's marker no longer creates a new draft event at an unrelated time
- Opening an event's details now shows its time in your calendar timezone instead of the timezone it was originally created in.
- Overlapping events now split the available width so each one's edge stays visible instead of being covered by the event on top of it.
- Public booking pages now offer time slots from the host's weekly schedule even when the host hasn't connected Google Calendar

## 2026-08-19

### Improved

- Calendar pages stay fast after periods of inactivity.

### Fixed

- The calendar grid and settings load again for accounts whose saved timezone was stored in a format the calendar no longer understands

## 2026-08-18

### Added

- The agent can now remove many meetings at once, such as every Saturday and Sunday meeting in a range, instead of failing partway through

### Fixed

- Calendar event time editing now respects the event's timezone.
- Calendar stays responsive in the desktop app without focus-triggered reloads

## 2026-08-17

### Fixed

- Booking links now respect each required host's saved availability

## 2026-08-14

### Fixed

- Choosing Office or Other when adding a working location creates that type, and adding one on a day that already has a location updates that day instead of extending Home.
- Creating an Other working location now keeps the custom name instead of saving it as Working.
- Timed working locations keep a Home, Office, or custom title instead of the generated Working location label.
- Timed working locations now keep a Home, Office, or custom title instead of showing as Untitled.
- Turning a timed working location that ends at midnight back to all-day no longer adds an extra day.

## 2026-08-13

### Added

- Working locations can be added from calendar days, with a full-day first entry and timed same-day additions

### Fixed

- The Find a time window now closes from a clear header action.

### Changed

- Calendar stays pinned to the saved timezone and asks before adopting a changed browser timezone

## 2026-08-11

### Improved

- Google Calendar connection buttons now open the sign-in flow directly

### Fixed

- Chrome no longer offers to install Calendar as a desktop app.

## 2026-08-10

### Fixed

- Opening availability settings from the agent lands on the availability editor

## 2026-08-06

### Added

- Existing events can move between connected Google account calendars

### Improved

- Long-running calendar requests now continue in the background instead of stopping at the foreground time limit.

## 2026-08-05

### Fixed

- Out-of-office blocks now open from their scheduled time range instead of creating a new event.

## 2026-08-03

### Fixed

- Booking-created events now include the calendar owner as the organizer.

## 2026-08-01

### Improved

- Language and appearance now sit together in one Preferences card in Settings

## 2026-07-31

### Improved

- The Agent-Native logo stays visible when the sidebar is collapsed and toggles the sidebar when clicked.

## 2026-07-29

### Improved

- Recent calendar locations now appear as address suggestions while creating an event.
- Sidebar footers now keep Feedback, Search, and Collapse together without a separate language shortcut.

### Fixed

- Unnamed events now show an empty title field with an “Add title” placeholder when you edit them.

## 2026-07-27

### Improved

- Calendar's sidebar now uses a cleaner layout with fewer utility controls and no divider lines

## 2026-07-26

### Improved

- Out-of-office events now default to full days with a ready-to-use title and automatic decline settings.

## 2026-07-25

### Improved

- App branding now uses the product name without the Agent-Native prefix.
- Settings navigation now keeps Manage agent as a dedicated linked destination at the bottom.

## 2026-07-24

### Improved

- Secondary controls and dashboard surfaces now use quieter borderless styling.
- Sidebar utility controls now follow a consistent footer order.

## 2026-07-23

### Improved

- Booking links now derive an overlay-listed host's time zone from their general calendar settings when they haven't set explicit working hours

## 2026-07-22

### Improved

- Manage agent navigation now uses the connected-nodes icon.

### Fixed

- Calendar views now render, navigate, and create events in the timezone selected in Calendar settings.

## 2026-07-21

### Added

- Group booking links can now enforce a peer's real working hours and time zone when they're in your calendar overlay, with an optional multi-time-zone grid on the public booking page.

## 2026-07-20

### Improved

- Events can be updated inline with date, time, timezone, and repeat controls.

### Fixed

- Public booking pages no longer show a theme-related hydration error on first load.

## 2026-07-17

### Fixed

- The agent chat sidebar stays closed until you open it or start a chat handoff.

## 2026-07-14

### Fixed

- Out-of-office blocks now sit behind meetings, and event stacking resets after closing details.

## 2026-07-13

### Added

- A full Agent page now brings context, files, connections, jobs, and external access together

### Improved

- Direct Calendar reads now show which connected sources were covered, including partial connection or feed failures.

### Fixed

- Booking links and previews now support opening in a new tab.
- Your local time now follows your browser timezone, and event details no longer show a redundant timezone row.

## 2026-07-12

### Improved

- Calendar responses can now be saved with Command+Enter or Ctrl+Enter, and delete confirmations focus the delete action for faster keyboard use.

## 2026-07-11

### Improved

- Event cards give subtle press feedback and smoother hover

### Fixed

- Booking links and bookings now show a clear retry action when they cannot be loaded.

## 2026-07-10

### Fixed

- Choose which connected Google account receives a new event, with updates and deletions staying on that calendar.
- Event guest details and option menus now use valid, accessible controls.
- Natural-language event phrases stay available as quick-create results in the command menu.

## 2026-07-09

### Improved

- Calendar events with guests now automatically get a Google Meet link when no video link is provided.

### Fixed

- New events now mark the creator's RSVP as Yes when guests are invited.

## 2026-07-08

### Added

- Event details now support extension widgets, and you can see each guest's local time next to their email when their timezone is known.

### Improved

- Settings are cleaner and searchable, with a consistent navigation that jumps straight to any setting.

### Fixed

- Clicking empty calendar space closes an open event popover before creating a new event.
- When you invite guests to a new event, you now appear in the Guests list the same way Google Calendar shows you as the organizer.

## 2026-07-07

### Added

- You can mark event guests as optional while inviting them or later from the guest list

### Fixed

- Guest suggestions now find coworkers from your Google Workspace directory as you type.
- Working locations now appear in a dedicated non-blocking lane and can be changed between Home, Office, and Other for one day or an entire recurring series.
- Zoom stays selected after connecting it from a draft event.

## 2026-07-06

### Added

- Create events from the command menu with natural phrases like 'lunch with Sam tomorrow 12:30'
- Drag across empty week or day slots to create an event with a live time-range preview

### Improved

- Calendar now loads view preferences much more efficiently
- Dragging and resizing events is much smoother, especially on busy weeks
- Public booking pages respond faster

### Fixed

- Connected calendars keep their own color when you customize them.
- Each connected Google account can now have its own calendar color
- Events spanning multiple days now show on every day they cover in month view
- Google Calendar now finishes connecting correctly after signing in through Agent-Native Desktop.

### Removed

- The app header no longer shows the global notifications bell.

## 2026-07-01

### Improved

- Meeting invite pages have cleaner branding, a black dark-mode backdrop, and a language picker.

### Fixed

- Booking links now show an error when calendar availability cannot be checked and use 30-minute start intervals.

## 2026-06-30

### Fixed

- Calendar now gives the agent a safe Google connection link instead of surfacing a raw auth error.
- Google Calendar connection errors now stay in the app instead of opening a blank sign-in window.

## 2026-06-29

### Fixed

- Event details and Find Time layouts now adapt cleanly when the agent sidebar narrows the app.

## 2026-06-28

### Improved

- The left sidebar now collapses into an animated icon rail with quieter footer controls.

## 2026-06-27

### Fixed

- Traditional Chinese copy now uses Taiwan terminology and clearer technical wording.

## 2026-06-25

### Improved

- Booking link previews now show the content directly on the grid background.

### Fixed

- Booking link copy buttons no longer fail when clipboard permissions are blocked.

## 2026-06-24

### Added

- Added a language picker and localized app chrome for supported languages.

### Improved

- Settings now link directly to Agent settings for model, API key, automation, and voice preferences.

For the full list of updates, see the [changelog folder](./changelog/).
