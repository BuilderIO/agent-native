// This extension only exists in the disposable runner's private extensions folder.
const vscode = require("vscode");
const fs = require("node:fs");
const path = require("node:path");
exports.activate = async () => {
  const dir = __dirname;
  const commands = await vscode.commands.getCommands(true);
  const ids = ["editor.action.toggleLiveComponent"];
  fs.writeFileSync(
    path.join(dir, "commands.json"),
    JSON.stringify(ids.filter((id) => commands.includes(id))),
  );
  const terminal = vscode.window.createTerminal({
    name: "Check shell identity",
  });
  terminal.show();
  await terminal.processId;
  const file = path.join(dir, "shell.txt").replaceAll("'", "'\\''");
  terminal.sendText(
    `{ echo "$HOME"; git config --global user.name; } > '${file}'`,
  );
};
