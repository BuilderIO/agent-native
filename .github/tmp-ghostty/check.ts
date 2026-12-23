import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

assert.equal(process.env.GITHUB_ACTIONS, "true");
assert.equal(process.arch, "arm64");
const tmp = process.env.RUNNER_TEMP!;
const out = join(tmp, "evidence");
const cli = resolve("packages/mods/dist/cli.js");
const mod = "ghostty-tag-agent";
const patch = resolve("mods/ghostty", mod, "changes.patch");
const base = "83fb95624b0439ee660c2679b43b38c8b63769cd";
const work = realpathSync(tmp);
const zsh = join(work, "zsh");
mkdirSync(zsh);
// Fixed names only. The public summary shows how far the run got.
const passed = (name: "install" | "build" | "picker" | "reopen" | "remove") =>
  appendFileSync(join(tmp, "passed"), name + "\n");
writeFileSync(join(zsh, ".zshrc"), [
  "unset HISTFILE",
  "PROMPT='ghostty ❯ '",
  "RPROMPT=''",
  "",
].join("\n"));
const env = {
  ...process.env,
  ZDOTDIR: zsh,
  SHELL: "/bin/zsh",
  GIT_AUTHOR_NAME: "Local build",
  GIT_AUTHOR_EMAIL: "build@example.invalid",
  GIT_COMMITTER_NAME: "Local build",
  GIT_COMMITTER_EMAIL: "build@example.invalid",
};
function invoke(...args: string[]) {
  return JSON.parse(execFileSync(process.execPath, [cli, ...args, "--json"], {
    cwd: args[0] === "install" ? work : root,
    env,
    encoding: "utf8",
    timeout: 32 * 60_000,
  }));
}
const install = invoke("install", "ghostty", "--no-setup");
assert.equal(install.base, base);
passed("install");
const root = install.root;
const profile = join(root, ".git/agent-native/ghostty");
mkdirSync(profile, { recursive: true });
writeFileSync(join(profile, "config.ghostty"), [
  "title = ghostty", "command = direct:/bin/zsh -i", "shell-integration = zsh",
  "font-size = 19", "window-width = 45", "window-height = 7",
  "window-save-state = never", "auto-update = off", "",
].join("\n"));
const run = (program: string, ...args: string[]) =>
  execFileSync(program, args, { cwd: root, encoding: "utf8", timeout: 40_000 });
const windowTool = join(tmp, "window");
const first = invoke("ghostty", mod);
const binary = join(first.cwd, "macos/build/ReleaseLocal/GhosttyTag.app/Contents/MacOS/ghostty");
function inspect(app: typeof first, action: string) {
  assert.equal(app.launch[0], binary);
  assert.equal(app.cwd, join(root, ".git/agent-native/launch", first.commit));
  const pid = String(app.pid);
  try {
    run(windowTool, action, pid, out);
  } finally {
    run(windowTool, "quit", pid, out);
  }
}
assert.equal(first.mod, mod);
writeFileSync(join(tmp, "ghostty-source"), first.cwd);
run("git", "-C", first.cwd, "apply", "--reverse", "--check", patch);
const stamp = statSync(binary).mtimeMs;
passed("build");
try {
  inspect(first, "capture");
  passed("picker");
  const again = invoke("open", "ghostty");
  inspect(again, "inspect");
  assert.equal(statSync(binary).mtimeMs, stamp);
  passed("reopen");
} finally {
  const removed = invoke("remove", mod, "--repo", root);
  assert.deepEqual(removed.mods, []);
  assert.equal(removed.stock, removed.payload);
  run("git", "diff", "--exit-code", base, removed.commit, "--", ".", ":!.agent-native/mods.lock.json");
  assert.equal(run("git", "status", "--porcelain"), "");
  writeFileSync(join(out, "remove.txt"), "Clean source after removal\n");
  passed("remove");
}
writeFileSync(join(out, "install.txt"), "Installed, built, opened, captured and reopened without rebuilding.\n");
