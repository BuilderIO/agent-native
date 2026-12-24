# Pull Request Map for VS Code

Open a pull request and see every changed file as a tile, grouped by folder. Bigger changes get bigger tiles. Click one to zoom into its diff, mark it reviewed and go to the next.

![Every changed file as a tile, grouped by folder](assets/preview-1.webp)
![The diff that opens from a tile](assets/preview-2.webp)

## Install on macOS

Have **12 GB of free disk space**. The first install takes about **5 minutes** and uses about 7 GB, measured on a standard GitHub Mac with an M-series chip. Opening it again takes a few seconds. The CLI compiles [Code - OSS 1.151.1](https://github.com/microsoft/vscode/tree/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d) from source under its MIT license. You need internet access, Git with an author identity, Node.js 22.18 or newer, npm and Xcode Command Line Tools. The build uses Node 24 and pnpm 12.26.0, which the CLI caches through npm if needed. The build also downloads files from GitHub. If it reports GitHub's hourly download limit, wait an hour or set `GITHUB_TOKEN`, then run the command again.

```sh
npx an-mod@latest vscode vscode-pr-map
```

Choose the default location for a separate checkout. The app opens as **My Code** with private settings and extensions. Run `npx an-mod@latest open vscode` to reuse the completed build. Extension availability can differ from Microsoft's VS Code distribution.

## Open a comparison

Press **⇧⌘P** and run **Pull Request Map: Open Comparison**. Enter one of these.

- The address of a public GitHub pull request, such as `https://github.com/microsoft/vscode/pull/348496`.
- Two revisions of the folder you have open, such as `main..HEAD`. Use three dots, as in `main...feature`, to leave out what changed on `main` since the branch started. If the folder has several repositories, the editor asks which one to use.

The changes open as one long diff. Press **Control-Command-M** on Mac or **Ctrl+Alt+Space** elsewhere, or choose **Map**, to see them as tiles. Removed lines are drawn on the left of a tile and added lines on the right.

## Use the map

- Point at a tile to see its path and line counts. Click it to open the diff.
- Drag to move around. Pinch, or hold ⌘ and scroll, to zoom. **⇧⌘1** shows all files again. **Esc** returns to the diff.
- Click a name on an added line, or the name suggested in the toolbar, to highlight the files that use it on added lines. The magnifying glass finds other names. This compares text only, so comments and unrelated names with the same spelling also match.
- Click the file count to go to a file by name.
- Press **⌥⌘R** to mark a file reviewed. **⌥]** and **⌥[** go to the next and previous file you haven't reviewed.
- Click beside a line to write a note. Choose **Save Local Note** before you switch files, or the draft is lost.

If the newer side of a local comparison is checked out, its file has no uncommitted changes and you trust the folder, you can edit the real file in the diff. Everything else is read-only. The pencil opens an editable copy that you can save where you like.

Reviewed marks and notes stay in the editor on your Mac, for that folder and that pair of commits. Open a folder first if you want to find them again after a restart. Nothing is posted to GitHub. After a restart, run **Open Comparison** again to continue.

On Windows and Linux, suggestions and the terminal keep **Ctrl+Alt+Space**. The other shortcuts also wait while Find, suggestions or the terminal is in use. Every action is in the Command Palette under **Pull Request Map**.

## See which lines a test ran

Run **Pull Request Map: Load Coverage Report** and choose an LCOV file. Blue lines ran, amber lines didn't, and gray lines have no data. The report must come from one test on the newer commit.

- Put `# commit: <full commit ID>` in the file when you record it.
- Use exactly one test name in the `TN:` lines.
- Give paths in the `SF:` lines relative to the repository.

The editor checks the commit and the paths. It can't check how the report was made. After a restart, load it again.

## GitHub and privacy

For a pull request, the editor reads the public details, diff and files from `api.github.com`, `github.com` and `raw.githubusercontent.com`. It never signs in, so private pull requests don't open and [GitHub's limit for signed-out requests](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) applies. If GitHub cuts off a very large diff, the editor says so. Check out the branches and compare them locally instead. Local comparisons don't use the network.

Local comparisons need a trusted folder and the built-in Git extension. Binary files and submodules show up on the map but can't open as text.

You can install this mod together with Canvas. The shortcut then opens the map on a comparison and Canvas on other tabs.

## Remove

Save your files, close My Code and run `npx an-mod@latest remove vscode-pr-map --repo vscode` for a managed install. Reopen the app to build the resulting branch. Your private profile stays on disk.

## Files and complete removal

My Code uses your normal home directory, shell setup, Git configuration and macOS keychain. The default install uses the following locations.

- `~/.agent-native/apps/vscode/` contains the source and all builds. Inside it, `.git/agent-native/launch/` holds each compiled revision. `.git/agent-native/vscode/` holds the build home, settings, extensions, logs and shared data.
- `~/.my-code-dev/argv.json` stores startup options. All My Code development builds under your account can use this file.
- `~/.agent-native/mods/apps/` stores a registration JSON file whose `root` points to the install. The CLI shares its download cache in `~/.agent-native/mods/objects/` across apps. npm can also cache tools in its own cache.
- VS Code's built-in agent features can create or update `~/.codex/`, `~/.claude/`, `~/.claude.json` and `~/.copilot/` when the editor starts. Other tools use these too, so leave them in place when you remove My Code.

To remove the entire install, save any work you want to keep, sign out of extensions, and quit My Code. Delete the managed `vscode` folder above and only the registration file with that matching `root`. If you chose another install directory, use its actual path. Keep separately managed source repositories. Delete `~/.my-code-dev/` only after removing your last My Code build. Leave shared caches in place if other apps use them. Removing the files does not erase saved keychain entries.
