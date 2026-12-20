# Suggest commands for Ghostty on macOS

In a terminal pane, press **⌘I** and describe a command. Return asks the selected provider. Review the result and click **Insert** to paste it at the current cursor. No Return is sent. Press Escape to dismiss. Existing Ghostty bindings take priority.

Use Insert at a shell prompt. The active program in the pane receives the text, including a remote shell or editor if one is running. Review the whole line before running anything.

Sign in separately to a current Codex or Claude Code CLI. Ghostty looks on its own PATH and in ~/.local/bin, /opt/homebrew/bin and /usr/local/bin. The CLI receives the question via stdin from a temporary directory. This mod does not send scrollback, selection, clipboard, command history or the working directory. It needs no extra app, Accessibility permission or shell configuration.

## Add to a checkout

This panel lives inside a custom build of [Ghostty 1.4.0](https://github.com/ghostty-org/ghostty/tree/83fb95624b0439ee660c2679b43b38c8b63769cd). It works without Agent-Native Desktop. From a clone of that version with Git and Node 24 or later, inspect the changes and apply them to a separate branch.

```sh
npx an-mod add BuilderIO/agent-native/mods/ghostty-natural-language-terminal --repo . --plan
npx an-mod add BuilderIO/agent-native/mods/ghostty-natural-language-terminal --repo .
```

## Build

Switch to the branch printed by the second command, or open that branch in a separate worktree to keep your working files untouched. On macOS with Xcode, the Metal toolchain, Zig 0.17.0 and Nushell, run these commands from that branch’s root.

```sh
zig build -Doptimize=ReleaseFast -Demit-macos-app=false -Dxcframework-target=native
macos/build.nu --configuration ReleaseLocal
```

The new app is in `macos/build/ReleaseLocal/Ghostty.app`. Keep the original installation separate. To undo, return to the original checkout, run `npx an-mod remove ghostty-natural-language-terminal --repo .` and rebuild the resulting branch.
