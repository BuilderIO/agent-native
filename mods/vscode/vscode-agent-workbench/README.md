# Agent Workbench for VS Code

Keep your code and chat side by side. Use **Agents Window** in the title bar to browse sessions in a separate window, then switch back to the editor with **Command+E**. The pictures and clip show a made-up project.

## Install on macOS

```sh
npx an-mod@latest vscode vscode-agent-workbench
```

The command builds [Code - OSS 1.151.1](https://github.com/microsoft/vscode/tree/5333c1dd678257d8b3d71cbd683e0923ad2d3d0d) under its MIT license and opens it as **My Code**. It leaves your existing VS Code installation alone. You need Git with an author identity, Node.js 22.18 or newer, npm, Xcode Command Line Tools, and internet access. We recommend 12 GB of free disk space. On a clean GitHub Mac, the install took about four and a half minutes and used 7 GiB. The CLI uses Node 24 and pnpm 12.26.0 and caches missing tools through npm. Run `npx an-mod@latest open vscode` to reopen the current build.

## What changes

- **Editor.** The dark theme, smaller text, narrower toolbars and hidden activity bar and minimap make room for chat. Files open in permanent tabs and long lines wrap by default.
- **Chat.** Press **Command+I** to open chat. Select code and press **Command+L** to attach it. Press **Command+K** in the editor to start an inline edit. In the editor window, the row with the agent and its permissions is hidden while the permissions are at their default. To show it, choose **Toggle Session Controls** in the chat's **…** menu. In that window, it stays visible with any other permissions, in modes such as Plan, while the permissions load, while remote connections are on, and when `chat.tools.global.autoApprove` is on.
- **Shortcuts.** In the editor window, VS Code's own **Command+K** combinations start with **Command+R** instead, because **Command+K** starts an inline edit. For example, Keyboard Shortcuts is **Command+R Command+S**.
- **Agents.** Press **Command+E** to switch windows. The Agents window groups sessions and shows their status. Models that offer reasoning effort can show that choice next to the model name.

To stay compact, the look hides some standard buttons and rows. Most stay available through the Command Palette, menus or settings. For the rest, turn the look off.

The look is made for dark themes. In light and high contrast themes, both windows show VS Code's standard look and shortcuts, so shortcuts change with the theme too. Only Automations and workspaces stay on in the Agents window, and pane sizes can stay as they are. The look comes back with the next dark theme. With a light theme from an extension, the look can show briefly on the very first start. Explicit settings can override defaults. Chat and agent features require a compatible provider and may require sign-in. The mod does not supply an account, credits or a model. Available extensions may differ from Microsoft's distribution.

## Before files go back

**Start Over**, **Restore Checkpoint**, **Restore to Last Checkpoint**, **Undo Requests**, **Undo Last Edit**, **Redo Last Edit**, **Redo** in the chat and sending an edited message can all change files on your disk. With this mod, VS Code first shows which files would change and marks the ones that also have changes the agent didn't make. **Cancel** changes nothing. This works with the look on or off.

- **You can't turn off the question when your own changes could get lost.** The same goes when some earlier contents weren't recorded. "Don't ask again" only covers the other cases. Undo Last Edit, Redo Last Edit and Redo ask only in those two cases.
- **Codex.** VS Code often can't tell your changes from Codex's if you save a file while Codex is working. So with Codex it asks each time files go back.
- **If a file changes while the question is open**, nothing is restored. VS Code checks again and asks again.
- **If a file or its earlier contents can't be read**, VS Code names it and changes nothing.
- **If a file can't be written**, VS Code gives the files it already wrote their contents back and says so. You can then try again. It leaves a file alone if another program may have changed it, or if a write broke off halfway, and names that file. Undo or Redo can then recover the agent's version.
- **If the agent is still working**, VS Code asks whether to stop it first.

The **Keep** and **Undo** buttons in the bar above the chat input are something else: they review the agent's current changes and don't go back to an earlier message. The mod doesn't change them.

Known limits:

- Text you haven't saved in another window can't be checked. Save it first.
- A change saved in the same instant as the restore can still be lost. Commit work you can't afford to lose.
- Files are deleted last. If one can't be deleted, the ones already deleted stay deleted, and VS Code says that not everything was restored. Redo can bring them back.
- If VS Code closes or crashes during a restore, some files may be restored and others not. Nothing is put back automatically.
- The old contents of the files being replaced stay in memory until the restore ends. Restoring many large files needs that much memory.
- If Codex only renamed a file, the new name stays after a restore.
- If the earlier contents of a file weren't recorded, a restore only brings back missing files. It overwrites and deletes nothing. The question says that some changes stay as they are.

## What goes to the agent

- **New chats.** Until you pick an agent yourself, a new chat in the editor starts with Codex, or with Claude if Codex isn't available. The agent has to be in the agent picker, work without a Copilot sign-in and not be blocked by a policy. If neither qualifies, VS Code's own default applies. Agents on remote hosts that are set for the workspace come before the local ones, and Copilot comes first when a setting makes it the default or a policy requires it.
- **Command+K.** An inline edit sends Codex or Claude your instruction, the selected code, up to 2,000 characters on each side of it and the name of the language. If you ask again, it also sends the previous proposal. If neither is available, VS Code's own inline chat opens instead. In files that are excluded from AI, the inline edit box is disabled.
- **Open file.** With Codex and Claude, VS Code may send the file you have open even when its chip looks as if it isn't included. If the open file is excluded from AI, VS Code may send the file you had open before it. This is how VS Code itself works. To stop both, turn off `chat.implicitContext.includeActiveEditor`. Code you select and files you attach are still sent. This setting is off by default in the Agents window.

## Turn the look off

In Settings, search for `@id:workbench.agentWorkbench` and clear **Workbench: Agent Workbench**. You can also set `"workbench.agentWorkbench": false` in User Settings JSON. Turning it off brings back VS Code's standard look and settings. Pane sizes, open panes and the current chat's agent can stay as they are. You don't need to rebuild. Set it to `true` to turn the look back on.

## Get a newer version

A new version of the mod doesn't install by itself. Save your work, quit My Code and replace the mod:

```sh
npx an-mod@latest remove vscode-agent-workbench --repo vscode
npx an-mod@latest vscode vscode-agent-workbench
```

Your My Code settings and extensions stay. If you changed VS Code's source yourself, those changes stay where you made them. Only changes you committed to the mod's branch become part of the new build.

## Remove the mod

Save your work and quit My Code. For a managed installation, run the following commands to remove the mod and rebuild with your remaining mods.

```sh
npx an-mod@latest remove vscode-agent-workbench --repo vscode
npx an-mod@latest open vscode
```

Your settings and extensions remain in the My Code profile. Remove any explicit `workbench.agentWorkbench` setting if you no longer use the mod. See the [VS Code install and removal guide](../../../packages/mods/README.md) for custom locations and profile details.
