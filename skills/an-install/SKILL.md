---
name: an-install
description: Set up a customizable source checkout and launcher. Use when someone asks for their own version of an app, such as a custom Excalidraw, or wants to open an installed app.
---

Example: `/an-install excalidraw`

If the user already has a Git checkout and wants to mod it, skip installation. Use an-mod-add with `--repo <path>` for that folder, including custom forks.

Use Node 22.18 or newer and Git. Confirm the intended upstream and apps directory. Check `npx an-mod --help`. If it lists `list --apps`, run `npx an-mod list --apps --json` and reuse the existing install. For duplicate IDs, select the CLI parent with `--dir` or use `desktop:<id>`. On macOS, `open desktop:<id>` requests a launch in the default Desktop profile. Verify the app opened. Complete Desktop changes in Desktop.

For Excalidraw, check for `automatic Node 22 selection` in help. If present, let the CLI select Node 22 and Yarn Classic 1.22.22 for install and open. If unavailable or selection fails, find a local Node 22.18+ in the 22.x line and Yarn Classic 1.22.22. Use a version manager's per-command execution or prefix PATH for just those commands. Verify `node -v` and `yarn -v` there. Never change global defaults, edit shell profiles or disable engine checks. CLI 0.1.0 may warn about Node 24. If setup failed after registration, reuse the checkout and finish setup there before retrying open.

On 0.1.0, skip inventory and Desktop commands. Check the requested apps directory, `AGENT_NATIVE_APPS_DIR` or the default `~/.agent-native/apps` for the app first. Reuse a matching registered CLI checkout and pass its custom parent with `--dir` on later commands. Never replace an existing folder or write into a Desktop profile.

1. For a new macOS install, run `npx an-mod install excalidraw --dock --json`, substituting the requested slug. Omit `--dock` elsewhere. For a GitHub project use `owner/repo@ref`. Use `--dir <apps-home>` consistently for a custom home. The default is `~/.agent-native/apps`.
2. Read the returned root, base, setup and launch command. Use `--desktop-base` only when the user wants the pinned Desktop source recipe, for example for Code window. Check the repository and package scripts before running code. Use `--no-setup` to inspect first. If setup is incomplete, run only the authorized project setup in that root.
3. Run `npx an-mod open excalidraw --json`. A PID means the process started. Verify the app opens and a real action works before reporting success. If the app lacks a launch command, inspect its README and report what remains.
4. On macOS verify `~/Applications/Excalidraw Custom.app` with `plutil -lint` on Contents/Info.plist and open the bundle when testing the shortcut. It is ready to drag to the Dock. Do not change Dock preferences. Use `shortcut add` or `shortcut remove` with the same app ID to manage the bundle.

Report the checkout path, launch command and verification. Use an-mod-search for customization.
