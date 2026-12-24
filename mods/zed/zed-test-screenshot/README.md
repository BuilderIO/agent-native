# Screenshot under the test

Run a [Playwright](https://playwright.dev) screenshot test from Zed. When it fails, the picture appears right under the failing line. Drag across it to compare what you expected with what the page looks like now.

## Before you install

You need an Apple silicon Mac and:

- **Apple's Command Line Tools**

  ```sh
  xcode-select --install
  ```

- **Rust**, from [rustup](https://rustup.rs). It downloads the version Zed needs when the build starts.
- **CMake**, for example with [Homebrew](https://brew.sh):

  ```sh
  brew install cmake
  ```

- **Node.js 22.18 or later**
- **16 GB of free disk space**

## Install

```sh
npx an-mod@latest zed zed-test-screenshot
```

Press Return when it asks where to install. The first run builds **My Zed** from [Zed 1.33.0](https://github.com/zed-industries/zed/tree/3b41dc26161f439597e42a189131869c46775d8c) and opens it. If a tool is missing, the command names it before the build starts.

The first install took about 20 minutes and up to 12.5 GB on a standard GitHub Mac with an M-series chip. About 4 GB stay, because the temporary build files are deleted. Opening it again takes a few seconds.

My Zed is a separate app. It doesn't use or change the settings, sign-in or keychain entries of a Zed you already have. Its own settings file is `~/.agent-native/apps/zed/.git/agent-native/zed/data/config/settings.json`. Quit it and open it again with:

```sh
npx an-mod@latest open zed
```

**Sign-ins are stored in a plain file.** My Zed is a development build, so it doesn't use the macOS keychain. If you sign in to Zed or add an AI provider's key, it saves them unencrypted in `development_credentials`, next to the settings file. You don't need to sign in for this mod.

## Set up a project

Your project needs Playwright, its browser and at least one saved [reference screenshot](https://playwright.dev/docs/test-snapshots). Add this task to `.zed/tasks.json` in the project:

```json
[
  {
    "label": "Check screenshot",
    "command": "./node_modules/.bin/playwright",
    "args": ["test", "\"$ZED_RELATIVE_FILE:$ZED_ROW\"", "--reporter=line,json"],
    "cwd": "$ZED_WORKTREE_ROOT",
    "tags": ["ts-test", "js-test", "tsx-test"],
    "reveal": "never",
    "save": "current"
  }
]
```

Open the project folder in My Zed and choose **Trust and Continue**. Zed runs tasks only in projects you trust.

## Compare

- Click the triangle next to a `test(...)` line.
- When a `toHaveScreenshot` check fails, drag across the picture. The left side is the expected page and the right side is the actual one.
- The three buttons show only the changed pixels, enlarge the picture and close it.
- Run the test again and the old picture goes away. It comes back only if the test still fails.

You won't see a picture when:

- the test fails in more than one Playwright project. Add `"--project=chromium"` to the task's `args` to pick one.
- the test has another error, or the check is in a different file from the test.
- there is no reference screenshot yet, or the page now has a different size.
- you edited the file while the test was running.

Each picture can be up to 12 MiB and 16 million pixels.

## Remove

Quit My Zed and run:

```sh
npx an-mod@latest remove zed-test-screenshot --repo zed
```

This takes the mod out of the source. The next `open zed` builds Zed without it. The downloaded source, the build and the settings stay in `~/.agent-native/apps/zed` until you delete that folder. Logs and caches are in `~/Library/Logs/My-Zed` and `~/Library/Caches/My-Zed`. The editor changes use [Zed's GPL-3.0-or-later license](https://github.com/zed-industries/zed/blob/3b41dc26161f439597e42a189131869c46775d8c/LICENSE-GPL).
