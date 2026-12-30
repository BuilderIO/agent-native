# Ghostty on macOS

Turn on a mod in the Ghostty Store listing, or install it standalone with `npx an-mod`.

## Toggle tabs

Visit two tabs in the same window. Press ⌘B to return to the last tab you used and press it again to switch back. This works while a command is running. ⌘9 still selects the rightmost tab and Control-Tab still advances one tab.

Allow Agent-Native in macOS System Settings under Privacy & Security → Accessibility. Keep Agent-Native open while using the shortcut. The helper checks for ⌘B only in the isolated Ghostty process and remembers tab buttons in memory. It does not read tab titles, terminal contents or the clipboard. Turning the mod off removes the shortcut immediately.

## Floating command overlay (Suggest commands and Fix errors)

Both shortcuts open a minimal translucent macOS floating overlay anchored over Ghostty. No shell hooks, ZDOTDIR changes, or extra sign-in are required, so both shortcuts work in zsh, fish, bash, tmux, SSH sessions, and REPLs.

- **Suggest commands** (⌘I) opens a slim floating input bar over Ghostty. Type what you want in plain language to generate a macOS shell command and a one-line explanation of its flags. Press Return to paste the command into Ghostty without running it, or press Esc to dismiss.
- **Fix errors** (⇧⌘I) attaches the highlighted terminal error as a compact one-line header and generates the fix command directly inside the overlay.

### Two modes (Standalone CLI or Agent-Native Desktop)

- **Standalone CLI (`npx an-mod`, no Desktop app required):** Uses your existing local `claude` CLI (`claude -p`) or `codex` CLI (`codex exec`) authentication directly with zero second sign-in. Run `agent-native-ghostty-hud --standalone` (or `swift agent-native/mods/ghostty/mods/floating-hud/GhosttyHudHelper.swift --standalone`) while Ghostty is open.
- **Agent-Native Desktop:** When Agent-Native Desktop is running, the overlay streams seamlessly through your already-connected Claude or ChatGPT account and falls back automatically to the local `claude` or `codex` CLI whenever Desktop's local backend is unavailable.

Allow Accessibility access in macOS System Settings under Privacy & Security → Accessibility. Neither shortcut auto-runs a command, and stock Ghostty shortcuts (⌘K to clear the screen, ⌥⌘I for the inspector, and ⌘B for Toggle tabs) stay intact. Turning a mod off removes its shortcut immediately without touching your personal Ghostty config or shell startup files.
