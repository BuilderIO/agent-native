# Restoring links in Zen

We ran the [Archive idle tabs script](https://github.com/BuilderIO/agent-native/blob/b9c412b8fc27a7732cca5314ac5f607281feb174/mods/browser-tools/organize.js) on December 20, 2026 with nine simulated tabs. The script ran unchanged in jsdom. We supplied a fixed clock, in-memory storage and synthetic tab API responses. No Zen profile or live website was involved.

## Which tabs appeared?

We opened a simulated manual at #intro and supplied a second tab at #appendix in the same container. The Duplicates filter selected the second tab. A copy in another container, a route beginning with #/ and a different query string stayed out of that list.

At the default 24-hour threshold, the Idle filter selected a tab exactly one day old. A tab just under a day old, a pinned tab and a tab playing audio stayed out. Choosing Archive & Close under Duplicates saved the full #appendix link before closing that tab. The idle-only tab stayed open.

## What did Restore request?

We checked the individual Restore action in Local Archive three ways.

- With the original container available, the mod requested the full link in a new background tab in that container.
- When the browser rejected the container request, the mod retried with just the link and the background-tab setting. Check the signed-in account before working in that tab.
- When both requests failed, the link stayed in Local Archive for another attempt.

These checks cover the mod’s choices and requests. They do not establish which account a site will use or whether it can recover unsaved changes.
