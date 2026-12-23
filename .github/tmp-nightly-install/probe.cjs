// Only reports the presence of commands. Never requests a session or opens a prompt.
const vscode = require("vscode");
const fs = require("node:fs");
const path = require("node:path");

exports.activate = async () => {
  const file = path.join(__dirname, "state.json");
  try {
    const ids = await vscode.commands.getCommands(true);
    const state = {
      canvas: ids.includes("workbench.action.toggleEditorCanvas"),
      live: ids.includes("editor.action.toggleLiveComponent"),
      trust: vscode.workspace
        .getConfiguration("security.workspace.trust")
        .get("enabled"),
    };
    if (vscode.workspace.workspaceFolders?.length) {
      const folders = vscode.workspace.workspaceFolders;
      state.project = folders.length === 1 && folders[0].name === "harbor";
      state.trusted = vscode.workspace.isTrusted;
      state.signedOut = true;
      for (const id of ["github", "microsoft"]) {
        if ((await vscode.authentication.getAccounts(id)).length)
          state.signedOut = false;
      }
    }
    fs.writeFileSync(file + ".tmp", JSON.stringify(state));
    fs.renameSync(file + ".tmp", file);
  } catch {
    fs.writeFileSync(file, "{}");
  }
};
