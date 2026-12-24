// Installed only in the GitHub runner's disposable VS Code profile. Sends no chat and signs in nowhere.
const vscode = require("vscode");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");

const command = (id, ...args) => vscode.commands.executeCommand(id, ...args);
const file = (name) => path.join(__dirname, name);
const get = (key) => vscode.workspace.getConfiguration().get(key);
/** The person's own setting. `workbench.skin` says whether the look is on now, and follows it. */
const setLook = (value) =>
  vscode.workspace
    .getConfiguration()
    .update(
      "workbench.agentWorkbench",
      value,
      vscode.ConfigurationTarget.Global,
    );
const state = () => ({
  look: get("workbench.skin") ?? null,
  minimap: get("editor.minimap.enabled"),
  activityBar: get("workbench.activityBar.location"),
});
async function until(name, test) {
  for (let i = 0; i < 300; i++) {
    if (test()) return;
    await delay(100);
  }
  throw new Error("Timed out: " + name);
}
const on = () => {
  const s = state();
  return s.look === true && s.minimap === false && s.activityBar === "hidden";
};
const off = () => {
  const s = state();
  return s.look === false && s.minimap === true && s.activityBar !== "hidden";
};
async function capture(name) {
  await delay(3000);
  fs.writeFileSync(file(name + ".ready"), JSON.stringify({ name, ...state() }));
  await until(name + " picture", () => fs.existsSync(file(name + ".captured")));
}

async function use() {
  const folder = file("sample");
  fs.mkdirSync(folder);
  const price = path.join(folder, "price.ts");
  fs.writeFileSync(price, "export const price = 10;\n");
  const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(price));
  const editor = await vscode.window.showTextDocument(doc);
  await until("look on", on);
  await capture("01-look-on");

  const end = doc.positionAt(doc.getText().indexOf(";"));
  editor.selection = new vscode.Selection(end, end);
  await command("type", { text: "99" });
  assert.equal(await doc.save(), true);
  assert.equal(
    fs.readFileSync(price, "utf8"),
    "export const price = 1099;\n",
  );
  await capture("02-edited-and-saved");

  await setLook(false);
  await until("look off", off);
  await capture("03-look-off");
  await setLook(undefined);
  await until("look on again", on);
  await capture("04-look-on-again");
  await command("workbench.action.openAgentsWindow");
  await capture("05-agents-window");
}

exports.activate = async () => {
  // The Agents window may load this extension too. Only the first editor window reports.
  try {
    fs.writeFileSync(file("active"), "", { flag: "wx" });
  } catch {
    return;
  }
  const commands = await vscode.commands.getCommands(true);
  fs.writeFileSync(
    file("state.json"),
    JSON.stringify({
      ...state(),
      command: commands.includes("editor.action.inlineEditProposal"),
    }),
  );
  if (fs.existsSync(file("complete")) || state().look === null) return;
  try {
    await until("start", () => fs.existsSync(file("start")));
    await use();
    fs.writeFileSync(file("complete"), "ok");
  } catch (error) {
    fs.writeFileSync(file("failed"), String(error.message));
  }
};
