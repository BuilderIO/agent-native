// Shared runtime embedded in both standalone RSCode extensions.
export const rscodeGitRuntime = String.raw`
const cp = require("node:child_process");
function execGit(cwd, args) {
  if (vscode.workspace.isTrusted === false) throw new Error("Trust the workspace before comparing revisions.");
  if (args[0] === "diff" || args[0] === "show") args.splice(1, 0, "--no-ext-diff", "--no-textconv");
  return new Promise((resolve, reject) => {
    cp.execFile(
      "git",
      args,
      { cwd, timeout: 30000, maxBuffer: MAX_DIFF_BYTES, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } },
      (err, stdout, stderr) => {
        if (err) {
          reject(new Error((stderr || err.message || "git failed").trim()));
          return;
        }
        resolve(stdout);
      },
    );
  });
}

async function commitId(cwd, ref) {
  const sha = (await execGit(cwd, ["rev-parse", "--verify", "--end-of-options", ref + "^{commit}"])).trim();
  if (!/^[0-9a-f]{40,64}$/.test(sha)) throw new Error("Choose a single Git commit.");
  return sha;
}

async function resolveGitRoot() {
  const folders = vscode.workspace.workspaceFolders || [];
  if (!folders.length) return null;
  const roots = [];
  for (const folder of folders) {
    try {
      const top = (await execGit(folder.uri.fsPath, ["rev-parse", "--show-toplevel"])).trim();
      if (top && !roots.includes(top)) roots.push(top);
    } catch {
      continue; // A workspace can also contain non-Git folders.
    }
  }
  if (!roots.length) return null;
  if (roots.length === 1) return roots[0];
  const picked = await vscode.window.showQuickPick(
    roots.map((r) => ({ label: path.basename(r), description: r, root: r })),
    { placeHolder: "Select repository to review" },
  );
  return picked ? picked.root : null;
}

async function detectDefaultBase(cwd) {
  for (const ref of ["main", "master", "origin/main", "origin/master"]) {
    try {
      await execGit(cwd, ["rev-parse", "--verify", "--quiet", ref]);
      return ref;
    } catch {
      continue; // Probe the next default branch name.
    }
  }
  return null;
}

`;
