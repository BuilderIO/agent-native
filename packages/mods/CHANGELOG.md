# @agent-native/mods

## 0.1.1

### Patch Changes

- 6c0b5d5: Read GitHub source mods published by Desktop with `info` and `add`. The CLI checks the publication against its embedded patch and applies compatible edits on a review branch in a matching checkout.
- Release all public npm packages with a patch version bump.
- 02acb9e: Use a compatible Node 22 and Yarn Classic for Excalidraw setup and launch on macOS and Linux without changing the user's default runtime. Support macOS mod commands on a reduced PATH.
- 14a5555: Support Node.js 22.18 and later so the CLI can install and launch the pinned Excalidraw revision on Node 22. Report immediate launch failures without marking the app as recently opened. Clarify which GitHub publication formats work with CLI 0.1.0.
- 65afb98: Run `npx an-mod add excalidraw-paste-table` to target the installed app automatically. If several copies match, choose one with `--dir` or `--repo`. Search the Store with `npx an-mod search "paste table"` or the existing `find` alias. Run `npx an-mod skills install` to install the four companion skills.
- 3e47690: Install Mod skills directly from GitHub and use commands supported by the installed CLI, including version 0.1.0.
- 707a670: Show the restored mod stack in Desktop after a CLI rollback and clean up untouched temporary checkouts when retrying an interrupted mod installation.
- 14a7589: Run the standalone Mods CLI with `npx an-mod`, `npx an-mods` or `npx @agent-native/mods`. Both short commands install the matching CLI version.
