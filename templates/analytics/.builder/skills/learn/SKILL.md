---
name: learn
description: >
  Save key learnings from the current chat to the user's personal memory with save-memory.
  Use this skill when the user types "/learn", asks to remember or save a learning, or corrects you and wants that kept.
---

# Learn Skill

Learnings are stored as personal memory: an index at `memory/MEMORY.md` plus one `memory/<name>.md` file per entry. Use `save-memory` and `delete-memory`. This personal skill does not write to `docs/learnings.md` or shared memory.

## When to Use

- User types `/learn` in chat
- User asks to "save this as a learning", "remember this", or similar
- User corrects you and wants that correction kept for future sessions

## How It Works

1. Check the memory index (`memory/MEMORY.md`) for an entry that already covers the learning. If one exists, read that entry in full and merge the new point into it, reusing its name so `save-memory` updates it instead of duplicating it. Any new fact or detail you infer and add to the existing entry needs confirmation (see Save Rules).
2. Review the thread for corrections, preferences, data mappings, workflow insights, and gotchas.
3. Decide, for each learning, whether it needs confirmation (see Save Rules).
4. Save with `save-memory`.
5. Confirm what was saved.

## Save Rules

- **Save without another prompt** only when the user explicitly asks you to save or remember that specific item, when the user gives a direct correction and you save it as they stated it (do not generalize beyond it), or a metric definition that the user already confirmed in this conversation. Typing `/learn` by itself does not approve inferred facts.
- **Confirm first** when you inferred a new fact the user did not state, including any inferred detail you would add to an existing entry, even during `/learn`. Show the exact proposed name, description, and content, state that the destination is the user's personal memory, and wait for an affirmative reply before calling `save-memory`. A silent turn or a change of topic is not confirmation.
- **Never save organization-chat content to personal memory.** If the current thread belongs to an organization, do not save its content as personal memory, even when the user asks. Say that it stays out of personal memory.

## Saving

Call `save-memory` with:

- `--name`: short kebab-case name, e.g. `customer-data-example-corp`
- `--type`: one of `user`, `feedback`, `project`, `reference`
- `--description`: one-line summary used in the index
- `--content`: the actionable point, plus why it matters
- `--scope personal`

## Automatic Capture

Analytics also runs automatic capture in the background after a conversation goes idle. It saves explicit user guidance and metric definitions the user already confirmed, writes only to personal memory, and skips organization conversations. Automatic entries are reviewed and deleted the same way as any other entry.

## Review and Delete

- Review the index: `resources` with `action: "read"` and `path: "memory/MEMORY.md"`.
- Read one entry in full: `resources` with `action: "read"` and `path: "memory/<name>.md"`.
- Delete an entry: `delete-memory --name <name>`. This removes the entry file and its index row. Delete only when the user asks.

## What to Extract

When reviewing a thread, focus on:

| Signal                   | Example                                                     |
| ------------------------ | ----------------------------------------------------------- |
| **User corrections**     | "No, that metric should use `signup` not `sign_up`"         |
| **Data source mappings** | "Example Corp org IDs are X, Y, Z"                          |
| **Query patterns**       | "Always join on `dim_customers` for customer lookups"       |
| **Preferences**          | "I prefer stacked bar charts for per-user breakdowns"       |
| **Gotchas**              | "The `data` column is JSON — use `JSON_VALUE()` to extract" |
| **Workflow insights**    | "Check Grafana before looking at code for incidents"        |

**Skip** obvious or trivial observations. Each learning should be actionable: what to do, what not to do, and why.

## Example Flow

User types `/learn`. Agent responds:

1. Reads `memory/MEMORY.md` and scans the thread for corrections and insights.
2. Saves the explicit corrections directly with `save-memory --scope personal`.
3. Proposes the inferred fact and waits:
   > I inferred this fact from the thread, so I need your confirmation before saving. Proposed entry:
   >
   > - **Name:** `stacked-bar-per-user-breakdowns`
   > - **Type:** user
   > - **Description:** Preferred chart type for per-user breakdowns
   > - **Content:** I prefer stacked bar charts for per-user breakdowns.
   > - **Destination:** your personal memory
   >
   > Reply yes to save it to your personal memory.
4. After confirmation, summarizes what was saved:
   > Saved 2 entries to your personal memory:
   >
   > - **stacked-bar-per-user-breakdowns** (user): I prefer stacked bar charts for per-user breakdowns
   > - **dark-theme-charts** (user): Use dark theme for all exported charts

## Gotchas

- Keep each entry concise: one actionable point.
- Prefer a descriptive `--name` so the entry is easy to find and delete later.
