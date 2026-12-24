# Live Component for VS Code

Hold **Command** and drag a number in a React component. Watch the rendered result change just below the code, then undo the whole drag in one step.

![Before dragging, swell is 2.00 and the preview shows a 2.0 ft wave](assets/preview-1.webp)
![After dragging, swell is 9.00 and the preview shows a 9.0 ft wave](assets/preview-2.webp)

## Install on macOS

Have **12 GB of free disk space**. The first install takes about **5 minutes** and uses about 7 GB, measured on a standard GitHub Mac with an M-series chip. Opening it again takes a few seconds. The CLI compiles [Code - OSS 1.151.1](https://github.com/microsoft/vscode/tree/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d) from source under its MIT license. You need internet access, Git with an author identity, Node.js 22.18 or newer, npm and Xcode Command Line Tools. The build uses Node 24 and pnpm 12.26.0, which the CLI caches through npm if needed. The build also downloads files from GitHub. If it reports GitHub's hourly download limit, wait an hour or set `GITHUB_TOKEN`, then run the command again.

```sh
npx an-mod@latest vscode vscode-live-component
```

This command installs Live Component in its own Code - OSS build. Choose the default location for a separate checkout. The editor opens as **My Code** with private settings and extensions. Use `npx an-mod@latest open vscode` to reuse the completed build.

## Start the component server

Use a trusted React 19 project with Vite and its React plugin installed. The installer prints **In your trusted Vite project, start Live Component with** followed by a complete `node '…/scripts/live-component.mjs'` command. Copy that line exactly. In a terminal at your project root, paste it instead of starting Vite as usual. If you lose the line, run `npx an-mod@latest open vscode` to print it again. Use the new command after changing the mod stack.

The script runs your project’s Vite configuration on the loopback interface. Use port 5173 or set `liveComponent.port` in My Code to match your Vite server. Stop the server with Control-C when you finish.

## Use

1. Open that same trusted project folder in the modified editor. Place the caret inside a JSX tag or named function component in a saved `.jsx` or `.tsx` file.
2. Choose **Toggle Live Component** from the editor title bar or Command Palette. The component scrolls with the code and adjusts to its content. Use the close button or repeat the command to remove it.
3. Hold **Command** and drag a number horizontally. Three pixels change the last decimal digit by one. Hold **Shift** for ten times the step or **Option/Alt** for one tenth. Plain clicks and text selection keep their normal behavior. **Escape** cancels. Releasing the pointer makes one edit. Undo and redo also update the component.

## Scope

Only use this with trusted code and a trusted local Vite server. The open file, including unsaved changes, goes to that project’s loopback server while the component is open. The launcher transforms the source in memory. Drag updates go straight to the mounted React component. The editor does not save the file on your behalf.

The first version targets local Vite projects served from the root path. It supports named, top-level React functions and arrow components that can render without required arguments. A directly nested JSX tag can use local bindings from its owner. More complex scopes, such as map callbacks, render the owner. App-level providers, router state, global styles from a separate entry file and data loaders are not automatically recreated. Import required styles in the component tree.

Decimal literals and common quoted dimensions such as `"14px"`, `"1.5rem"` and `"50%"` are supported in the active component. React state initializers and memoized values still obey their usual React semantics. Other edits trigger a new transform and can remount the component. A compact in-place error replaces a failed render. Content taller than 720 pixels scrolls inside the editor zone.

## Development checks

These commands run from the modded source checkout. The screenshots show a development build.

```sh
node --test scripts/live-component/instrument.test.mjs
pnpm run test-node --run src/vs/workbench/contrib/liveComponent/test/common/numberDrag.test.ts
pnpm run typecheck-client
```

## Remove

Save your work, stop the server and close My Code. Run `npx an-mod@latest remove vscode-live-component --repo vscode` for a managed install and reopen the editor to build the resulting branch.

## Files and complete removal

My Code uses your normal home directory, shell setup, Git configuration and macOS keychain. The default install keeps these files:

- `~/.agent-native/apps/vscode/` contains the source and all builds. Inside it, `.git/agent-native/launch/` holds each compiled revision. `.git/agent-native/vscode/` holds the build home, settings, extensions, logs and shared data.
- `~/.my-code-dev/argv.json` stores startup options. All My Code development builds under your account can use this file.
- `~/.agent-native/mods/apps/` stores a registration JSON file whose `root` points to the install. The CLI shares its download cache in `~/.agent-native/mods/objects/` across apps. npm can also cache tools in its own cache.
- VS Code's built-in agent features can create or update `~/.codex/`, `~/.claude/`, `~/.claude.json` and `~/.copilot/` when the editor starts. Other tools use these too, so leave them in place when you remove My Code.

To remove the entire install, save any work you want to keep, sign out of extensions, stop companion servers and quit My Code. Delete the managed `vscode` folder above and only the registration file with that matching `root`. If you chose another install directory, use its actual path. Keep separately managed source repositories. Delete `~/.my-code-dev/` only after removing your last My Code build. Leave shared caches in place if other apps use them. Removing the files does not erase saved keychain entries.
