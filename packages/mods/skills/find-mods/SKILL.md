---
name: find-mods
description: Search the Agent-Native Store and inspect source compatibility. Use when someone asks whether a mod exists, which mods fit an app, or what a mod changes.
---

Run `npx an-mod find "code window" --repo excalidraw --json` with the user's search and target. Omit the query to browse. A path can identify a checkout. Report when discovery used a cached or bundled catalog.

Inspect a match with `npx an-mod info excalidraw-code-window --json`. Describe the intent, target, pinned base and Store URL. A Desktop listing without a source package needs its host. Do not suggest installing it with Git. Source availability alone does not prove compatibility.

For a source package, run `npx an-mod add excalidraw-code-window --repo excalidraw --plan --json` if the target exists. Explain drift, files and checks. Code window was compared on the explicit Desktop base, Paste table on plain upstream. Never infer that another mod should be installed. Use apply-mod only when asked to make the change.

For a mod that is not in the Store, run `npx an-mod info <github-url> --json` on a GitHub URL the user gave. It reads the manifest, files and pinned commit and changes nothing. Use apply-mod to install it.
