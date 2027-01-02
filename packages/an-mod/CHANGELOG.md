# an-mod

## 0.2.12

### Patch Changes

- 494d504: Add Foyer for T3 Code, with a customizable home screen, a canvas for agent threads and live file activity. Install Foyer Fleet or Live Activity separately to keep the standard home screen.
- Release all public npm packages with a patch version bump.
- b351bfb: Update the bundled PhotoCraft Turbo mod to speed up transforms, filters, brush strokes, compositing and exports. Keep the previous patch available for upgrades and removal.
- c9e3714: Update the bundled PhotoCraft Turbo listing to cover layered PSD import, compositing, PNG export and bicubic resizing.
- Updated dependencies [494d504]
- Updated dependencies
- Updated dependencies [b351bfb]
- Updated dependencies [c9e3714]
  - @agent-native/mod@0.2.12

## 0.2.11

### Patch Changes

- 15dadb0: Update Anarlog for Apple silicon to 2.0.23. Opening a meeting link no longer starts recording. Click Record after joining and Stop when you finish.
- 9228888: Show Thread Notifications, PDF page order, Darkroom theme and Clean cutout in the Store. Check that source mods for public apps have listings, icons and preview images when generating the catalog.
- 3686a69: Link Thread Compaction Mode to its T3 Code Store page and include it in the shared mod order.
- Release all public npm packages with a patch version bump.
- e116656: Add PhotoCraft Turbo to the offline catalog for faster PSD import, PNG export and bicubic resizing.
- Updated dependencies [15dadb0]
- Updated dependencies [9228888]
- Updated dependencies [3686a69]
- Updated dependencies
- Updated dependencies [e116656]
  - @agent-native/mod@0.2.11

## 0.2.10

### Patch Changes

- Release all public npm packages with a patch version bump.
- eb44041: Clear PhotoCraft's pending save status in standalone browsers, which cannot confirm downloads, while keeping the document marked unsaved. Surface host download-start failures instead of falling back to an unconfirmed browser download, and reject duplicate pending saves.
- 7bfd954: Make the first-run choice between a new local copy and an existing clone clearer. Respect explicit --repo paths in interactive terminals. Simplify the T3 Loop note editor.
- 88826a9: Make the T3 Loop note header button a single repeat icon with accessible label and tooltip, and update Thread Compaction Mode Store listing artwork with the official T3 icon and dark four-option Compaction menu screenshot.
- 2afe610: Extend the T3 `thread-compaction` mod (v4) with opt-in `Loop` mode alongside unchanged `Standard`, `Eager`, and `Stateless`: starts each new turn in a fresh provider session while preserving the single T3 transcript and normal provider caching, automatically loads a bounded replace-only per-thread Markdown note as passive data (no auto-summary), exposes `loopNote` and `expectedLoopNoteRevision` via `t3_thread_configure` and `t3_thread_launch`, and adds a native Loop note indicator and edit/clear dialog in the thread header, context menus, and Usage drilldown.
- Updated dependencies [e9f593d]
- Updated dependencies [da018c8]
- Updated dependencies
- Updated dependencies [eb44041]
- Updated dependencies [7bfd954]
- Updated dependencies [2b13bc6]
- Updated dependencies [88826a9]
- Updated dependencies [2afe610]
  - @agent-native/mod@0.2.10

## 0.2.9

### Patch Changes

- dcf6b0e: Raise eager compaction thresholds in the bundled T3 Thread Compaction Mode mod so retained context is less likely to trigger another compaction immediately.
- Release all public npm packages with a patch version bump.
- 5122027: Add DbGate mods that confirm unfiltered writes and explain a query plan.
- 02b6107: Extend the T3 `thread-compaction` mod with a native right-click and header compaction mode menu (`Standard`, `Eager`, `Stateless`) plus a `Usage` -> `Threads` per-thread input/cache drilldown with on-demand repeater scanning, memory-implication confirmation, manual apply, and immediate undo.
- Updated dependencies [725f7d8]
- Updated dependencies [5281979]
- Updated dependencies [dcf6b0e]
- Updated dependencies [18fe77a]
- Updated dependencies [b449d30]
- Updated dependencies [a05b6ff]
- Updated dependencies
- Updated dependencies [5122027]
- Updated dependencies [93b9afc]
- Updated dependencies [2d00f1c]
- Updated dependencies [bfee5a1]
- Updated dependencies [c3065f6]
- Updated dependencies [02b6107]
  - @agent-native/mod@0.2.9

## 0.2.8

### Patch Changes

- eb37c6a: Ask people to quit and reopen My Code when their profile is already in use. Report a background launch only while its process is still running.
- 2cda14b: Update Compositor to 2.2.1 for Apple silicon Macs running macOS 26 or later. Keep a copy of your project before saving it in 2.2.1 because 1.9.5 cannot open the new format.
- Release all public npm packages with a patch version bump.
- Updated dependencies [eb37c6a]
- Updated dependencies [0cd1bd7]
- Updated dependencies [2cda14b]
- Updated dependencies [4739539]
- Updated dependencies [ac1f666]
- Updated dependencies [56cadf0]
- Updated dependencies
- Updated dependencies [e9ce520]
- Updated dependencies [7f06441]
- Updated dependencies [ed628bb]
- Updated dependencies [a902f6b]
- Updated dependencies [a62a715]
- Updated dependencies [6dc8ca3]
  - @agent-native/mod@0.2.8

## 0.2.7

### Patch Changes

- f6ec4ef: Add an isolated Anarlog profile and search entries for its two Markdown review tools.
- 0f18bab: Find, publish and report community apps and install changes to native, server and web source from public GitHub repositories.
- 11d41bb: Check for Rust 1.95 or later and Cargo before installing or opening FigCraft and PhotoCraft. Plans report missing tools. Install the tools and repeat the command to resume an existing installation.
- c391496: List Handy and its Spoken formatting and Voice snippets tools in Store search.
- 2bb19b3: Pin Handy 0.10.3 for Apple silicon and add local formatting and snippet helpers for selected transcript text.
- 8167ae0: Prepare a pinned installer for Hex dictation on Apple silicon with separate settings, speech models and local controls.
- d0c998a: List Hex and its Batch transcription and Vocabulary from writing tools in Store search.
- Release all public npm packages with a patch version bump.
- 1f668a0: Add Meetily Community and its Correct transcript and Label speakers tools to Store search.
- 642c1ef: Keep shared deletions intact when removing a mod, verify adapted updates against the exact source, and ignore stale sibling patches.
- 1f668a0: Add OpenWhispr, Fix transcript terms and Check captions to Store search.
- dde557d: Add Clean cutout for PhotoCraft Web. Use the Mac’s subject detection for Remove Background and Select Subject when available. When the Mac finds no subject, PhotoCraft’s normal cutout runs instead.
- 129b440: Move build copies that nothing uses to the Trash when the last mod is removed, and say that the app itself stays installed. A copy that is running, changed or uncertain stays where it is.
- c3bbc35: Include optional AI Fill in the PhotoCraft web build. Agent-Native can turn it on without installing a compiler or rebuilding the editor.

  Keep FigCraft assistant replies and follow-up questions in the original comment pin. Stop ignores late answers, and pinned reads include opaque solid fills when available.

- db68e67: Share selected Git changes as a ZIP or GitHub link. Open Store links, check community changes before running them, and edit installed source in a visible folder.
- 89ac240: Render the SVG-Edit Select matching paint main-menu label via elix-menu-item so it survives dynamic mount upgrade
- Updated dependencies [f6ec4ef]
- Updated dependencies [0f18bab]
- Updated dependencies [11d41bb]
- Updated dependencies [c391496]
- Updated dependencies [2bb19b3]
- Updated dependencies [8167ae0]
- Updated dependencies [d0c998a]
- Updated dependencies
- Updated dependencies [1f668a0]
- Updated dependencies [642c1ef]
- Updated dependencies [1f668a0]
- Updated dependencies [dde557d]
- Updated dependencies [129b440]
- Updated dependencies [c3bbc35]
- Updated dependencies [db68e67]
- Updated dependencies [89ac240]
  - @agent-native/mod@0.2.7

## 0.2.6

### Patch Changes

- a08bc09: Ask before the agent's file changes are undone in Agent Workbench for VS Code, and show which files would change.
- 5956aee: Say what nine Desktop Store mods do in the same plain words as the website
- 7397787: Keep a mod from changing a similar copy in an unsaved file. Check each block separately and count copies inside comments, strings and nested code.
- 17041d3: Keep LightCraft export results and error messages readable in both light and dark themes.
- Release all public npm packages with a patch version bump.
- d111133: Removing or updating a mod only touches the mod's own lines. When it isn't clear which ones those are, nothing changes and the app says so.
- abc53a2: Use a shorter user data path for new My Code profiles when the usual macOS socket path is too long. Keep existing settings and backups in place.
- 1451110: Keep the first letters typed immediately after clicking into text in NoteCraft on the web.
- e3cd094: NoteCraft stays open when you search all pages and keeps the last letter you typed when you click away.
- 9890c85: Stop NoteCraft on the web from crashing when pasting text or pictures.
- 878a5cc: Add Keep the warp for PhotoCraft. Replace the picture in a warped smart object and keep the bend.
- fe23bc7: Move OpenPencil's Remap fonts to the top of the Text menu so it installs together with Stress test text.
- df77ed4: Make Tag your agent for Ghostty and Screenshot under the test for Zed findable by what they do
- 5723635: A new mod for reading large diffs in VS Code on a Mac. `npx an-mod vscode vscode-code-move` shows where moved code went and folds its unchanged lines.
- c2f41c8: Add Peel the Stack for VS Code on macOS. Review a stack of pull requests or local commits as one diff, then inspect each step separately.
- 9904c8a: Add Pull Request Map for VS Code on macOS. Run `npx an-mod vscode vscode-pr-map` to see changed files by folder and open their diffs.
- a7688a7: Run `npx an-mod@latest zed zed-test-screenshot` on an Apple silicon Mac to build My Editor from Zed's source. When a Playwright screenshot test fails, compare the expected and actual page right under the failing line.
- Updated dependencies [a08bc09]
- Updated dependencies [3082209]
- Updated dependencies [5956aee]
- Updated dependencies [7397787]
- Updated dependencies [17041d3]
- Updated dependencies
- Updated dependencies [d111133]
- Updated dependencies [abc53a2]
- Updated dependencies [1451110]
- Updated dependencies [e3cd094]
- Updated dependencies [9890c85]
- Updated dependencies [878a5cc]
- Updated dependencies [fe23bc7]
- Updated dependencies [df77ed4]
- Updated dependencies [5723635]
- Updated dependencies [c2f41c8]
- Updated dependencies [9904c8a]
- Updated dependencies [a7688a7]
  - @agent-native/mod@0.2.6

## 0.2.5

### Patch Changes

- c586e81: Show a full household budget in the Actual Budget mod previews.
- d384b48: Show a new clip of the Agents window for the `vscode-agent-workbench` mod.
- c1966f3: Bring back the permission and agent mode buttons and the box for editing earlier messages in Agent Workbench for VS Code.
- 63f9cbf: When a mod doesn't fit your copy, say that nothing changed and what to type in your coding agent
- e9c2c2d: Fix the preset row layout, singular wording, and marked row in the FigCraft Check tap zones mod.
- 8f40488: Move the LightCraft mods Focus peaking, Blink compare and Darkroom theme to LightCraft 0.23.0. Raw photos no longer stop the editor there.
- Release all public npm packages with a patch version bump.
- 915a248: Say what six Store mods do in plainer words
- 1303748: Install VS Code mods without downloading over 250 MB of test browsers. Installs no longer fail where that download is refused.
- Updated dependencies [c586e81]
- Updated dependencies [d384b48]
- Updated dependencies [c1966f3]
- Updated dependencies [63f9cbf]
- Updated dependencies [e9c2c2d]
- Updated dependencies [8f40488]
- Updated dependencies
- Updated dependencies [915a248]
- Updated dependencies [1303748]
  - @agent-native/mod@0.2.5

## 0.2.4

### Patch Changes

- 8d0be81: Adding a mod by GitHub folder or URL now works with published Store mod folders, including their assets and previous directories.
- f73a54c: Describe Crop freely for any photo, not only portraits
- 4183e0e: Fix Fixed Dark Mode's color picker for short hex codes, hex with alpha and color names
- 3e8a571: Let the `excalidraw-run-diagram` mod work together with Select branch and Agent mentions.
- 4c81d9d: Fix the `figcraft-explode-layers` mod so Agent-Native Desktop can install it.
- b1c859c: Add Shift+U to `figcraft-explode-layers` for keyboard layouts where Shift+3 types a symbol with its own shortcut.
- 8028790: Run `npx an-mod@latest ghostty ghostty-tag-agent` on an Apple silicon Mac to build Ghostty Tag. Ask Claude or Codex about a terminal error, follow up with ⌘R and check the suggested command before you run it.
- Release all public npm packages with a patch version bump.
- 46b2717: Show real scores, recordings and icon sheets in MuseScore Studio, Audacity and VectorCraft mod previews.
- 996b1d7: Make the Run diagram and Darkroom theme mods findable by what they do
- 50ad4d5: Show the Canvas and Live Component mods for VS Code in motion with short clips and new Canvas pictures.
- Updated dependencies [8d0be81]
- Updated dependencies [f73a54c]
- Updated dependencies [4183e0e]
- Updated dependencies [50ad4d5]
- Updated dependencies [3e8a571]
- Updated dependencies [4c81d9d]
- Updated dependencies [b1c859c]
- Updated dependencies [8028790]
- Updated dependencies
- Updated dependencies [46b2717]
- Updated dependencies [04fbaa8]
- Updated dependencies [04fbaa8]
- Updated dependencies [04fbaa8]
- Updated dependencies [996b1d7]
- Updated dependencies [50ad4d5]
  - @agent-native/mod@0.2.4

## 0.2.3

### Patch Changes

- 7817b4f: Show where mods are saved after a commit and how to get back to them without losing work. Stop before opening an unmodified copy when its saved mods are inactive.
- ce8fbdb: Explain which Node.js version an-mod needs and which one is running. After installing Excalidraw without setup, suggest opening it with an-mod so it can provide Yarn.
- 0d255e9: Show the destination, files, commit message and Git names and emails before publishing a mod. Publishing now asks for confirmation. Scripts and JSON callers must pass `--yes` to push. Use `--dry-run` to review without pushing.
- 7e490cf: Keep photos in proportion when Crop freely is used with Resize on in Squoosh
- 30d6df6: Add Run diagram for Excalidraw. Select a shape and press Play to trace connected arrows, then reconnect an arrow and replay the route.
- f5163e9: Show the `figcraft-explode-layers` mod for FigCraft in motion with a short clip and new pictures.
- 95befe0: Add the `figcraft-explode-layers` source mod for FigCraft to the catalog (`npx an-mod@latest figcraft figcraft-explode-layers`).
- 9cc139c: Build and open FigCraft source mods with `npx an-mod figcraft figcraft-compare-gaps`. My FigCraft keeps preferences, recovery files and plugins separate from installed copies.
- 95befe0: Install Stress test text and Simulate colorblindness together in FigCraft in either order. If you have the original Stress test text mod, update it first.
- e3eeb50: Add the Darkroom theme mod for LightCraft
- Release all public npm packages with a patch version bump.
- 3577745: Install newly reviewed mods with one command as soon as the Store lists them, without waiting for a new an-mod release. An installed mod keeps its version until you replace it.
- 86c9052: Let mod downloads finish on slow connections. The CLI now gives up when no data arrives for 12 seconds, not after 12 seconds in total.
- e7808b8: Install Live Component and open a separate build of Code - OSS on macOS with `npx an-mod vscode vscode-live-component`. Drag numbers in React code to update an inline preview. Reopen completed builds with `npx an-mod open vscode`.
- 91fdb8b: Show the History wipe divider moving across a photo in the PhotoCraft mod listing. The still preview shows the same edit.
- 91d6e87: Publishing a mod no longer refuses app folders named `home` or `users`, such as `@/components/home/HomePage`. Paths to a person's home folder are still refused.
- bb79383: Show real app screenshots for seven Excalidraw mods and JS Paint's tile preview.
- bb79383: Show real designs in FigCraft, JS Paint and HyperFrames mod previews.
- bb79383: Show real app screenshots for OpenSlide, Univer, Super Productivity and Squoosh mods.
- f174c3c: Support optional silent MP4 previews in Store mod packages. Existing screenshots remain available.
- f19cb09: Install Canvas for VS Code on macOS with `npx an-mod vscode vscode-canvas`. Press Control-Command-M on Mac or Ctrl+Alt+Space elsewhere to arrange open editors on a zoomable map of imports.
- d0297f6: Show the full workspace first in mod previews and refresh the bundled catalog.
- Updated dependencies [7817b4f]
- Updated dependencies [ce8fbdb]
- Updated dependencies [0d255e9]
- Updated dependencies [7e490cf]
- Updated dependencies [30d6df6]
- Updated dependencies [f5163e9]
- Updated dependencies [95befe0]
- Updated dependencies [9cc139c]
- Updated dependencies [95befe0]
- Updated dependencies [e3eeb50]
- Updated dependencies
- Updated dependencies [3577745]
- Updated dependencies [86c9052]
- Updated dependencies [e7808b8]
- Updated dependencies [91fdb8b]
- Updated dependencies [91d6e87]
- Updated dependencies [bb79383]
- Updated dependencies [bb79383]
- Updated dependencies [bb79383]
- Updated dependencies [f174c3c]
- Updated dependencies [021d495]
- Updated dependencies [f19cb09]
- Updated dependencies [d0297f6]
  - @agent-native/mod@0.2.3

## 0.2.2

### Patch Changes

- f47257e: Show real examples of comment controls in OpenDesign and Presenton, a new chat in T3 Code’s current project, the DBeaver SQL question dialog, AppFlowy mentions and export sets in OpenPencil.
- Release all public npm packages with a patch version bump.
- c5d253b: Choose a new install or remember a trusted existing clone when launching an app with a mod. PhotoCraft now builds and runs with Cargo.
- Updated dependencies [f47257e]
- Updated dependencies
- Updated dependencies [c5d253b]
  - @agent-native/mod@0.2.2

## 0.2.1

### Patch Changes

- a1aa33a: Keep the Excalidraw Library button within reach when chat and the sidebar leave a narrow canvas.
- Release all public npm packages with a patch version bump.
- Updated dependencies [a1aa33a]
- Updated dependencies
- Updated dependencies [f0ee6fa]
  - @agent-native/mod@0.2.1

## 0.2.0

### Minor Changes

- b9c412b: Install the an-mod skill or run `npx an-mod t3-code simple-sidebar` to download an app, apply a bundled mod and launch the result.

### Patch Changes

- Release all public npm packages with a patch version bump.
- Updated dependencies
- Updated dependencies [b9c412b]
  - @agent-native/mod@0.2.0

## 0.1.3

### Patch Changes

- Release all public npm packages with a patch version bump.
- b3000de: Keep `npx an-mod` as the command and use `@agent-native/mod` for its implementation. Existing releases remain installable.
- Updated dependencies
- Updated dependencies [bad0af8]
- Updated dependencies [b3000de]
  - @agent-native/mod@0.1.3

## 0.1.2

### Patch Changes

- cd6d2b6: Skip app and mod update notices when the checkout’s Git origin no longer matches the catalog repository.
- 9f9c349: After an interrupted mod commit, retry cleanup without republishing the change. Preserve newer candidate edits and report when they still need attention.
- 6fa1bf1: Document how to add a native ⌘I command panel to a Ghostty source checkout without Agent-Native Desktop.
- d300a24: Stop mod conflict resolution before staging files or updating the mod branch if the recovery checkout has switched branches or moved to another commit.
- 9f9c349: Show the interactive skill installer's own result without appending a success message after cancellation.
- 8da1484: Preserve drafts staged by another Git client while a mod conflict resolution is being verified or committed.
- Release all public npm packages with a patch version bump.
- c032476: Prevent rollback and other mod commands from changing the current checkout when `--dir` selects a different install directory. Use `--repo <app> --dir <parent>` to select an install. Scoped list and status commands now show that directory's installs from inside a checkout.
- dbbaef2: Use `an-mod add <mod> --repo <path>` for an existing Git checkout or fork. Search and add recognize a matching GitHub `upstream` on a fork. Managed installs still require a matching `origin`. A matching commit alone no longer authorizes an unrelated remote.

  Count foreground launches only after a successful exit.

- f4c7a30: Allow retrying a mod conflict after Git stops while preparing the resolution.
- 7caea21: Report incomplete skill installs when a folder conflict skips a skill for one agent but another agent receives it.
- 4bd87de: Keep `an-mod skills install --yes` in the current project even when the skills installer defaults to user-wide installs. Pass `--global` to update user-wide copies.
- 15762f1: Clear update notices for apps whose Git origin is unreachable. The next update check retries when the origin is available again.
- b14d53c: Keep mod updates and rollbacks from moving a review branch while a Git rebase or bisect is using it.
- adf5fc6: Keep separately staged edits in a mod conflict checkout intact when verifying or committing the resolution.
- 7db7f6e: Keep `resolve --verify` from publishing an interrupted mod change. Retrying `--commit` now checks the current edit against the verified candidate before updating the mod branch.
- a4767e4: Recover interrupted mod conflict resolution on retry while preserving locks held by other Git clients.
- 91d8883: Recover an interrupted conflict resolution when Git has already applied a later mod in the stack.
- a822bf3: Report which skills were installed and exit with an error when project settings skip requested skills during noninteractive setup.
- 13ac3ce: Refuse a mod update or rollback if another worktree checks out the review branch while Git prepares the change.
- fe0e013: Stop Git transport helpers when a CLI update check times out or is interrupted. Skip update notices if local edits arrive while checking the remote.
- Updated dependencies [cd6d2b6]
- Updated dependencies [9f9c349]
- Updated dependencies [6fa1bf1]
- Updated dependencies [d300a24]
- Updated dependencies [56bca31]
- Updated dependencies [9f9c349]
- Updated dependencies [8da1484]
- Updated dependencies
- Updated dependencies [c032476]
- Updated dependencies [dbbaef2]
- Updated dependencies [f4c7a30]
- Updated dependencies [7caea21]
- Updated dependencies [4bd87de]
- Updated dependencies [15762f1]
- Updated dependencies [b14d53c]
- Updated dependencies [adf5fc6]
- Updated dependencies [7db7f6e]
- Updated dependencies [a4767e4]
- Updated dependencies [1d6f39f]
- Updated dependencies [91d8883]
- Updated dependencies [a822bf3]
- Updated dependencies [13ac3ce]
- Updated dependencies [f810014]
- Updated dependencies [fe0e013]
  - @agent-native/mods@0.1.2

## 0.1.1

### Patch Changes

- 6c0b5d5: Read GitHub source mods published by Desktop with `info` and `add`. The CLI checks the publication against its embedded patch and applies compatible edits on a review branch in a matching checkout.
- Release all public npm packages with a patch version bump.
- 02acb9e: Use a compatible Node 22 and Yarn Classic for Excalidraw setup and launch on macOS and Linux without changing the user's default runtime. Support macOS mod commands on a reduced PATH.
- 14a5555: Support Node.js 22.18 and later so the CLI can install and launch the pinned Excalidraw revision on Node 22. Report immediate launch failures without marking the app as recently opened. Clarify which GitHub publication formats work with CLI 0.1.0.
- 707a670: Show the restored mod stack in Desktop after a CLI rollback and clean up untouched temporary checkouts when retrying an interrupted mod installation.
- 14a7589: Run the standalone Mods CLI with `npx an-mod`, `npx an-mods` or `npx @agent-native/mods`. Both short commands install the matching CLI version.
- Updated dependencies [6c0b5d5]
- Updated dependencies
- Updated dependencies [02acb9e]
- Updated dependencies [14a5555]
- Updated dependencies [65afb98]
- Updated dependencies [3e47690]
- Updated dependencies [707a670]
- Updated dependencies [14a7589]
  - @agent-native/mods@0.1.1
