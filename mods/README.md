# Agent-Native mods

Install the skills with `npx an-mod skills install`, then try `/an-mod t3-code simple-sidebar` or `/an-mod opencode opencode-diff-bookmarks`. See the [CLI reference and examples](../packages/mods/README.md) for direct use.

## Contribute a mod

Start from a fresh main checkout. Put a bundled package in `mods/<app>/<id>/` alongside its siblings. Include the manifest, instructions, patch and artwork. Keep the upstream attribution, license and base revision with the app. Preserve earlier revisions for upgrades and removal.

The [package reader and Desktop transaction](../packages/mods/desktop) validate packages and apply changes for the host. Update the source registry there for reviewed source mods. The [CLI](../packages/mods/src) manages independent checkouts and branch transactions. The [skill](../skills/an-mod/SKILL.md) uses that CLI.

From the repository root, regenerate the pins and index and check the changes.

```sh
node packages/mods/scripts/pinSourcePackages.ts
pnpm --filter @agent-native/mod catalog
pnpm --filter @agent-native/mod build
pnpm --filter @agent-native/mod test
```

Review the lock and index diffs. Test installation and removal against the pinned app. The website publishes the index a few minutes after merge, and the CLI reads it from there. A mod added for an app the CLI already supports needs no npm release. Include a changeset for `@agent-native/mod` and `an-mod` when the CLI, a native app pin or the offline copy changes.

To withdraw a mod, revert its merge. New installs stop once the website deploys, and installed copies stay in place.

A T3 mod can change `apps/web/src`, `apps/server/src` and `packages/*/src`. When it changes anything outside `apps/web`, the host also builds and runs that server. Database migrations and build files stay unchanged.

Desktop imports a pinned snapshot. After merge, update [Desktop's revision](https://github.com/BuilderIO/agent-native-desktop/tree/main/agent-native/mods) and run `node agent-native/sync-mods.ts` in that repo. Verify the host tests and packaged resources there.

## Optional Store video

Add `"video": "assets/demo.mp4"` to `mod.json` and put the clip beside the screenshots. Keep the still promo and screenshots for people who prefer less motion or data. Use one continuous 4 to 8 second take, up to 1280 × 800, 30 fps and 2 MiB. Show the whole app window for most of the clip. Start and end on the same full-window frame as the still. Keep a fixed scale unless the change is too small to see, in which case use one brief, smooth zoom and return to the full window. Play the action at normal speed. Check that it reads at about 280 pixels wide. Export a fast-start MP4 with a single H.264 video track (8-bit yuv420p) and no audio.

```sh
ffmpeg -i recording.mov -map 0:v:0 -t 6 -an -map_metadata -1 -vf "fps=24,scale=1280:800:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1" -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 21 -maxrate 1800k -bufsize 900k -movflags +faststart assets/demo.mp4
```

Run the pin and catalog commands above to refresh the package digest and public Store assets.

## Editor builds

[editor-builds.json](editor-builds.json) pins the upstream repository, version, commit and any shared fonts and translations for the patched web editors. The release script reads these same inputs for each editor. Keep the numbered patches beside the app's mods. When updating a pin, check the patches against that commit and test both a clean install and an existing project with mods. Keep the previous working edition until the replacement passes.

## Shared Desktop code

- [Embedded web app mods](../packages/mods/desktop/localWeb) contain guest scripts, styles and extension installers. Desktop supplies the app launcher and Electron lifecycle.
- [Store search and listings](../packages/mods/desktop/store) own the catalog metadata, ranking, aliases and runtime mod flags. The host supplies available apps and resolves translations. Keep names and summaries in direct `msg("…")` calls in [storeModListings.ts](../packages/mods/desktop/store/storeModListings.ts) so the host can extract the strings. Keep the public Store page list explicit. A pinned source package can be installed without a landing page.
- [Source package validation](../packages/mods/desktop/SourceModPackage.ts), [edit composition](../packages/mods/desktop/AdaptedMods.ts) and [transactions](../packages/mods/desktop/transaction.ts) use the host's app and path policies.
- [App routing](../packages/core/src/manifest/routing.ts) and [native capability declarations](../packages/core/src/app-config/native-capabilities.ts) live in core. The [browser control engine](../packages/browser-control-extension-core) accepts approved tab and origin grants from Desktop. Permission prompts, grants, profile state and OS access stay in the host.

## Publish a Store listing

Start with [Mod listings](../packages/docs/.agents/skills/store-editorial/SKILL.md#mod-listings) for card copy, the full description and gallery. The website uses separate fields for the summary and the opened page.

For a public app, add the mod to `packages/docs/app/components/store-site/store-mods-data.ts` and include its localized name, summary and guide in the docs catalogs. Use the same recognizable icon and preview as Desktop. Show the feature in the app, check that the controls read at card size and remove private details. Check the app’s Mods tab, site search, Desktop search and the share card. Catalog generation checks for a listing, icon and preview before a new source mod ships.
