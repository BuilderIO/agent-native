# Watch Code Move for VS Code

Moving code between files shows up as one big red block and one big green block. Press **⌥F7** and watch the block travel from its old place to its new one. Then the longer runs of lines that didn't change fold away, and you read what's left.

![The same class in its old and new file, side by side](assets/preview-1.webp)
![The moved lines folded into one row above the other edits](assets/preview-2.webp)

## Install on macOS

Have **12 GB of free disk space**. The first install takes about **5 minutes** and uses about 7 GB, measured on a standard GitHub Mac with an M-series chip. Opening it again takes a few seconds. The CLI compiles [Code - OSS 1.151.1](https://github.com/microsoft/vscode/tree/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d) from source under its MIT license. You need internet access, Git with an author identity, Node.js 22.18 or newer, npm and Xcode Command Line Tools. The build uses Node 24 and pnpm 12.26.0, which the CLI caches through npm if needed. The build also downloads files from GitHub. If it reports GitHub's hourly download limit, wait an hour or set `GITHUB_TOKEN`, then run the command again.

```sh
npx an-mod@latest vscode vscode-code-move
```

Choose the default location for a separate checkout. The app opens as **My Code** with private settings and extensions. Run `npx an-mod@latest open vscode` to reuse the completed build. Extension availability can differ from Microsoft's VS Code distribution.

## Follow the code

Open changes from several files in one diff. **Open Changes** in Source Control does that, and so does **Git: Compare Two Revisions for Moves** in the Command Palette, which asks for two branches or commits and doesn't switch branches.

- Press **⌥F7**, or use the arrows button in the editor's title bar. The button appears when there is a move to show. The animation plays the longest unbroken run of moved lines, then every move folds into a row in both files.
- Each row says where the code went or came from and how many lines it folds. VS Code always needs one visible line, so if everything in a file moved and the file doesn't end with a line break, its last line stays and isn't counted. The two rows can then differ by one. Click the file name to go to the other end. Click the arrow to show the lines again.
- Press **⌥F7** again to bring all lines back.
- Run **Show Moved Code Side by Side** in the Command Palette to look at both ends first. Press **Space** to play the move or **Esc** to return to the diff.

If moved code was also edited, the edited lines stay visible in both files. Shorter unchanged pieces around them stay too. The row says when lines between the folded ones stay visible. It doesn't point out an edit near the start or end of the moved code, so read the lines just above and below the row too. Find, Go to Line and other jumps to a folded line show it again. Editing a file brings all lines back. With reduced motion on, the lines fold without the animation. The mod changes only what you see, never a file.

## What counts as a move

At least ten lines of code in a row must be exactly the same in both places. Blank lines don't count. If the lines are all that a file has or had, five are enough. Three lines in a row must also appear only once on each side of the comparison and have at least 24 characters without spaces. Code that was copied, indented differently or saved with other line endings isn't shown as moved. Neither is a move inside one changed block. All of that stays in the diff as usual, and so does a short piece such as a `catch` block that went from one function to another.

The mod compares text and doesn't know what it means. A license header or import list of ten lines or more can show up as a move when it leaves one file and appears in another.

Comparisons over 200,000 lines or 12 million characters, counting both sides, are too large to check. So are files that VS Code itself stops comparing after five seconds, which can happen when tens of thousands of lines move at once. The editor tells you when you press the shortcut. While moves are folded, the files involved show side by side. Review comments on folded lines are hidden until you show the lines again.

## Privacy

The mod doesn't use the network. It reads the comparison you opened. Comparing revisions needs a trusted folder and the built-in Git extension.

## Remove

Save your files, close My Code and run `npx an-mod@latest remove vscode-code-move --repo vscode` for a managed install. Reopen the app to build the resulting branch. Your private profile stays on disk.

## Files and complete removal

My Code uses your normal home directory, shell setup, Git configuration and macOS keychain. The default install uses the following locations.

- `~/.agent-native/apps/vscode/` contains the source and all builds. Inside it, `.git/agent-native/launch/` holds each compiled revision. `.git/agent-native/vscode/` holds the build home, settings, extensions, logs and shared data.
- `~/.my-code-dev/argv.json` stores startup options. All My Code development builds under your account can use this file.
- `~/.agent-native/mods/apps/` stores a registration JSON file whose `root` points to the install. The CLI shares its download cache in `~/.agent-native/mods/objects/` across apps. npm can also cache tools in its own cache.
- VS Code's built-in agent features can create or update `~/.codex/`, `~/.claude/`, `~/.claude.json` and `~/.copilot/` when the editor starts. Other tools use these too, so leave them in place when you remove My Code.

To remove the entire install, save any work you want to keep, sign out of extensions, and quit My Code. Delete the managed `vscode` folder above and only the registration file with that matching `root`. If you chose another install directory, use its actual path. Keep separately managed source repositories. Delete `~/.my-code-dev/` only after removing your last My Code build. Leave shared caches in place if other apps use them. Removing the files does not erase saved keychain entries.
