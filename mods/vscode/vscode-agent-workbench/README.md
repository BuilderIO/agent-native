# Agent Workbench for VS Code

Keep your code and chat side by side. Use **Agents Window** in the title bar to browse sessions in a separate window, then switch back to the editor with **Command+E**.

## Install on macOS

```sh
npx an-mod@latest vscode vscode-agent-workbench
```

The command builds [Code - OSS 1.151.1](https://github.com/microsoft/vscode/tree/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d) under its MIT license and opens it as **My Code**. It leaves your existing VS Code installation alone. You need Git with an author identity, Node.js 22.18 or newer, npm, Xcode Command Line Tools, internet access and 12 GB free. Budget about five minutes and 7 GB for the first build, based on other VS Code mods on a GitHub Mac. The CLI uses Node 24 and pnpm 12.26.0 and caches missing tools through npm. Run `npx an-mod open vscode` to reopen the current build.

## What changes

- **Editor.** The dark theme, smaller text, narrower toolbars and hidden activity bar and minimap make room for chat. Files open in permanent tabs and long lines wrap by default.
- **Chat.** Press **Command+I** to open chat. Select code and press **Command+L** to attach it. Press **Command+K** in the editor to start an inline edit. The file you have open appears as a small chip in the message box. In Agent mode, Codex and Claude receive it with your message, as in standard VS Code, unless you click the chip to leave it out.
- **Agents.** Press **Command+E** to switch windows. The Agents window groups sessions and shows their status. Models that offer reasoning effort can show that choice next to the model name.

The look stays dark even when macOS is light. Explicit settings can override defaults. Chat and agent features require a compatible provider and may require sign-in. The mod does not supply an account, credits or a model. Available extensions may differ from Microsoft's distribution.

## Turn the look off

In Settings, search for `@id:workbench.skin` and clear **Workbench: Skin**. You can also set `"workbench.skin": false` in User Settings JSON. This restores the standard layout in both windows without rebuilding. Set it to `true` to turn the look back on.

## Remove the mod

Save your work and quit My Code. For a managed installation, run the following commands to remove the mod and rebuild with your remaining mods.

```sh
npx an-mod remove vscode-agent-workbench --repo vscode
npx an-mod open vscode
```

Your settings and extensions remain in the My Code profile. Remove any explicit `workbench.skin` setting if you no longer use the mod. See the [VS Code install and removal guide](../../../packages/mods/README.md) for custom locations and profile details.
