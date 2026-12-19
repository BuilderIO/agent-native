import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const provider = process.argv[2];
if (provider !== "codex" && provider !== "claude") process.exit(1);
const request = readFileSync(0, "utf8");
const unsafe = /[\p{C}\p{Zl}\p{Zp}]/u;
if (!request.trim() || request.length > 2000 || unsafe.test(request))
  process.exit(1);

const instruction =
  "Suggest one safe macOS zsh command. Never run it or use tools. " +
  "Reply with COMMAND: followed by a single command on one line, without formatting or commentary. " +
  "If unsure or unsafe, reply NONE.";
const args =
  provider === "codex"
    ? [
        "exec",
        "--ephemeral",
        "--skip-git-repo-check",
        "--ignore-user-config",
        "--sandbox",
        "read-only",
        "--disable",
        "shell_tool",
        "-c",
        "features.hooks=false",
        "-c",
        "features.codex_hooks=false",
        "-c",
        "features.connectors=false",
        "-c",
        "features.apps=false",
        "-c",
        "features.plugins=false",
        "-c",
        "features.view_image=false",
        "-c",
        "features.unified_exec=false",
        "-c",
        'web_search="disabled"',
        "--color",
        "never",
        "-",
      ]
    : [
        "-p",
        "--safe-mode",
        "--tools",
        "",
        "--strict-mcp-config",
        "--mcp-config",
        '{"mcpServers":{}}',
        "--settings",
        '{"disableAllHooks":true}',
        "--disable-slash-commands",
        "--no-session-persistence",
        "--permission-mode",
        "dontAsk",
      ];

const {
  HOME,
  USER,
  LOGNAME,
  PATH,
  TMPDIR,
  LANG,
  XDG_CONFIG_HOME,
  CODEX_HOME,
  CLAUDE_CONFIG_DIR,
} = process.env;
const cwd = mkdtempSync(join(tmpdir(), "an-ghostty-"));
try {
  const { error, status, stdout } = spawnSync(provider, args, {
    cwd,
    env: {
      HOME,
      USER,
      LOGNAME,
      PATH,
      TMPDIR,
      LANG,
      XDG_CONFIG_HOME,
      CODEX_HOME,
      CLAUDE_CONFIG_DIR,
      PWD: cwd,
    },
    input: instruction + "\nRequest: " + request,
    stdio: ["pipe", "pipe", "ignore"],
    timeout: 45_000,
    killSignal: "SIGKILL",
    maxBuffer: 16_384,
  });
  if (error || status !== 0) throw Error("No suggestion");
  const line = new TextDecoder("utf-8", { fatal: true })
    .decode(stdout)
    .replace(/\r?\n$/, "");
  const suggestion = line.startsWith("COMMAND: ") ? line.slice(9).trim() : "";
  if (
    unsafe.test(line) ||
    !suggestion ||
    suggestion.length > 1000 ||
    suggestion.includes("```")
  )
    throw Error("Invalid suggestion");
  process.stdout.write(suggestion);
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
