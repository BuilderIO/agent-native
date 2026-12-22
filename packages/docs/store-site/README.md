# Store website

The Store is the default in production and development. Share `/`, `/apps/`, `/apps/?tab=mods` or a direct link such as `/apps/store/figcraft/`. Older links containing `?preview=store` still work.

The desktop and mobile headers start with Apps, Download, Framework and Docs. Framework reuses the original homepage. Docs opens the desktop Apps guide. The Mods guide covers reviewing, previewing, keeping and rolling back a change. The Framework tab keeps the original docs sidebar and all existing URLs, including `/docs/` for Getting Started. The same routes work with locale prefixes.

For a rollback, set `VITE_STORE_SITE=false` and rebuild. The framework homepage and template directory return at `/` and `/apps/`. Store details, `/framework/`, `/docs/desktop/` and `/docs/mods/` then require `?preview=store`. Remove the override and rebuild to restore the Store for everyone.
