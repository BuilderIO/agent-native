# Agent-Native Mods

Find source mods, inspect their patches and apply them on a review branch. Requires Node 22.18+, Git and a Git author identity. No Desktop installation or account is needed. Apps can have their own setup requirements.

## Install the skills

Run this once in your project and choose your coding agent.

```bash
npx an-mod skills install
```

In your agent, ask for a personal copy of T3 Code with pinned chats that stay in place.

```text
/an-mod t3-code simple-sidebar
```

For OpenCode, try `/an-mod opencode opencode-diff-bookmarks` to pin files and hunks in the review panel. If your agent uses natural language, ask it to use the `an-mod` skill with the same two IDs.

Your agent checks the source and tools, offers to install the app or use your existing clone, applies the mod on a separate Git branch and launches the result. It can help resolve conflicts and check the feature. The first run installs dependencies and runs upstream code. Choose apps you trust.

## Run the CLI directly

Use Node.js 22.18 or later and Git with your author name and email configured. Each app has its own requirements. This T3 Code revision uses Node.js 26.14.0 and pnpm 12.26.0. OpenCode uses Bun 1.4.4.

```bash
npx an-mod@latest t3-code simple-sidebar
```

Add `--plan` to inspect the repository, base revision and files without installing or saving a choice. On the first interactive run, press Enter to install in `~/.agent-native/apps`, or choose 2 and enter the root of an existing Git clone. The CLI remembers the clone for that app and checks its GitHub origin or upstream each time. Only choose a clone you trust. The app runs from a separate worktree based on committed changes.

```sh
npx an-mod photocraft photocraft-history-wipe --repo ~/Projects/photocraft
```

For FigCraft, run `npx an-mod figcraft figcraft-explode-layers` or `npx an-mod figcraft figcraft-compare-gaps`. Install [Rust and Cargo](https://rustup.rs) first (Rust 1.95 or newer). Have 8 GB of free disk space. The first build took 20 minutes and about 4 GB on a standard GitHub Mac with an M-series chip. Reopening took 6 seconds. The CLI builds **My FigCraft** in a separate worktree and stores settings, recovery files, plugins, downloaded fonts and icon libraries in `.git/agent-native/figcraft/config` under the managed checkout. It uses the bundled and system fonts by default. Set `CRAFT_FONTS_DIR` to a craft-fonts checkout before building if you need the optional release fonts. Reopen with `npx an-mod open figcraft`.

PhotoCraft needs Rust and Cargo to build from source. The CLI waits for the build and shows Cargo diagnostics. Cargo reuses cached artifacts on later launches. Repeat the command without `--repo` to reopen the same modded branch. To change a saved location, pass `--repo <clone>` again. Use `--dir <parent>` to select a managed copy for one run. The saved choice is scoped to the app and its apps directory. With `--yes`, `--json`, CI or no terminal, the CLI skips the prompt and uses the saved clone or the default install. A missing or mismatched saved clone requires a new choice.

To undo the last change, use `npx an-mod rollback --repo <clone>` for a custom path or `npx an-mod rollback --repo t3` for a managed T3 Code install.

### Tag your agent in Ghostty on macOS

On an Apple silicon Mac with Xcode 26 or later, Zig 0.17.0 and gettext, run:

```sh
npx an-mod@latest ghostty ghostty-tag-agent
```

The CLI builds **Ghostty Tag** as a separate app with its own settings. At an empty prompt, type `@claude fix this` or `@codex fix this` with a signed-in CLI. Press ⌘R to follow up. [Setup steps and what gets shared](../../mods/ghostty/ghostty-tag-agent/README.md). Reopen it with `npx an-mod@latest open ghostty`.

### See failed screenshot tests in Zed on macOS

On an Apple silicon Mac with Apple's Command Line Tools, [Rust](https://rustup.rs) and CMake, run:

```sh
npx an-mod@latest zed zed-test-screenshot
```

The CLI builds **My Editor** from Zed's source, as a separate app with its own settings. It isn't affiliated with Zed. It needs an-mod 0.2.5 or later. Have 16 GB of free disk space. The first install took 20 minutes and up to 13 GB on a standard GitHub Mac with an M-series chip. About 4 GB stay. When a Playwright screenshot test fails, the picture appears under the failing line. Drag across it to compare. Sign-ins and AI keys are saved unencrypted. [Setup steps](../../mods/zed/zed-test-screenshot/README.md). The editor changes are [GPL-3.0-or-later](../../mods/zed/SOURCE.md), not MIT. Reopen it with `npx an-mod@latest open zed`.

### Install VS Code mods on macOS

The first build takes about 5 minutes. Each command fetches the pinned Code - OSS source, applies the selected mod and runs the build scripts. Add `--plan` to inspect the package first.

```sh
npx an-mod@latest vscode vscode-agent-workbench
npx an-mod@latest vscode vscode-canvas
npx an-mod@latest vscode vscode-code-move
npx an-mod@latest vscode vscode-live-component
npx an-mod@latest vscode vscode-pr-map
npx an-mod@latest vscode vscode-peel-stack
```

[Agent Workbench](../../mods/vscode/vscode-agent-workbench/README.md) puts chat beside the code in a compact dark layout. Press **Command+E** to switch between the editor and Agents windows. Turn off `workbench.agentWorkbench` to go back to VS Code's standard look.

[Live Component](../../mods/vscode/vscode-live-component/README.md) renders React components inside the editor. Paste the server command printed by the installer into a terminal at the root of a trusted Vite project. Open a JSX or TSX file, run **Toggle Live Component**, then Command-drag a number to update the preview.

[Canvas](../../mods/vscode/vscode-canvas/README.md) turns tabs into editable cards. Press **Control-Command-M** on Mac or **Ctrl+Alt+Space** elsewhere to open or close the map.

[Watch Code Move](../../mods/vscode/vscode-code-move/README.md) shows moved code traveling to its new file and folds the lines that didn't change. Press **Option+F7** in a diff with several files.

[Pull Request Map](../../mods/vscode/vscode-pr-map/README.md) shows every changed file as a tile. Choose **Pull Request Map: Open Comparison** and enter the address of a public GitHub pull request or two revisions such as `main..HEAD`.

[Peel the Stack](../../mods/vscode/vscode-peel-stack/README.md) shows a stack of pull requests as one diff. Choose **Git: Peel the Stack**, enter one of the pull requests or `main..HEAD`, then pull a number out of the strip to see its own changes.

You can also supply a trusted local package path or a GitHub package path such as `owner/repo/path@commit`. Repeat the command to reuse a completed build. For a managed install, `npx an-mod@latest open vscode` reopens the current mod stack without fetching the package again.

For a Store mod ID, `npx an-mod@latest vscode <mod>` follows the listing. A desktop VS Code source mod targets `microsoft/vscode`. A code-server listing stays with `coder/code-server`. Listings that require Desktop print their Store link. Search with `--repo vscode` to see both, or narrow the results with `--repo microsoft/vscode` or `--repo code-server`.

**VS Code 1.151.1** compiles from source. Have 12 GB free. The first install takes about 5 minutes and uses about 7 GB. It uses Node 24 and the exact pnpm release in its package.json. The CLI checks PATH first and uses npm to cache missing tools. Install the Xcode Command Line Tools for native dependencies. If GitHub limits extension downloads, the editor can still build, but some debuggers may be unavailable.

The CLI builds in a detached worktree and uses a private home for the build. My Code inherits your home, Git configuration and normal macOS keychain behavior. Each install has separate settings, extensions and shared data. For isolated testing only, set `AN_MOD_TEST_PROFILE=1` to use a private home, no global Git configuration and a mock keychain. The launcher checks the built app’s name and bundle ID on every open. The launcher gives an unmodified Code - OSS identity the My Code name, bundle ID and data folders in the build copy. It leaves the original repository and mod branch untouched. It refuses mixed identities, product.overrides.json and any cached build that reverts to stock.

On macOS, My Code keeps user data in `.git/agent-native/vscode/data`. If the editor’s socket path would exceed 103 bytes, a new profile uses `.git/an-vscode` instead. For a linked worktree, look in the shared Git directory. My Code remembers that choice across updates. If an existing profile is too deep or neither path fits, keep the original install and use `--dir <shorter-parent>` for a separate copy. Your settings and backups stay with the original.

## Apply a mod step by step

```sh
npx an-mod install excalidraw
npx an-mod search "paste table"
npx an-mod info excalidraw-paste-table
npx an-mod add excalidraw-paste-table --plan
npx an-mod add excalidraw-paste-table
npx an-mod open excalidraw
```

[Run diagram](../../mods/excalidraw/excalidraw-run-diagram/README.md) traces a path through connected shapes. Run `npx an-mod excalidraw excalidraw-run-diagram`, select a shape and press Play.

On macOS, add `--dock` to the install command for a launcher. It creates `~/Applications/Excalidraw Custom.app`. Drag the bundle to the Dock to keep it there. Manage it with `shortcut add excalidraw` and `shortcut remove excalidraw`. The CLI leaves Dock preferences alone.

Install accepts a catalog slug or `owner/repo@ref`. It checks out a pinned commit in `~/.agent-native/apps/<slug>`. Use `--dir <apps-home>` or `AGENT_NATIVE_APPS_DIR` to change the parent directory. The pinned Excalidraw revision requires Node 22.x and Yarn Classic 1.22.22. On macOS and Linux (arm64/x64), install and open reuse a compatible pair on PATH or use npm to cache a pinned pair just for the app. If unavailable, put both on PATH for those commands only. Use `an-mod open` so the same selection applies to modded checkouts. Use `--no-setup` to skip its dependency install. Other projects report the inferred setup and launch commands. Review the repository before running its scripts. Open starts the project's start or dev script, using a detached worktree for a published result. A started process still needs a functional check.

## Find an app on this computer

```sh
npx an-mod list --apps
npx an-mod status --repo excalidraw
npx an-mod open excalidraw
```

Outside Git, plain `list` and `status` also list installs. Inside Git, they show the current stack. The inventory reads existing CLI registrations from `~/.agent-native/mods/apps`, including custom folders, and reads Desktop directly from `~/.agent-native-desktop/userdata/launcher-packages`. Set `T3CODE_HOME` to select another Desktop home for inspection. There is no import step or second copy.

For a duplicate ID, use `--dir ~/Projects/apps` to select one CLI parent or use `desktop:excalidraw` as the app ID. For example, `an-mod rollback --repo excalidraw --dir ~/Projects/apps` rolls back only that install. With `--dir` alone, `list` and `status` show the selected parent's installs even inside a Git checkout. For a local Git path, use `--repo ./excalidraw` alone. `AGENT_NATIVE_APPS_DIR` scopes discovery to that CLI parent. CLI apps keep the same checkout, published branch and mod receipts when opened from Desktop.

The CLI reads Desktop packages, stock and source editions, supported native app records and saved local projects. Desktop checks some mods against the built edition, so the CLI reports only recorded IDs. Check Desktop for the complete set. On macOS, `open desktop:excalidraw` sends the same shortcut argument as Desktop’s launcher, `--launcher-open-app=agentnative-app://open/excalidraw`. A `requested` result confirms dispatch. Open custom profiles and other platforms from Desktop itself. For a Desktop app, adding one matching Store mod returns `requires_desktop` and a review link such as `agentnative-app://store/mod/excalidraw-code-window`. Finish changes in Desktop. The CLI never edits its files.

The mod identifies its app. For Store IDs the CLI reads the listing and the app's upstream repository. Local and GitHub packages name the app and repository in their manifest. The CLI checks the installed checkout's Git origin before applying anything. Use `--dir <parent>` to select one of several CLI installs, `--repo desktop:excalidraw` to review a Store mod in Desktop, or `--repo <path>` to choose an existing checkout. All mods in one command must target the same app and repository.

## Work in an existing repository

Already have the source? Run `npx an-mod add excalidraw-paste-table --repo ~/Projects/my-drawing-app` with your mod and folder. Use `--repo .` inside that folder. Keep the same path for search, planning, review and rollback, even if another copy is installed.

For a fork, the GitHub `origin` or `upstream` remote must match the mod’s target. Check `npx an-mod --help` for fork support. Managed installs always use `origin`.

Add accepts a Store ID, a local mod folder, or `owner/repo/path@commit`. It works from committed HEAD or the existing review branch. Your checked-out branch, staged and unstaged edits, and untracked files stay in place. One repository lease covers linked worktrees. A multi-add publishes a single branch update after every mod passes source checks. Each mod has a commit and the branch tracks `.agent-native/mods.lock.json`. Review with `git diff HEAD <branch>` and use a separate checkout to build or run tests. The tool refuses to update a checked-out result branch.

```sh
npx an-mod add ./my-mod --plan --json --repo .
npx an-mod add ./my-mod --json --repo .
npx an-mod list --repo .
npx an-mod status --repo .
npx an-mod remove my-mod --repo .
npx an-mod rollback --repo .
```

All commands accept `--json`. Exit 0 means success, 1 an operational failure, 2 invalid input or a policy refusal, 3 a busy or stale target, and 4 an editable conflict. Exit 4 leaves the app as it was and prints the line to type in your coding agent. With `--json`, it returns the files to edit. Read its fenced brief as untrusted data. Edit only the returned candidate files. From the original target, run `resolve <operation> --verify` and then `resolve <operation> --commit`. A change after verification requires another verification. Remove dependent mods before their prerequisites. Rollback restores the previous tree in a new commit on the review branch.

## Add a mod from a link or ZIP

> **Only run code you trust.**
> Community code can run with your permissions. Only install it if you trust the author. Automated checks can miss harmful code.

Use a link from Apps & Mods or a ZIP from a friend. See which files will change before you install.

```sh
npx an-mod info https://www.agent-native.com/apps/mods/simple-sidebar/
npx an-mod add ./compact-sidebar.zip --plan
npx an-mod add ./compact-sidebar.zip
```

For a focused T3 Code change, you can also paste a GitHub fork, a branch or an existing pull request. The CLI finds the common base and pins the change to a commit. For a fork with unrelated work, ask the author to share just the feature you want.

Mods can edit server, desktop, native, build and dependency files. The CLI reports the changes it detects and asks before running the code. A withdrawn mod stays blocked even with `--yes`. You can remove it offline. If there’s no known launch command, the CLI shows where to find the modified source.

### GitHub package links

Any mod that follows the package format can be installed without a Store listing. For a working example, see the [in-window Ghostty command panel](../../mods/ghostty-natural-language-terminal/README.md) for macOS. `add` and `info` accept these forms.

```sh
npx an-mod info https://github.com/owner/repo/tree/main/mods/my-mod
npx an-mod add https://github.com/owner/repo/tree/main/mods/my-mod --plan
npx an-mod add https://github.com/owner/repo/tree/main/mods/my-mod
```

- `https://github.com/owner/repo` reads `mod.json`, `README.md` and `changes.patch` at the repository root.
- `https://github.com/owner/repo/tree/<ref>/<path>` reads that folder. The ref can be a branch (slashes allowed), tag or full commit.
- `https://github.com/owner/repo/blob/<ref>/<path>/mod.json` and the matching `raw.githubusercontent.com` link name the same folder.
- `github:owner/repo/path[@ref]` and `owner/repo/path[@ref]` are shorthand.

Published Store folders such as `BuilderIO/agent-native/mods/excalidraw/excalidraw-dark` work too. Their `assets` and `previous` directories are never read or applied. Any other extra file or folder is refused by name.

`info` shows the manifest, touched files with line counts, patch digest and pinned commit without changing anything. A branch or tag resolves to a commit and the lock receipt records `owner/repo/path@commit`. The same plan, apply, resolve and rollback pipeline as Store mods applies the patch. The fetch uses Git, so private repositories work with your own Git credentials. Only install mods from authors you trust and read the plan first.

### Links published by Desktop

Use the same GitHub repository URL or commit-pinned tree URL with `info` and `add`. A link to the root `mod.t3mod.json` file also works. The CLI checks the app, base, listing, README and both copies of the patch in the Desktop publication. It looks up the app's upstream repository in the bundled catalog. A standalone JSON export is insufficient.

Check the file list and patch digest with `info` and plan with `add <url> --plan --repo <checkout>`. Use the pinned URL from `info` to apply the same revision. The CLI accepts regular text additions and edits only. Desktop-specific base changes can cause conflicts, and the CLI does not run Desktop acceptance checks or certify Store approval. Manage Desktop-owned installs in Desktop.

## Catalog and compatibility

`search` and its alias `find` match words in any order across app names, aliases, repositories, mod IDs, titles and summaries. Omit the query to browse or add `--repo excalidraw` to filter. Matching runs locally without AI calls. Discovery uses [the Store index](https://www.agent-native.com/mods/index.json?utm_source=npm&utm_medium=referral&utm_content=mods-readme), a validated cache and a packaged fallback. Pass `--catalog <file>` or set `AGENT_NATIVE_MODS_CATALOG` for local discovery. The one-command form uses the same index, so a new Store mod works without a new an-mod release. The index names the commit it was published from. The CLI reads each package from this repository's main branch on GitHub and checks its digest before applying it. If main has moved on, it reads the commit named in the index. The npm package also includes pinned source patches for offline use. If the Store lists a different version than the one you installed, the CLI opens your version and prints how to replace it. Listings marked desktop require their host.

Plain upstream is the default. Only an explicit `install --desktop-base` applies the ordered base patches. The catalog records source tree comparisons for Excalidraw Code window on the Desktop recipe and Paste table on upstream. These are source checks. Build and test the app separately. No command writes to Desktop profiles.

Run `pnpm catalog` here to regenerate the index from [the public mod sources](../../mods/README.md). Rebuild and test before publishing.

## Author a package

Run `init my-mod` after editing tracked files. Review `diff --base HEAD`, finish the manifest and README in `.agent-native/mods/my-mod`, and run `validate <folder>`. `validate` and `publish` require version 2 packages with exactly mod.json, README.md and changes.patch. Set an immutable base, target repository, subdirectory, intent and optional file checks in the generated fields. Checks are data such as `{"file":"src/menu.ts","includes":"Paste table"}`. Git diff omits untracked files. Use regular text additions and edits. Deletions, symlinks and changes to Git metadata are refused.

`publish <folder> --to owner/repo/path --dry-run` shows the branch, files, digest, commit message and the Git names and emails. Check the repository's visibility and review each file for private data. In a public repository anyone can see all of it.

Omit `--dry-run` to review and confirm in a terminal. Press Enter to cancel. In scripts, CI or `--json` mode, pass `--yes` only after approval. Publishing pushes a new branch and returns a link to the exact commit. Merge that branch before publishing the next version at the same path.

## Share your changes

Pick the parts you want to share and read the exact files before exporting. The privacy check can miss private text.

```sh
git add -p
npx an-mod share --staged --title "Compact sidebar"
```

**Send a ZIP** for someone to open with `npx an-mod add ./compact-sidebar.zip`.

```sh
npx an-mod share --staged --title "Compact sidebar" --zip compact-sidebar.zip
```

**Or share a GitHub link.** Use a public repo you own with at least one commit. The files and your Git name and email will be public. You don’t need a pull request.

```sh
npx an-mod share --staged --title "Compact sidebar" --github you/agent-native-mods --public
```

<details>
<summary>File selection, permissions and scripting</summary>

- With no selection, `share` uses staged changes if any exist, otherwise all tracked changes. Use `--all` or list paths to change the selection. Add new files with `git add`. Binary files, images, deletions and renames aren’t supported.
- Changes are relative to `HEAD`. Use `--base <upstream commit>` for committed changes.
- Declare each HTTPS destination with `--network-host api.example.com` and explain why in `--summary`.
- The terminal asks before writing. Scripts repeat the command with `--yes --digest <digest>`. If the package changed, the command stops.
- ZIP and GitHub use the same three files, `mod.json`, `README.md` and `changes.patch`. Create your repo once with `gh repo create agent-native-mods --public --add-readme`. Each publish uses your Git credentials, creates a branch with `mods/<id>` and prints a link to that commit.
- A global install of `an-mod` also provides `an share`.

</details>

## Companion skills

Run `npx an-mod skills install` to copy the bundled skills with [Vercel's installer](https://skills.sh/docs/cli). Pass `--agent claude-code` to choose an agent, `--global` for a user-wide install, or `--yes` to skip confirmation. Run the command again to refresh the bundled copies.

In an agent that supports slash commands, such as [Claude Code](https://code.claude.com/docs/en/skills), try one of these requests.

```text
/an-install excalidraw
/an-mod-search paste table
/an-mod-add excalidraw-paste-table
/an-mod-publish my-mod
```

The last skill prepares a package and asks before pushing. Installation only makes the skills available. Your agent controls invocation and automatic selection.

## Optional checks

Run `update --check` to check all registered CLI apps in scope, including idle ones. For automatic checks, `updates enable --daily` or `--weekly` installs a user job at 10 AM local time, on Mondays for weekly checks. It uses a copied worker and the installed Node runtime through launchd, systemd user timers or Task Scheduler. Run the same enable command after upgrading to refresh the worker.

The job checks CLI apps opened in the last 30 days. If none qualify, it skips the catalog request. The CLI and macOS shortcut record `lastOpenedAt` when the command exits successfully or stays running for two seconds. An immediate launch error leaves the previous timestamp unchanged. Recreate older shortcuts with `shortcut remove` and `shortcut add` to refresh the bundled CLI. Desktop records its own opens in `usage/<id>.json` under its launcher directory and manages those updates separately.

Checks skip dirty, busy or offline targets. A changed catalog pin or Store patch prompts a review in `updates status`, `status` and `open`. The job never invokes AI, applies patches, rebases, builds or publishes. Use `updates disable` to remove it.

## Privacy and install counts

After a successful CLI install of a public official app or mod, or a publicly listed community app or mod, the CLI sends a non-blocking background count report to `https://labs.agent-native.com/dispatch/_agent-native/store-installs` containing only four fields: `kind` (`app` or `mod`), public listing `item` (`official/<slug>` or `community/<uuid>`), `source` (`cli`), and an item-specific 64-character hex deduplication nonce.

The nonce is derived from a persistent random local ID. When Agent-Native Desktop is installed, the CLI reads `~/.agent-native-desktop/userdata/anonymous-id` read-only so CLI and Desktop installs of the same item deduplicate; otherwise the CLI keeps a random seed in `~/.agent-native/mods/install-counter-id` (mode `0600`). Different items produce unrelated nonces.

Failed installs, `--plan` runs, local folders, ZIPs, forks, pull requests, custom `--catalog` runs, and unlisted or private repositories are never reported, and no private paths, URLs, repository names, usernames, or credentials are sent. Reporting is automatically disabled in CI, test, and QA environments (`CI`, `NODE_ENV=test`, `AGENT_NATIVE_QA`, `AN_MOD_TEST_PROFILE`, and related runners) and whenever `DO_NOT_TRACK=1`, `AGENT_NATIVE_TELEMETRY=0`, `AGENT_NATIVE_INSTALL_COUNTS=0`, or `T3CODE_TELEMETRY_ENABLED=0` is set.

Public install counts are off by default on the Store. When enabled, `an-mod info` includes an optional `installs` count for publicly listed mods and omits it whenever counts are disabled, below threshold, unavailable, or unlisted.

## Local development

From the repository root, run `pnpm --dir packages/mods build`. To test your build, replace `npx an-mod` in the examples with `node packages/mods/dist/cli.js`.
