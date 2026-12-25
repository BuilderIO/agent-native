# Canvas for VS Code

Press **Control-Command-M** on Mac or **Ctrl+Alt+Space** elsewhere to spread your open files across a zoomable canvas. Follow an import to another editor, change the code there, then press the shortcut again to return to tabs. The cards use the same editors, so unsaved changes and undo history travel with you.

![Open files as cards on one canvas, joined by their import lines](assets/preview-1.webp)
![The view zoomed in on one of the cards](assets/preview-2.webp)

## Install on macOS

Have **12 GB of free disk space**. The first install takes about **5 minutes** and uses about 7 GB, measured with Live Component on a standard GitHub Mac with an M-series chip. Opening it again takes a few seconds. The CLI compiles [Code - OSS 1.151.1](https://github.com/microsoft/vscode/tree/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d) from source under its MIT license. You need internet access, Git with an author identity, Node.js 22.18 or newer, npm and Xcode Command Line Tools. The build uses Node 24 and pnpm 12.26.0, which the CLI caches through npm if needed. The build also downloads files from GitHub. If it reports GitHub's hourly download limit, wait an hour or set `GITHUB_TOKEN`, then run the command again.

```sh
npx an-mod@latest vscode vscode-canvas
```

Choose the default location for a separate checkout. The app opens as **My Code** with private settings and extensions. Run `npx an-mod@latest open vscode` to reuse the completed build. Extension availability can differ from Microsoft's VS Code distribution.

## Use the canvas

- Open several text files. You can also toggle the canvas from **View → Appearance → Toggle Canvas** or **View: Toggle Canvas** in the Command Palette.
- Drag a file label to move a card. Drag its bottom-right corner to resize it. Drag empty space to pan. Pinch or hold ⌘ while scrolling to zoom around the pointer.
- Double-click a card in the overview to zoom in. Double-click its label to return to tabs with that editor selected. Use the percentage button to fit everything again.
- Use VS Code's group navigation commands to switch editors. Press **Command+Shift+2** on Mac or **Ctrl+Shift+2** elsewhere to zoom to the active editor. Use **Command+Shift+1** or **Ctrl+Shift+1** to fit all files. Canvas follows the workbench's reduced-motion preference.
- Find keeps its Replace One shortcut. On Windows and Linux, suggestions and the focused terminal keep **Ctrl+Alt+Space**, and the terminal keeps **Ctrl+Shift+2**. You can still use the Canvas commands from the Command Palette.
- Rename a symbol or bring up parameter hints and suggestion details directly on a card. These popups use the card’s zoom level.
- Open a file from Explorer or use **Go to Definition** to bring a new text editor onto the canvas. Definition lookup requires a working language service. Save files as usual.

## What to expect

Canvas is quick with about five files. Large sets are slow because each card loads a real editor. On a four-core cloud machine without a graphics card, opening 20 files took over 4 seconds and opening 60 took over 20 seconds.

Some map extensions show their own copies of your files. Canvas moves VS Code’s real editor groups. It works best with text files and text diffs in one window. Embedded pages and notebooks haven’t been tested for use on the canvas. A hover may fail to appear immediately after you dismiss a context menu. Return to tabs before closing the window to keep your latest tab changes. Card positions and zoom last only until you return to tabs.

Lines connect open files using relative JavaScript and TypeScript imports, exports and `require` calls, local HTML links, CSS imports, quoted C/C++ includes and simple relative Python imports. Aliases and package names may have no line. Canvas skips files over 1,048,576 characters. Matching text in comments can produce extra lines.

Install Canvas only once. You can use Canvas with Pull Request Map. The Agents mod already includes Canvas, so install only one of the two.

## Remove

To remove Canvas, save your files, close My Code and run `npx an-mod@latest remove vscode-canvas --repo vscode` for a managed install. Reopen the app to build the resulting branch. Your private profile stays on disk.

## Files and complete removal

My Code uses your normal home directory, shell setup, Git configuration and macOS keychain. The default install uses the following locations.

- `~/.agent-native/apps/vscode/` contains the source and all builds. Inside it, `.git/agent-native/launch/` holds each compiled revision. `.git/agent-native/vscode/` holds the build home, settings, extensions, logs and shared data.
- `~/.my-code-dev/argv.json` stores startup options. All My Code development builds under your account can use this file.
- `~/.agent-native/mods/apps/` stores a registration JSON file whose `root` points to the install. The CLI shares its download cache in `~/.agent-native/mods/objects/` across apps. npm can also cache tools in its own cache.
- VS Code's built-in agent features can create or update `~/.codex/`, `~/.claude/`, `~/.claude.json` and `~/.copilot/` when the editor starts. Other tools use these too, so leave them in place when you remove My Code.

To remove the entire install, save any work you want to keep, sign out of extensions, and quit My Code. Delete the managed `vscode` folder above and only the registration file with that matching `root`. If you chose another install directory, use its actual path. Keep separately managed source repositories. Delete `~/.my-code-dev/` only after removing your last My Code build. Leave shared caches in place if other apps use them. Removing the files does not erase saved keychain entries.
