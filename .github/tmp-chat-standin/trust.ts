// Trusts one made-up test folder in a throwaway profile. Workspace Trust itself stays on, and no prompt is clicked.
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export function trustOnly(sharedDataDir: string, folder: string): void {
  if (
    fs.realpathSync(folder) !== folder ||
    !/^\/private\/tmp\/(cs|mc)-/.test(folder)
  )
    throw Error("check");
  const dir = path.join(sharedDataDir, "sharedStorage");
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, "state.vscdb");
  if (fs.existsSync(file)) throw Error("check");
  const db = new DatabaseSync(file);
  try {
    db.exec(
      "PRAGMA user_version = 1; CREATE TABLE ItemTable (key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB);",
    );
    db.prepare("INSERT INTO ItemTable VALUES (?, ?)").run(
      "content.trust.model.key",
      JSON.stringify({
        uriTrustInfo: [
          { uri: { $mid: 1, path: folder, scheme: "file" }, trusted: true },
        ],
      }),
    );
  } finally {
    db.close();
  }
}

// Asks the running app, so a flag or setting that turned the protection off would show.
export async function sandboxed(app: any): Promise<boolean> {
  return app.evaluate(({ app }: any) => {
    const pages = app.getAppMetrics().filter((m: any) => m.type === "Tab");
    return (
      !["no-sandbox", "disable-gpu-sandbox"].some((s) =>
        app.commandLine.hasSwitch(s),
      ) &&
      pages.length > 0 &&
      pages.every((m: any) => m.sandboxed === true)
    );
  });
}
