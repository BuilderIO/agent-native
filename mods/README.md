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
