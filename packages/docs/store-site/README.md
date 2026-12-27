# Store website

The Store is the default in production and development. Share `/`, `/apps/`, `/apps/mods/` or a direct link such as `/apps/store/figcraft/`. Older links containing `?preview=store` still work.

The desktop and mobile headers start with Apps, Download, Framework and Docs. Framework reuses the original homepage. Docs opens the desktop Apps guide. The Mods guide covers reviewing, previewing, keeping and rolling back a change. The Framework tab keeps the original docs sidebar and all existing URLs, including `/docs/` for Getting Started. The same routes work with locale prefixes.

For a rollback, set `VITE_STORE_SITE=false` and rebuild. The framework homepage and template directory return at `/` and `/apps/`. Store details and `/framework/` then require `?preview=store`. Remove the override and rebuild to restore the Store for everyone.

## Community mods

Official mods are the static catalog in `mods/`. Community mods load in the browser from the Labs review service at `https://labs.agent-native.com/dispatch/_agent-native/community-mod-review` (override with `VITE_COMMUNITY_MODS_URL`). `GET` returns `{mods}` where each item nests the submitted package and listing: `{id, mod, listing, repo, revision, path?, checks, installable}`. `path` is the canonical `mods/<slug>` location in the author's repository when bound; source links preserve it as `github.com/<repo>/tree/<revision>/<path>`. Creator credit comes from `mod.author`, falling back to the repository owner.

Only items with `checks.basic === "passed"`, no failed AI scan, and a supported host app are listed, searchable, or linked for install. The feed currently sends `installable: false` for every revision, so the website shows checks, the host warning, sharing, and Report without offering installation until a combination is proven. Featuring on Discover is curated separately (`featuredCommunityIds` in `store-community-mods.ts`, or an explicit `listing.extras.featured === "true"`).

Reports post to the same base with `/report` appended, as JSON `{id, revision, reason}` with no credentials attached. A failed fetch shows an error state; official mods keep working and no placeholder listings are invented.
