# Tag your agent

When a command fails, type `@claude fix this` or `@codex fix this` at the next empty prompt and press Return. The agent explains the failure and puts one suggested command at the prompt. Nothing runs until you press Return again, and Return is ignored for the first half second.

Want something else? Press ⌘R and say so, for example `no, use 3002 instead`. The new suggestion replaces the old one.

Check every command before you run it. Terminal output can contain misleading instructions, and even a single command can be destructive.

## Before you install

You need an Apple silicon Mac and:

- **Xcode 26 or later.** Install it from the App Store and open it once. Then select it and add Apple's Metal toolchain:

  ```sh
  sudo xcode-select --switch /Applications/Xcode.app
  xcodebuild -downloadComponent MetalToolchain
  ```

- **Zig 0.17.0**, exactly this version. Download it into a folder you will keep and put it on your PATH:

  ```sh
  curl -O https://ziglang.org/download/0.17.0/zig-aarch64-macos-0.17.0.tar.xz
  tar -xf zig-aarch64-macos-0.17.0.tar.xz
  export PATH="$PWD/zig-aarch64-macos-0.17.0:$PATH"
  ```

- **gettext**, for example with [Homebrew](https://brew.sh):

  ```sh
  brew install gettext
  ```

- **Node.js 22.18 or later**
- **Claude Code or Codex CLI**, signed in. The mod was tested with Claude Code 2.1.353 and Codex CLI 0.179.0. Codex CLI 0.177.1 is too old.

## Install

```sh
npx an-mod@latest ghostty ghostty-tag-agent
```

Press Return when it asks where to install. The first run builds **Ghostty Tag** from [Ghostty 1.4.0](https://github.com/ghostty-org/ghostty/tree/83fb95624b0439ee660c2679b43b38c8b63769cd) and opens it. That takes several minutes. If a tool is missing, the command names it before the build starts.

Ghostty Tag is a separate app. It doesn't use or change the settings of a Ghostty you already have. Its own settings file is `~/.agent-native/apps/ghostty/.git/agent-native/ghostty/config.ghostty`. It starts empty and takes the usual [Ghostty options](https://ghostty.org/docs/config). Edit that file directly, because **Settings…** in the app's menu opens a different file that this copy ignores. Then quit Ghostty Tag and open it again:

```sh
npx an-mod@latest open ghostty
```

Always open it with this command. Opened from the Dock, it doesn't use this settings file. Ghostty Tag doesn't check for updates.

## Ask

- Type `@` at an empty prompt to see the agents you have. Pick one with the arrow keys and Return, or type its name. The mod looks for them on PATH, in `~/.local/bin` and in the usual Homebrew folders.
- Your shell needs Ghostty's shell integration, which is on by default for zsh. Otherwise `@` is an ordinary character.
- Press ⌘K at an empty prompt to tag the last agent again. Press it once more to clear the screen.
- Escape while typing gives you back the text you typed. Escape while waiting cancels the request.
- If the signed-in agent has hit its usage limit, the card says so and suggests waiting for it to reset or signing in with another account in that CLI. Ghostty Tag never switches accounts for you.
- If you are signed out of Claude, the card says so and offers **Connect Claude**. Press it, sign in in your browser, and your request resumes once with the same question and screen context. Escape cancels the sign-in and nothing resumes. Ghostty Tag runs Claude Code's own sign-in (`claude auth login`) only when you press the button; it never runs a command suggested by CLI output, and it never signs in on its own.

## Follow up

- Press ⌘R while the explanation is showing and type what should change. Any other key closes the explanation and leaves the command for you to edit.
- The agent remembers your last four questions and suggestions in the same shell, or fewer if they are very long. A new tab or split starts fresh. Restarting the shell in place with `exec zsh` doesn't.
- If you use ⌘K or ⌘R for something else in Ghostty Tag, your shortcut wins.

## What the agent sees

Your chosen CLI sends your question, the folder you are in and those remembered questions and suggestions to its provider. By default it also sends what is on the screen and just above it, up to 200 rows or 16 KiB. Look for secrets there first. To leave the screen out, click **Include screen** or press Tab after choosing the agent. Earlier answers that were based on the screen are then left out too. Ghostty Tag keeps your choice until you quit it.

Neither agent can open files itself. Each can ask Ghostty Tag for one project text file. Its first 8 KiB then go to the provider too. Hidden files, hidden folders and anything outside the folder you are in are refused. A suggested command can still read any file once you run it. Claude runs the Haiku model. The mod turns off hooks, web tools and integrations for both. Codex still sends your own `~/.codex/AGENTS.md` and the names of your skills. It rejects suggestions with several lines, control characters, long gaps or more than 1,000 bytes.

## Remove

Quit Ghostty Tag and run:

```sh
npx an-mod@latest remove ghostty-tag-agent --repo ghostty
```

This takes the mod out of the source. The downloaded source, the build and the settings stay in `~/.agent-native/apps/ghostty` until you delete that folder. The original [Ghostty MIT license](https://github.com/ghostty-org/ghostty/blob/v1.4.0/LICENSE) applies.
