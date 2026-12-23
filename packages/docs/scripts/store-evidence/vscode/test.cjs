const vscode = require("vscode");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { performance } = require("node:perf_hooks");
const median = (a) => {
  const v = [...a].sort((x, y) => x - y);
  return Number(v[(v.length - 1) / 2].toFixed(2));
};
exports.run = async () => {
  const dir = vscode.workspace.workspaceFolders[0].uri.fsPath;
  const report = {
    utc: new Date().toISOString(),
    app: vscode.env.appName,
    version: vscode.version,
    cpu: os.cpus()[0].model,
    platform: os.platform(),
    arch: os.arch(),
    osRelease: os.release(),
    runs: [],
    medians: [],
  };
  const out = path.join(dir, "report.json");
  try {
    const sizes = [1, 10, 50];
    for (let trial = 0; trial < 6; trial++) {
      for (const MiB of sizes
        .slice(trial % 3)
        .concat(sizes.slice(0, trial % 3))) {
        const uri = vscode.Uri.file(
          path.join(dir, "sample-" + MiB + "-" + trial + ".txt"),
        );
        const start = performance.now();
        const doc = await vscode.workspace.openTextDocument(uri);
        const loaded = performance.now();
        const editor = await vscode.window.showTextDocument(doc, {
          preview: false,
          preserveFocus: true,
        });
        const shown = performance.now();
        if (doc.lineCount !== MiB * 8192 + 1 || doc.languageId !== "plaintext")
          throw Error("Expected plain text and full line count");
        const edits = [];
        for (let k = 0; k < 11; k++) {
          const pos = new vscode.Position(0, 0);
          const v = doc.version;
          const begin = performance.now();
          const ok = await editor.edit((builder) => builder.insert(pos, "A"));
          const elapsed = performance.now() - begin;
          if (
            !ok ||
            doc.version !== v + 1 ||
            !doc.lineAt(0).text.startsWith("A".repeat(k + 1))
          )
            throw Error("Insert not applied");
          edits.push(elapsed);
        }
        const row = {
          trial,
          MiB,
          loadMs: loaded - start,
          showMs: shown - loaded,
          openMs: shown - start,
          insertMs: edits,
        };
        report.runs.push(row);
        fs.writeFileSync(
          path.join(dir, "interim.json"),
          JSON.stringify(report),
        );
        await vscode.commands.executeCommand(
          "workbench.action.revertAndCloseActiveEditor",
        );
        if (!doc.isClosed && doc.isDirty)
          throw Error("Document failed to close");
      }
    }
    for (const MiB of sizes) {
      const rows = report.runs.filter((r) => r.MiB === MiB && r.trial !== 0);
      report.medians.push({
        MiB,
        openMs: median(rows.map((r) => r.openMs)),
        insertMs: median(rows.flatMap((r) => r.insertMs)),
      });
    }
  } catch (err) {
    report.error = err.message;
    throw err;
  } finally {
    fs.writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
  }
};
