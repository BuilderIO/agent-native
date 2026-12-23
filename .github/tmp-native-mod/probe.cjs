// Installed only in the GitHub runner's disposable VS Code profile.
const vscode = require("vscode");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");

const toggle = "workbench.action.toggleEditorCanvas";
const command = (id, ...args) => vscode.commands.executeCommand(id, ...args);
const file = (name) => path.join(__dirname, name);
async function waitFor(name) {
  for (let i = 0; i < 600; i++) {
    if (fs.existsSync(file(name))) return;
    await delay(100);
  }
  throw new Error("Timed out waiting for " + name);
}

async function roundTrip() {
  const { window, workspace } = vscode;
  await command("workbench.action.closePanel");
  await command("workbench.action.closeSidebar");
  await command("workbench.action.closeAuxiliaryBar");
  await command("workbench.action.closeAllEditors");
  const folder = file("sample");
  fs.mkdirSync(folder);
  const price = path.join(folder, "price.ts");
  const total = path.join(folder, "total.ts");
  const original = "export const price = 10;\n";
  const edited = "export const price = 1099;\n";
  fs.writeFileSync(price, original);
  fs.writeFileSync(
    total,
    'import { price } from "./price";\n\nexport const total = price * 3;\n',
  );
  for (const name of [total, price]) {
    await window.showTextDocument(vscode.Uri.file(name), { preview: false });
  }
  const editor = window.activeTextEditor;
  const doc = editor.document;
  assert.equal(doc.fileName, price);
  const cursor = doc.positionAt(original.indexOf(";"));
  editor.selection = new vscode.Selection(cursor, cursor);
  let undo = false;
  const listener = workspace.onDidChangeTextDocument((event) => {
    if (
      event.document === doc &&
      event.reason === vscode.TextDocumentChangeReason.Undo
    )
      undo = true;
  });
  async function check(name, onCanvas, dirty) {
    await delay(1500);
    assert.equal(
      window.activeTextEditor?.document === doc,
      true,
      name + " active editor",
    );
    assert.deepEqual(
      window.tabGroups.all.map((group) => group.tabs.length),
      onCanvas ? [1, 1] : [2],
      name + " groups",
    );
    assert.equal(doc.getText(), dirty ? edited : original, name + " buffer");
    assert.equal(doc.isDirty, dirty, name + " dirty flag");
    assert.equal(fs.readFileSync(price, "utf8"), original, name + " disk");
    if (!dirty && name !== "01-tabs")
      assert(undo, "Expected an editor Undo event");
    fs.writeFileSync(
      file(name + ".ready"),
      JSON.stringify({ name, onCanvas, dirty, undo, text: doc.getText() }),
    );
    await waitFor(name + ".captured");
  }
  try {
    await check("01-tabs", false, false);
    await command("type", { text: "99" });
    await check("02-unsaved-tab", false, true);
    await command(toggle);
    await check("03-unsaved-card", true, true);
    await command("undo");
    await check("04-undo-card", true, false);
    await command(toggle);
    await check("05-returned-tabs", false, false);
  } finally {
    listener.dispose();
  }
}

exports.activate = async () => {
  const commands = await vscode.commands.getCommands(true);
  fs.writeFileSync(
    file("commands.json"),
    JSON.stringify(commands.includes(toggle) ? [toggle] : []),
  );
  const terminal = vscode.window.createTerminal({
    name: "Check shell identity",
  });
  terminal.show();
  await terminal.processId;
  const shell = file("shell.txt").replaceAll("'", "'\\''");
  terminal.sendText(
    `{ echo "$HOME"; git config --global user.name; } > '${shell}'`,
  );
  if (commands.includes(toggle) && !fs.existsSync(file("complete"))) {
    try {
      await waitFor("start");
      terminal.dispose();
      await roundTrip();
      fs.writeFileSync(file("complete"), "ok");
    } catch (error) {
      fs.writeFileSync(file("failed"), error.stack);
    }
  }
};
