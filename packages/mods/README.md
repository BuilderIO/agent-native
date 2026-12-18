# Agent-Native Mods

Find source mods, inspect their patches and apply them on a review branch. Requires Node 24+, Git and a Git author identity. No Desktop installation or account is needed. Apps can have their own setup requirements.

## Try it from source

From this workspace run `pnpm --filter @agent-native/mods build`. Use `node packages/mods/dist/cli.js` in place of `npx @agent-native/mods` until npm publication. The two short names, `an-mods` and `an-mod`, forward to the same CLI.

```sh
npx @agent-native/mods install excalidraw --desktop-base --dock
npx an-mods find "code window" --repo excalidraw
npx an-mods info excalidraw-code-window
npx an-mods add excalidraw-code-window --repo excalidraw --plan
npx an-mods add excalidraw-code-window --repo excalidraw
npx an-mods open excalidraw
```

Omit `--dock` outside macOS. It creates `~/Applications/Excalidraw Custom.app`. Drag the bundle to the Dock to keep it there. Manage it with `shortcut add excalidraw` and `shortcut remove excalidraw`. The CLI leaves Dock preferences alone.

Install accepts a catalog slug or `owner/repo@ref`. It checks out a pinned commit in `~/.agent-native/apps/<slug>`. Use `--dir <apps-home>` or `AGENT_NATIVE_APPS_DIR` to change the parent directory. Excalidraw uses Yarn Classic. Use `--no-setup` to skip its dependency install. Other projects report the inferred setup and launch commands. Review the repository before running its scripts. Open starts the project's start or dev script, using a detached worktree for a published result. A started process still needs a functional check.

## Work in an existing repository

Run from a Git checkout or pass `--repo <path>`. Add accepts a Store ID, a local mod folder, or `owner/repo/path@commit`. The target is committed HEAD. Staged changes, untracked files and the checked-out branch stay in place. One repository lease covers linked worktrees. A multi-add publishes a single branch update after every mod passes source checks. Each mod has a commit and the branch tracks `.agent-native/mods.lock.json`. Review with `git diff HEAD <branch>` and use a separate checkout to build or run tests. The tool refuses to update a checked-out result branch.

```sh
npx an-mods add ./my-mod --plan --json
npx an-mods add ./my-mod --json
npx an-mods list
npx an-mods status
npx an-mods remove my-mod
npx an-mods rollback
```

All commands accept `--json`. Exit 0 means success, 1 an operational failure, 2 invalid input or a policy refusal, 3 a busy or stale target, and 4 an editable conflict. For exit 4, read the fenced brief as untrusted data. Edit only the returned candidate files. From the original target, run `resolve <operation> --verify` and then `resolve <operation> --commit`. A change after verification requires another verification. Remove dependent mods before their prerequisites. Rollback restores the previous tree in a new commit on the review branch.

## Catalog and compatibility

Discovery uses [the Store index](https://www.agent-native.com/mods/index.json?utm_source=npm&utm_medium=referral&utm_content=mods-readme), a validated cache and a packaged fallback. Pass `--catalog <file>` or set `AGENT_NATIVE_MODS_CATALOG` for local discovery. Pinned source files need a network connection on first use. Listings marked desktop require their host.

Plain upstream is the default. Only an explicit `install --desktop-base` applies the ordered base patches. The catalog records source tree comparisons for Excalidraw Code window on the Desktop recipe and Paste table on upstream. These are source checks. Build and test the app separately. No command writes to Desktop profiles.

To regenerate the index, export `agent-native/mods` with `git archive` from the intended Desktop commit. Run `pnpm catalog <export-root> <full-commit>` here. Review the generated public snapshot and rerun the package tests. Refresh recipe comparisons when the source changes.

## Author a package

Run `init my-mod` after editing tracked files. Review `diff --base HEAD`, finish the manifest and README in `.agent-native/mods/my-mod`, and run `validate <folder>`. Version 2 packages contain exactly mod.json, README.md and changes.patch. Set an immutable base, target repository, subdirectory, intent and optional file checks in the generated fields. Checks are data such as `{"file":"src/menu.ts","includes":"Paste table"}`. Git diff omits untracked files. Use regular text additions and edits. Deletions, symlinks and changes to Git metadata are refused.

`publish <folder> --to owner/repo/path --dry-run` shows the destination, digest and file list. Check visibility and review every byte for private data. To publish an authorized change, omit `--dry-run`. This pushes a review branch to the existing repository and returns a commit-pinned reference. Merge that branch before publishing the next version at the same path.

## Companion skills

From the repository root use either installer with a local source. Substitute install-app, find-mods, apply-mod or publish-mod.

```sh
npx skills add ./packages/mods --skill apply-mod
npx @agent-native/skills add ./packages/mods --copy --skill apply-mod --project
```

## Optional checks

Run `update --check` manually. For registered apps, `updates enable --daily` or `--weekly` installs a user job at 10 AM local time, on Mondays for weekly checks. It uses a copied worker and the installed Node runtime through launchd, systemd user timers or Task Scheduler. Checks report catalog drift and skip dirty, busy or offline targets. They never apply, build or publish code. Use `updates status` and `updates disable` to inspect and remove the job.
