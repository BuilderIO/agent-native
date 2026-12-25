# Fold the same rename for VS Code

A big rename makes hundreds of changed lines that all say the same thing. Press **⌘F7** and they fold into one row, such as `oldName → userName ×248`. Click the row to check any of them. A rename can still change what code does, so the first one stays in the diff.

![A large comparison with one repeated rename folded into a single row](assets/preview-1.webp)
![The list of every folded line, with search](assets/preview-2.webp)

## Install on macOS

Have **12 GB of free disk space**. The first install takes about **5 minutes** and uses about 7 GB, measured on a standard GitHub Mac with an M-series chip. Opening it again takes a few seconds. The CLI compiles [Code - OSS 1.151.1](https://github.com/microsoft/vscode/tree/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d) from source under its MIT license. You need internet access, Git with an author identity, Node.js 22.18 or newer, npm and Xcode Command Line Tools. The build uses Node 24 and pnpm 12.26.0, which the CLI caches through npm if needed. The build also downloads files from GitHub. If it reports GitHub's hourly download limit, wait an hour or set `GITHUB_TOKEN`, then run the command again.

```sh
npx an-mod@latest vscode vscode-fold-repeats
```

Choose the default location for a separate checkout. The app opens as **My Code** with private settings and extensions. Run `npx an-mod@latest open vscode` to reuse the completed build. Extension availability can differ from Microsoft's VS Code distribution.

## Fold and unfold

Open changes from several files in one diff. **Open Changes** in Source Control does that, and so does **Git: Compare Two Revisions...** in the Command Palette, which asks for two branches or commits and doesn't switch branches.

- Press **⌘F7** on Mac or **Ctrl+F7** elsewhere, or use the fold button in the editor's title bar. The button appears when there is something to fold. If your function keys control the volume and brightness, hold **Fn** too.
- The row shows the old name, the new name, how often and in how many files it was replaced, and how many of those lines are folded. The row stays at the top while you scroll.
- The first replacement always stays in the diff. Every file stays in its place and shows at least one of its changes.
- Choose **Unfold** in the row, or press **⌘F7** again, to bring everything back.
- Click the row to see every replacement. Search by file, folder or text and choose one to open its file with the change selected.
- Run **Fold all repeated renames** in the Command Palette to give each repeated rename its own row. Each row has its own **Unfold**.

Find, Go to Line and other jumps to a folded line unfold that file. Editing a file unfolds it too. The animation follows the editor's reduced-motion setting and is off for screen readers. Folding changes only what you see, never a file.

Git and extensions still get the whole diff. Git stages and reverts a changed block as a whole, so in a file you can edit, putting the cursor in a block with folded lines unfolds that file first. The buttons next to a change act only on the lines you can see. Next Change and Previous Change skip folded lines.

## What it folds

A line can fold only if one whole name in it was replaced by another whole name, the rest of the line is exactly the same, and the same replacement happens at least twice in the comparison. A name here has at least three characters. They are the letters A to Z, digits and underscores, and the first one isn't a digit. When the mod isn't sure, the line stays in the diff.

These always stay in the diff.

- Added and deleted lines, such as a deleted test.
- Changed numbers and versions, also inside a name, such as `ES2020` to `ES2022`.
- Words with a meaning of their own, such as `true`, `const`, `await`, `int`, `private`, `allow`, `admin`, `min` and `left`. Names that differ in such a permission or direction stay too, such as `canRead` and `canWrite`.
- Commit IDs, colors and other hexadecimal values.
- Lines where the old or new name appears twice, such as `if (owner === user)` to `if (user === user)`.
- Lines where anything else changed, even a space. Code that was commented out, turned around or given an extra `-1` stays.
- Names right after `-`, `#`, `&`, `%`, `$` or a backslash, as in the flags `-lt` and `-gt`.
- Names with other characters in or right next to them, such as accented or look-alike letters and invisible characters.
- One part of a name joined with a hyphen, such as `old` in `old-name`, and tags after a package name, such as `beta` in `react@beta`.

**The same replacement can still matter more in one place than in another.** If `isOwner` becomes `isMember` in ten places, one stays in the diff and the others can fold into a row that says so. Open the list before you approve a change like that. Review comments on folded lines are hidden until you unfold them.

It skips lines over 8,192 characters. When a block has more new lines than old ones, or fewer, it looks at the next 32 lines for a match and leaves unclear cases in the diff.

## Privacy

The mod doesn't use the network. It reads the comparison you opened. Comparing revisions needs a trusted folder and the built-in Git extension.

## Remove

Save your files, close My Code and run `npx an-mod@latest remove vscode-fold-repeats --repo vscode` for a managed install. Reopen the app to build the resulting branch. Your private profile stays on disk.

## Files and complete removal

My Code uses your normal home directory, shell setup, Git configuration and macOS keychain. The default install uses the following locations.

- `~/.agent-native/apps/vscode/` contains the source and all builds. Inside it, `.git/agent-native/launch/` holds each compiled revision. `.git/agent-native/vscode/` holds the build home, settings, extensions, logs and shared data.
- `~/.my-code-dev/argv.json` stores startup options. All My Code development builds under your account can use this file.
- `~/.agent-native/mods/apps/` stores a registration JSON file whose `root` points to the install. The CLI shares its download cache in `~/.agent-native/mods/objects/` across apps. npm can also cache tools in its own cache.
- VS Code's built-in agent features can create or update `~/.codex/`, `~/.claude/`, `~/.claude.json` and `~/.copilot/` when the editor starts. Other tools use these too, so leave them in place when you remove My Code.

To remove the entire install, save any work you want to keep, sign out of extensions, and quit My Code. Delete the managed `vscode` folder above and only the registration file with that matching `root`. If you chose another install directory, use its actual path. Keep separately managed source repositories. Delete `~/.my-code-dev/` only after removing your last My Code build. Leave shared caches in place if other apps use them. Removing the files does not erase saved keychain entries.
