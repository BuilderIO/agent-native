# Peel the Stack for VS Code

See a stack of pull requests as one diff. Then pull a number out of the strip to see what that pull request changed by itself, including lines that a later one replaced.

![The whole stack as one diff, with the numbers on the left](assets/preview-1.webp)
![The changes of one pull request from the stack](assets/preview-2.webp)

## Install on macOS

Installing both review mods together took **5 minutes** on a GitHub-hosted Mac. The build used **5.8 GiB** in addition to the source and downloads. The CLI compiles [Code - OSS 1.151.1](https://github.com/microsoft/vscode/tree/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d) from source under its MIT license. You need internet access, Git with an author identity, Node.js 22.18 or newer, npm and Xcode Command Line Tools. The build uses Node 24 and pnpm 12.26.0, which the CLI caches through npm if needed. The build also downloads files from GitHub. If it reports GitHub's hourly download limit, wait an hour or set `GITHUB_TOKEN`, then run the command again.

```sh
npx an-mod@latest vscode vscode-peel-stack
```

Choose the default location for a separate checkout. The app opens as **My Code** with private settings and extensions. Run `npx an-mod@latest open vscode` to reuse the completed build. Extension availability can differ from Microsoft's VS Code distribution.

## Open a stack

Press **⇧⌘P**, run **Git: Peel the Stack** and enter one of these.

- The address of a public GitHub pull request, such as [this PyTorch stack](https://github.com/pytorch/pytorch/pull/210511). For a stack made with ghstack, any member works. For pull requests that build on each other's branches, use the top one.
- `main..HEAD` for one layer per commit along the first-parent history. A merge counts as one layer.
- Branches or commits in order, starting with the base, such as `main, parser, formatter, ui`. Each one must build on the one before it.

## Read it

- Press **Enter** to fold the list into one diff. Point at a changed line to see which layer changed it last.
- Click a number to see only that layer. Or pull it to the right, then drag up and down to go through the others. **↑** and **↓** do the same from the keyboard.
- **Esc** returns to the combined diff, then to the list.
- The folding follows the editor's reduced-motion setting.

## Edit and take notes

Click into the code to select, edit, undo or use Find. **⌥F5** and **⇧⌥F5** go between changes. Click beside a line and choose **Save Local Note** to keep a note.

**⌘S saves your edits to a review copy inside the editor. It never changes your checkout or posts to GitHub.** Open the same stack again to see the saved edits, and use the same folder to see your notes. If the stack gets new commits, it opens fresh. Your older edits stay with the older commits. Reopen the same commits in the same order to see them.

When two windows edit the same review copy, the last confirmed save counts. If another window saves first, or you reopen an unsaved draft after a restart, the editor may ask before replacing a different saved copy. Choose **Cancel** to keep editing the draft or **Overwrite** to replace the saved copy. If it changes again while you decide, save again to review the new version. If the text already matches, there’s nothing to replace.

## GitHub and privacy

For a pull request, the editor reads the public details from `api.github.com` and downloads the commits from `github.com` with Git. If you're already signed in to GitHub in the editor, it uses that sign-in for the details without asking. Otherwise [GitHub's limit for signed-out requests](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) applies. If you reach it, the editor shows when to try again, or opens the last saved version of the stack.

The 21 pull requests in the PyTorch example opened in about 13 seconds on one GitHub-hosted Mac. On another run the download timed out. If that happens, check your connection and run **Git: Peel the Stack** again. The editor keeps downloaded objects and reuses a complete stack for an hour. After that, if GitHub is unreachable or a download times out, the editor can still open the last complete stack. A notice tells you when the changes may be out of date.

Local stacks don't use the network. They need a trusted folder and the built-in Git extension.

## Limits

The editor counts skipped binary files, non-UTF-8 files and submodules. It also skips changes to file permissions alone without adding them to that count. A renamed file shows as one deleted and one added file. If the base branch has moved on since a pull request was opened, the diff can differ from the one on GitHub. Your own edits don't change which layer a line belongs to. Large stacks need more memory.

## Remove

Save your work, close My Code and run `npx an-mod@latest remove vscode-peel-stack --repo vscode` for a managed install. Reopen the app to build the resulting branch. Your private profile stays on disk.

## Files and complete removal

My Code uses your normal home directory, shell setup, Git configuration and macOS keychain. The default install uses the following locations.

- `~/.agent-native/apps/vscode/` contains the source and all builds. Inside it, `.git/agent-native/launch/` holds each compiled revision. `.git/agent-native/vscode/` holds the build home, settings, extensions, logs and shared data.
- `~/.my-code-dev/argv.json` stores startup options. All My Code development builds under your account can use this file.
- `~/.agent-native/mods/apps/` stores a registration JSON file whose `root` points to the install. The CLI shares its download cache in `~/.agent-native/mods/objects/` across apps. npm can also cache tools in its own cache.
- VS Code's built-in agent features can create or update `~/.codex/`, `~/.claude/`, `~/.claude.json` and `~/.copilot/` when the editor starts. Other tools use these too, so leave them in place when you remove My Code.

Downloaded commits are in `.git/agent-native/vscode/data/User/globalStorage/vscode.git/peel/` and your review copies are in `peel-edits/` beside it. You can delete the first folder at any time.

Each review copy is a plain text file named for the repository, ordered commits, file and side of the diff. Copies from earlier versions that didn’t track the full stack stay in this folder. The editor doesn’t migrate those copies or their notes to the new stack. Older `.lock` files may contain recoverable text. They no longer block saves.

The editor uses `.writes.sqlite` to coordinate saves and `.pending` while writing. A crash releases the lock automatically. The next save clears any unfinished write. Leave both files in place while the editor is running.

If the editor reports that the save database is damaged, use **Save As** to keep your text. Close all editor windows, then delete only the `.writes.sqlite` file at the full path shown in the error. Your saved review copies are separate. Keep the rest of `peel-edits/` intact.

To remove the entire install, save any work you want to keep, sign out of extensions, and quit My Code. Delete the managed `vscode` folder above and only the registration file with that matching `root`. If you chose another install directory, use its actual path. Keep separately managed source repositories. Delete `~/.my-code-dev/` only after removing your last My Code build. Leave shared caches in place if other apps use them. Removing the files does not erase saved keychain entries.
