---
"@agent-native/core": patch
---

Opening an app from an outside agent no longer reads as if the app were on screen. The result says when the client cannot display apps, how to open the link, and to give the user the link when that fails. The `an` skill now covers reading mail and calendar, picks a panel, a browser tool or a link in the reply by what the host has, finds app actions with `list_app_actions`, and also installs as `/agent-native`. Links offered to agents must be http or https, and their Markdown is escaped.
