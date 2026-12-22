# Super Productivity source

Super Productivity in the Store is an unofficial local build of the open-source
[Super Productivity](https://github.com/super-productivity/super-productivity)
task manager and daily planner. It is not made, endorsed or supported by its
author or maintainers. "Super Productivity" is the name of that project and is
used here only to identify the software.

Super Productivity is licensed under the MIT License (the `LICENSE` file in this
folder). The base compatibility patch and reviewed mods in this folder are
licensed under the MIT License as well.

- Upstream app: https://github.com/super-productivity/super-productivity
- Pinned release: `v20.3.2`
- Pinned revision: `6b023e11b87c2e5087950ac203eea941e4d79ade`
- Base patch: `001-local.patch`
- Reviewed mods (under each package directory):
  - `Quick capture` (`super-productivity-quick-capture/changes.patch`) adds one-line task entry with scheduling, project matching, estimates and Undo.
  - `Today three` (`super-productivity-focus3/changes.patch`): pins up to 3 Today tasks with a collapsible queue while keeping urgent and deadline items visible.
  - `Reschedule overdue tasks` (`super-productivity-freshstart/changes.patch`): adds explicit selection and one-click rescheduling with Undo for soft-planned overdue tasks while leaving hard deadlines, scheduled times, reminders and repeat rules untouched.

Agent-Native does not redistribute a prebuilt Super Productivity binary. Get
fetches the pinned upstream revision, applies `001-local.patch`, builds the
local Angular web app on your computer and keeps the editable source checkout on
disk so you can add, remove or roll back mods without losing your local tasks.

## What `001-local.patch` changes

- Removes the `<base href="./" />` tag so the local build runs cleanly under
  Agent-Native's `base-uri 'none'` Content Security Policy.
- Replaces `new Function(...)` in the browser compatibility check and string
  Formly expressions in settings forms with plain JavaScript functions so the
  app runs under strict `script-src` without `'unsafe-eval'`.
- Skips service-worker registration on local `*.artcraft.invalid` origins so
  mod builds and rollbacks take effect immediately on reload.
