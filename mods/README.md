# Agent-Native mods

Install the skill with `npx skills add BuilderIO/agent-native@an-mod`, then try `/an-mod t3-code simple-sidebar` or `/an-mod opencode opencode-diff-bookmarks`. See the [CLI reference and examples](../packages/mods/README.md) for direct use.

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

Review the lock and index diffs. Test installation and removal against the pinned app. Include a changeset for `@agent-native/mod` and `an-mod` when the shipped catalog or CLI changes.

Desktop imports a pinned snapshot. After merge, update [Desktop's revision](https://github.com/BuilderIO/agent-native-desktop/tree/main/agent-native/mods) and run `node agent-native/sync-mods.ts` in that repo. Verify the host tests and packaged resources there.

## Shared Desktop code

- [Embedded web app mods](../packages/mods/desktop/localWeb) contain guest scripts, styles and extension installers. Desktop supplies the app launcher and Electron lifecycle.
- [Store search and listings](../packages/mods/desktop/store) own the catalog metadata, ranking, aliases and runtime mod flags. The host supplies available apps and resolves translations. Keep names and summaries in direct `msg("…")` calls in [storeModListings.ts](../packages/mods/desktop/store/storeModListings.ts) so the host can extract the strings. Keep the public Store page list explicit. A pinned source package can be installed without a landing page.
- [Source package validation](../packages/mods/desktop/SourceModPackage.ts), [edit composition](../packages/mods/desktop/AdaptedMods.ts) and [transactions](../packages/mods/desktop/transaction.ts) use the host's app and path policies.
- [App routing](../packages/core/src/manifest/routing.ts) and [native capability declarations](../packages/core/src/app-config/native-capabilities.ts) live in core. The [browser control engine](../packages/browser-control-extension-core) accepts approved tab and origin grants from Desktop. Permission prompts, grants, profile state and OS access stay in the host.
