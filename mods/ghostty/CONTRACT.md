# Ghostty floating overlay

The **Suggest commands** (⌘I) and **Fix errors** (⇧⌘I) mods run a per-PID native macOS helper (`agent-native-ghostty-hud`) scoped strictly to Ghostty. It never installs a session-wide keyboard hook and never writes ZDOTDIR shims or shell startup hooks, so it works uniformly across zsh, fish, bash, tmux, SSH, and REPLs.

## Capture and privacy

- **Suggest commands** (⌘I) reads only the focused Ghostty window frame and title so the translucent overlay anchors cleanly over the window. It does not read terminal scrollback or clipboard history.
- **Fix errors** (⇧⌘I) captures only the active selection when pressed, strips terminal control characters, and redacts recognizable secrets (API tokens, bearer headers, private keys, URL credentials, and secret env vars) before display or model submission.
- When Agent-Native Desktop is running, requests stream through its authenticated local backend in isolated read-only mode (no tools, no MCP servers, no shell execution). When Desktop is not running or a provider is only signed in locally, the overlay falls back cleanly to the authenticated local `claude` (`claude -p`) or `codex` (`codex exec`) CLI in an isolated temporary directory with tools and hooks disabled.

## Safe insertion

- Pressing Return (`Insert`) strips any newline characters before pasting into Ghostty via transient pasteboard (`org.nspasteboard.TransientType`) and restores the previous clipboard immediately afterward. Commands are never executed automatically.
- Accessibility is required to turn the shortcuts on: the helper cannot see ⌘I in Ghostty without it, so enabling a mod without access shows an error and leaves the mod off. If access is revoked while a shortcut is running, the overlay still opens and degrades to `Copy` so the user can paste manually with ⌘V. The clipboard is written only when the user chooses `Copy`.
