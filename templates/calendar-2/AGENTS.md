# Calendar

A calendar workspace for viewing, searching, and editing local or connected Google Calendar events with one AgentKit conversation beside the calendar.

## Framework Docs

Use local framework docs, not web research: `pnpm action docs-search --query "<topic>"` searches; `pnpm action docs-search --slug "<slug>"` reads a page. Search with `rg --hidden --follow`; read the exact linked guide before deeper work.

## Skills

- `.agents/skills/calendar-studio/SKILL.md` - read before changing calendar behavior or fixtures.
- `.agents/skills/actions/SKILL.md` - read before adding or changing actions.
- `.agents/skills/agent-native-toolkit/SKILL.md` - read before changing the agent chat surface.
- `.agents/skills/adding-a-feature/SKILL.md` - read before adding a feature.
- `.agents/skills/frontend-design/SKILL.md` - read before changing user-facing UI.
- `.agents/skills/context-awareness/SKILL.md` - read before changing app state or agent context.
- `.agents/skills/verifying-changes/SKILL.md` - read before reporting work as done.

## Core Rules

- UI feedback: target 100 ms, never exceed 400 ms; acknowledge before network work.
- For external integrations, inspect the workspace/provider connection catalog first; reuse its scoped resolver.
- Before building common workspace or agent UI, read `agent-native-toolkit`; for supported customization, read `customizing-agent-native`.
- Calendar data belongs in PostgreSQL through Drizzle; every row is scoped to the authenticated owner.
- Use `defineAction` for reads and writes. UI code calls actions through the shared hooks.
- Use fictional sample data for screenshots and fixtures. Check provider status with `get-google-calendar-connection`; never copy provider data or tokens into fixtures, logs, or docs.
- Keep calendar navigation and selection in the URL and mirrored into application state (`navigation.view`, `calendarViewMode`, `date`, `timeZone`, `travelTimeZone`, `eventId`, `customViewId`, `panel`, `schedulingLinkId`, `screen`). Read times in `displayTimeZone` from `view-screen` or a chip's `data-display-time-zone` attribute.

## Actions

Each tool describes itself; the `calendar-studio` skill has the action index and detailed rules.

- After a mutation, report the end state from the action result (`manage-event`/`create-event` returns the persisted event and already reveals it without `navigate`). Call `list-events` only after an ambiguous failure, a block/calendar mutation, or a multi-event change.
- To act on a named event, take its id or `shortRef` from `view-screen` (`selectedEvent`, `visibleEvents`) or `search-events`.
- For two or more meeting moves, send one `manage-event` call with `operation: "update"` and an `updates` array containing only matching events. When asked to clear/move a day without a time, read that day once with `list-events`, keep only meetings the user organizes (`organizerSelf: true`, `canEdit !== false`), pick times with `suggest-meeting-times`, and batch them in one `manage-event` update. A batch needing confirmation opens a draft; wait for the user to reply yes or click Save.
- Use `list-calendar-tasks` and `manage-calendar-task` for personal tasks.
- Use `navigate({ customView: { title, sections: [{ label, itemIds }] } })` to highlight exact IDs from `list-events`, linking `openUrl` and `items[].url`.

## Week, Booking, and Focus Blocks

- Use `visibleWeekDigest` for this week when `containsToday` is true (applying pending/unsaved changes); otherwise call `list-events({ format: "summary" })`. Pair `navigate({ intent: "open", date, calendarViewMode })` with reads when asked to show a day or week.
- A booking request without a clock time opens an unsaved draft via `navigate` `draft` (30 min default, slot from `suggest-meeting-times`/`list-events`). Resolve guest emails via `search-contacts` then `crm-2` via `call-agent`; never guess an email. Call `create-event` only when the user gave the clock time (`timeSource: "user"`), never reusing a time from an open draft or prior event.
- When the user asks to block focus time in freed intervals from an earlier move/delete, call `create-event` once per freed interval in the same turn with `timeSource: "user"` (default title "Focus block", no `eventType` on local calendars), skipping all-day, declined, or occupied slots.
