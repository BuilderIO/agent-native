const vscode = require("vscode"),
  fs = require("fs"),
  { performance } = require("perf_hooks");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
exports.run = async () => {
  const dir = vscode.workspace.workspaceFolders[0].uri.fsPath,
    file = dir + "/sample-10-0.txt";
  const report = { runs: [], version: vscode.version };
  try {
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(file));
    const editor = await vscode.window.showTextDocument(doc, {
      preview: false,
      preserveFocus: false,
    });
    await wait(1200);
    let expected = fs.readFileSync(file);
    for (let i = 0; i < 12; i++) {
      const begin = performance.now();
      if (
        !(await editor.edit((builder) =>
          builder.insert(new vscode.Position(0, 0), "a"),
        ))
      )
        throw Error("insert failed");
      await wait(5);
      const saved = doc.save();
      while (
        performance.now() - begin < 3000 &&
        fs.statSync(file).size !== expected.length + 1
      )
        await wait(1);
      const ms = performance.now() - begin;
      expected = Buffer.concat([Buffer.from("a"), expected]);
      const found = fs.readFileSync(file);
      await saved;
      if (!expected.equals(found))
        throw Error("verification failed: " + found.length);
      report.runs.push(ms);
      await wait(400);
    }
    report.medians = [report.runs.slice(1).sort((a, b) => a - b)[5]];
  } catch (err) {
    report.error = err.message;
    throw err;
  } finally {
    fs.writeFileSync(dir + "/report.json", JSON.stringify(report, null, 2));
  }
};
