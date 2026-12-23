# Tag your agent

When a command fails, type `@claude fix this` or `@codex fix this` at the next empty prompt. Press Return to ask. The agent explains the failure and places one editable command at the prompt. Check it before you press Return again. Terminal output can contain misleading instructions, and even a single command can be destructive.

## Install

Use an Apple silicon Mac with full Xcode 26 or later selected, the macOS 26 SDK, Zig 0.17.0 on PATH and Node.js 22.18 or later. Sign in to Claude Code or Codex CLI. The mod was developed with Claude Code 2.1.353 and Codex CLI 0.179.0.

```sh
npx an-mod ghostty ghostty-tag-agent
```

The first launch builds **Ghostty Tag** from [Ghostty 1.4.0](https://github.com/ghostty-org/ghostty/tree/83fb95624b0439ee660c2679b43b38c8b63769cd) in a separate checkout. Your installed Ghostty is unchanged. The CLI uses `.git/agent-native/ghostty/config.ghostty` in the checkout for settings. Use `npx an-mod open ghostty` to reopen it.

## Ask a question

- Use a shell with Ghostty shell integration enabled, such as zsh. Type `@` to see installed agents. Type a name or use the arrow keys and Tab or Return. The picker looks for executables on PATH, in `~/.local/bin` and in common Homebrew locations.
- Press ⌘K at an empty prompt to tag the last agent. Press it again on the empty tag to clear the screen. Your custom binding takes priority.
- Click **Include screen** or press Tab after choosing the agent to omit recent output. Escape while editing restores the text you typed. Escape while waiting cancels the request.
- The explanation follows the command as it wraps. If the pane has too little space above and below, enlarge it to see the explanation. The next editing key dismisses it.

## What the agent sees

Your chosen CLI sends your question, the working directory and, by default, up to 200 recent terminal rows (16 KiB) to its provider. Check the screen for secrets first. Omitting the screen still allows project file reads. Claude runs with the Read tool. Codex has its shell tool disabled and can request one non-hidden project text file of up to 8 KiB. The mod disables hooks, web tools and external integrations. It rejects control characters, multiline commands and suggestions over 1,000 UTF-8 bytes.

Quit Ghostty Tag and run `npx an-mod remove ghostty-tag-agent --repo ghostty` to remove the mod. The managed checkout and its separate settings remain. The original [Ghostty MIT license](https://github.com/ghostty-org/ghostty/blob/v1.4.0/LICENSE) applies.
