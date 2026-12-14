# Store website rollout

Set `VITE_STORE_SITE=true` in the docs build environment and rebuild to switch both `/` and `/apps` to the Store experience and enable `/apps/store/:slug`. For local development, restart Vite after changing the variable.

Unset the variable or set it to `false` and rebuild to restore the framework homepage and template directory. Store detail URLs, `/framework/`, `/docs/desktop/` and `/docs/mods/` then return 404. Existing template URLs remain available in either mode.

With the flag enabled, the desktop and mobile headers start with Apps, Download, Framework and Docs. Framework reuses the original homepage. Docs opens the desktop Apps guide. The Mods guide covers reviewing, previewing, keeping and rolling back a change. The Framework tab keeps the original docs sidebar and all existing URLs, including `/docs/` for Getting Started. The same routes work with locale prefixes.
