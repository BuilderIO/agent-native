# Screenshot under the test

Run a [Playwright](https://playwright.dev) screenshot test from Zed. When it fails, the picture appears right under the failing line. Drag across it to compare what you expected with what the page looks like now.

The mod runs in **My Editor**, a separate app that is built on your Mac. Built from Zed's source. Not affiliated with Zed.

## Before you install

You need an Apple silicon Mac. We tested only macOS 26.7.3. You also need:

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
- **an-mod 0.2.5 or later**. The command below always gets the newest one.

## Install

```sh
npx an-mod@latest zed zed-test-screenshot
```

Press Return when it asks where to install. The first run builds **My Editor** from [Zed 1.33.0](https://github.com/zed-industries/zed/tree/3b41dc26161f439597e42a189131869c46775d8c) and opens it. If a tool is missing, the command names it before the build starts.

The first install took about 20 minutes and up to 13 GB on a standard GitHub Mac with an M-series chip. About 4 GB stay, because the temporary build files are deleted, also when you stop the build with Control-C. Opening it again takes a few seconds.

My Editor is an unoptimised debug build, so it can be slower and less stable than Zed. It doesn't use or change the settings, sign-in or keychain entries of a Zed you already have. Its own settings file is `~/.agent-native/apps/zed/.git/agent-native/zed/data/config/settings.json`. Open it again with this command. If it's already open, it comes to the front:

```sh
npx an-mod@latest open zed
```

**Sign-ins and AI keys are saved unencrypted.** My Editor doesn't use the macOS keychain. If you sign in to Zed or add an AI provider's key, it goes into the plain file `development_credentials`, next to the settings file. You don't need to sign in for this mod.

**Usage data is off.** Zed sends usage data and crash reports to its makers by default. The first settings file of My Editor turns both off. You can change that under `telemetry` in the file.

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

Open the project folder in My Editor and choose **Trust and Continue**. Zed runs tasks only in projects you trust.

## Compare

- Click the triangle next to a `test(...)` line.
- When a `toHaveScreenshot` check fails, drag across the picture. The left side is the expected page and the right side is the actual one.
- The three buttons show only the changed pixels, enlarge the picture and close it.
- Run the test again and the old picture goes away. It comes back only if the test still fails. Running any other screenshot test in the same file removes it too.

You won't see a picture when:

- the test fails in more than one Playwright project. Add `"--project=chromium"` to the task's `args` to pick one.
- the test has another error, or the check is in a different file from the test.
- there is no reference screenshot yet, or the page now has a different size.
- the reference screenshots are neither in your test folder nor in the folder with your Playwright config.
- you edited the file while the test was running. Saving it at the start of the run is fine.

Each picture can be up to 12 MiB and 16 million pixels.

## Remove

Quit My Editor and run:

```sh
npx an-mod@latest remove zed-test-screenshot --repo zed
```

This takes the mod out of the source. The next `open zed` builds the editor without it.

To remove everything, delete these as well:

- `~/.agent-native/apps/zed`, about 1.3 GB. It holds the source, the app, its settings and any saved sign-ins.
- `~/Library/Logs/My-Editor` and `~/Library/Caches/My-Editor`
- `~/.cargo/registry` and `~/.cargo/git`, about 1.5 GB of downloaded Rust packages. Other Rust projects use them too and download them again.
- Rust 1.100.0, about 1 GB, unless you use it elsewhere: `rustup toolchain uninstall 1.100.0`

The editor changes use [Zed's GPL-3.0-or-later license](https://github.com/zed-industries/zed/blob/3b41dc26161f439597e42a189131869c46775d8c/LICENSE-GPL). [Source and license details](../SOURCE.md).
