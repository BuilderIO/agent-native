// @effect-diagnostics nodeBuiltinImport:off -- Isolated Zed workspace opener runs in Electron main and helper scripts.
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";

import { required } from "./required.ts";

export const ZED_OPEN_WORKSPACE_MOD_ID = "open-workspace";
export const ZED_OPEN_WORKSPACE_TASK_LABEL = "Open workspace";
export const ZED_OPEN_WORKSPACE_KEYSTROKE = "alt-shift-cmd-o";

export interface ParsedCodeWorkspace {
  readonly workspaceFile: string;
  readonly workspaceName: string;
  readonly folders: readonly string[];
  readonly skippedRemote: readonly string[];
  readonly skippedMissing: readonly string[];
}

export interface ParseCodeWorkspaceOptions {
  readonly homedir?: string;
  readonly statSync?: (filePath: string) => { isDirectory(): boolean };
  readonly realpathSync?: (filePath: string) => string;
}

function stripCodeWorkspaceJsonc(raw: string): string {
  const source = raw.startsWith("\uFEFF") ? raw.slice(1) : raw;
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < source.length; i++) {
    const ch = required(source[i]);
    const next = source[i + 1];
    if (inString) {
      out += ch;
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") i++;
      if (i < source.length) out += "\n";
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (
        i < source.length - 1 &&
        !(source[i] === "*" && source[i + 1] === "/")
      )
        i++;
      if (i >= source.length - 1) {
        throw new SyntaxError("Unterminated block comment in workspace file.");
      }
      i++;
      continue;
    }
    if (ch === "}" || ch === "]") {
      out = out.replace(/,\s*$/, "");
    }
    out += ch;
  }
  return out;
}

function expandHome(inputPath: string, homedir: string): string {
  if (inputPath === "~") return homedir;
  if (inputPath.startsWith("~/"))
    return NodePath.join(homedir, inputPath.slice(2));
  return inputPath;
}

export function parseCodeWorkspaceFile(
  rawContent: string,
  workspaceFilePath: string,
  options: ParseCodeWorkspaceOptions = {},
): ParsedCodeWorkspace {
  const resolvedWorkspaceFile = NodePath.resolve(workspaceFilePath);
  const workspaceDir = NodePath.dirname(resolvedWorkspaceFile);
  const workspaceName = NodePath.basename(resolvedWorkspaceFile);
  const homedir = options.homedir ?? NodeOS.homedir();
  const statSync =
    options.statSync ?? ((target: string) => NodeFS.statSync(target));
  const realpathSync =
    options.realpathSync ?? ((target: string) => NodeFS.realpathSync(target));

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripCodeWorkspaceJsonc(rawContent).trim()) as unknown;
  } catch (error) {
    throw new Error(
      `Could not parse "${workspaceName}" as a valid JSON/JSONC workspace file.`,
      {
        cause: error,
      },
    );
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error(
      `Workspace file "${workspaceName}" must contain a top-level JSON object.`,
    );
  }

  const rawFolders = (parsed as Record<string, unknown>).folders;
  if (!Array.isArray(rawFolders)) {
    throw new Error(
      `Workspace file "${workspaceName}" does not contain a "folders" array.`,
    );
  }

  const folders: string[] = [];
  const seenRealPaths = new Set<string>();
  const skippedRemote: string[] = [];
  const skippedMissing: string[] = [];

  for (const entry of rawFolders) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry))
      continue;
    const record = entry as Record<string, unknown>;
    let candidatePath: string | null = null;

    if (typeof record.path === "string" && record.path.trim().length > 0) {
      const expanded = expandHome(record.path.trim(), homedir);
      candidatePath = NodePath.isAbsolute(expanded)
        ? NodePath.resolve(expanded)
        : NodePath.resolve(workspaceDir, expanded);
    } else if (typeof record.uri === "string" && record.uri.trim().length > 0) {
      const uri = record.uri.trim();
      if (/^file:\/\//i.test(uri)) {
        try {
          candidatePath = NodePath.resolve(NodeURL.fileURLToPath(uri));
        } catch {
          skippedRemote.push(uri);
          continue;
        }
      } else {
        skippedRemote.push(uri);
        continue;
      }
    } else {
      continue;
    }

    let isDir = false;
    try {
      isDir = statSync(candidatePath).isDirectory();
    } catch {
      isDir = false;
    }
    if (!isDir) {
      skippedMissing.push(candidatePath);
      continue;
    }

    let canonical = candidatePath;
    try {
      canonical = realpathSync(candidatePath);
    } catch {
      canonical = candidatePath;
    }
    if (seenRealPaths.has(canonical)) continue;
    seenRealPaths.add(canonical);
    folders.push(candidatePath);
  }

  return {
    workspaceFile: resolvedWorkspaceFile,
    workspaceName,
    folders,
    skippedRemote,
    skippedMissing,
  };
}

export function zedWorkspaceScriptPath(profileDir: string): string {
  return NodePath.join(profileDir, "bin", "an-zed-open-workspace.sh");
}

export function zedWorkspaceTasks(profileDir: string) {
  const helper = zedWorkspaceScriptPath(profileDir);
  return [
    {
      label: ZED_OPEN_WORKSPACE_TASK_LABEL,
      command: "/bin/sh",
      args: [helper],
      use_new_terminal: false,
      allow_concurrent_runs: true,
      reveal: "no_focus",
      hide: "on_success",
      show_summary: false,
      show_command: false,
    },
  ] as const;
}

export function zedWorkspaceKeymapEntries() {
  return [
    {
      bindings: {
        [ZED_OPEN_WORKSPACE_KEYSTROKE]: [
          "task::Spawn",
          {
            task_name: ZED_OPEN_WORKSPACE_TASK_LABEL,
          },
        ],
      },
    },
  ] as const;
}

const WORKSPACE_HELPER_NODE_BODY = `
const cp = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const url = require("node:url");

const rawArgs = process.argv.slice(1);
if (rawArgs[0] === "-" || rawArgs[0] === "--") rawArgs.shift();
const scriptPath = rawArgs.shift();
if (!scriptPath) {
  console.error("Missing helper script path.");
  process.exit(1);
}

let modeFlag = "--new";
let forcePick = false;
let dryRun = false;
let explicitFile = "";
for (const arg of rawArgs) {
  if (arg === "--add" || arg === "-a") modeFlag = "--add";
  else if (arg === "--new" || arg === "-n") modeFlag = "--new";
  else if (arg === "--pick") forcePick = true;
  else if (arg === "--dry-run") dryRun = true;
  else if (arg && !explicitFile) explicitFile = arg;
}

const profileDir = path.dirname(path.dirname(fs.realpathSync(scriptPath)));

function stripJsonc(raw) {
  const src = raw.startsWith("\\uFEFF") ? raw.slice(1) : raw;
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const next = src[i + 1];
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === "\\\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === "/" && next === "/") {
      while (i < src.length && src[i] !== "\\n") i++;
      if (i < src.length) out += "\\n";
      continue;
    }
    if (ch === "/" && next === "*") {
      i += 2;
      while (i < src.length - 1 && !(src[i] === "*" && src[i + 1] === "/")) i++;
      if (i >= src.length - 1) throw new SyntaxError("Unterminated block comment");
      i++;
      continue;
    }
    if (ch === "}" || ch === "]") out = out.replace(/,\\s*$/, "");
    out += ch;
  }
  return out;
}

function isRegularFile(target) {
  try {
    return fs.statSync(target).isFile();
  // coercion-ok: Only existing accessible local paths can be selected.
  } catch {
    return false;
  }
}

function isDirectory(target) {
  try {
    return fs.statSync(target).isDirectory();
  // coercion-ok: Only existing accessible local paths can be selected.
  } catch {
    return false;
  }
}

function pickWorkspaceFile(startDir) {
  const fallbackDir = isDirectory(startDir) ? startDir : os.homedir();
  const script = [
    "on run argv",
    "  set startDir to POSIX file (item 1 of argv)",
    '  set chosen to choose file with prompt "Open VS Code workspace (.code-workspace)" of type {"code-workspace"} default location startDir',
    "  return POSIX path of chosen",
    "end run",
  ].join("\\n");
  try {
    const out = cp.execFileSync("/usr/bin/osascript", ["-e", script, "--", fallbackDir], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    return out.trim();
  } catch (err) {
    const stderr = String(err && err.stderr ? err.stderr : "");
    if (stderr.includes("-128") || /user canceled/i.test(stderr)) {
      return "";
    }
    throw new Error("Could not open workspace file picker: " + (stderr.trim() || String(err)));
  }
}

function resolveZedApp() {
  const candidates = [
    process.env.AGENT_NATIVE_ZED_APP || "",
    path.join(path.dirname(profileDir), "Zed.app"),
    "/Applications/Zed.app",
    path.join(os.homedir(), "Applications", "Zed.app"),
  ];
  for (const appPath of candidates) {
    if (!appPath) continue;
    const cliPath = path.join(appPath, "Contents", "MacOS", "cli");
    if (isRegularFile(cliPath)) {
      return { appPath, cliPath };
    }
  }
  return null;
}

function resolveWorkspaceTarget() {
  if (explicitFile) return path.resolve(explicitFile);
  const currentFile = process.env.ZED_FILE || "";
  if (!forcePick && /\\.code-workspace$/i.test(currentFile) && isRegularFile(currentFile)) {
    return path.resolve(currentFile);
  }
  const startDir =
    process.env.ZED_WORKTREE_ROOT ||
    (currentFile ? path.dirname(currentFile) : "") ||
    os.homedir();
  return pickWorkspaceFile(startDir);
}

const targetFile = resolveWorkspaceTarget();
if (!targetFile) {
  process.exit(0);
}
if (!isRegularFile(targetFile)) {
  console.error("Workspace file not found: " + targetFile);
  process.exit(1);
}

const raw = fs.readFileSync(targetFile, "utf8");
let parsed;
try {
  parsed = JSON.parse(stripJsonc(raw).trim());
} catch (err) {
  console.error("Could not parse " + path.basename(targetFile) + ": " + (err instanceof Error ? err.message : String(err)));
  process.exit(1);
}
if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !Array.isArray(parsed.folders)) {
  console.error(path.basename(targetFile) + ' does not contain a "folders" array.');
  process.exit(1);
}

const baseDir = path.dirname(targetFile);
const home = os.homedir();
const folders = [];
const seen = new Set();
const skippedRemote = [];
const skippedMissing = [];

for (const entry of parsed.folders) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
  let resolved = "";
  if (typeof entry.path === "string" && entry.path.trim()) {
    const trimmed = entry.path.trim();
    const expanded = trimmed === "~" ? home : trimmed.startsWith("~/") ? path.join(home, trimmed.slice(2)) : trimmed;
    resolved = path.isAbsolute(expanded) ? path.resolve(expanded) : path.resolve(baseDir, expanded);
  } else if (typeof entry.uri === "string" && entry.uri.trim()) {
    const uri = entry.uri.trim();
    if (/^file:\\/\\//i.test(uri)) {
      try {
        resolved = path.resolve(url.fileURLToPath(uri));
      } catch {
        skippedRemote.push(uri);
        continue;
      }
    } else {
      skippedRemote.push(uri);
      continue;
    }
  } else {
    continue;
  }
  if (!isDirectory(resolved)) {
    skippedMissing.push(resolved);
    continue;
  }
  let canonical = resolved;
  try {
    canonical = fs.realpathSync(resolved);
  // coercion-ok: Retain the resolved path when a file disappears during deduplication.
  } catch {}
  if (seen.has(canonical)) continue;
  seen.add(canonical);
  folders.push(resolved);
}

if (folders.length === 0) {
  const details = [];
  if (skippedRemote.length) details.push(skippedRemote.length + " remote URI");
  if (skippedMissing.length) details.push(skippedMissing.length + " missing folder");
  const suffix = details.length ? " (skipped " + details.join(", ") + ")" : "";
  console.error("No local project folders found in " + path.basename(targetFile) + suffix + ".");
  process.exit(1);
}

const zed = resolveZedApp();
const launchArgs = zed
  ? ["--zed", zed.appPath, "--user-data-dir", profileDir, modeFlag, ...folders]
  : ["--user-data-dir", profileDir, modeFlag, ...folders];

if (dryRun) {
  console.log(
    JSON.stringify({
      workspaceFile: targetFile,
      workspaceName: path.basename(targetFile),
      folders,
      skippedRemote,
      skippedMissing,
      zedApp: zed ? zed.appPath : null,
      zedCli: zed ? zed.cliPath : null,
      profileDir,
      args: launchArgs,
    }),
  );
  process.exit(0);
}

if (!zed) {
  console.error("Could not find Zed.app CLI binary for this isolated profile.");
  process.exit(1);
}

cp.execFileSync(zed.cliPath, launchArgs, { stdio: "inherit" });
const names = folders.map((folder) => path.basename(folder)).join(", ");
const notes = [];
if (skippedRemote.length) notes.push("skipped " + skippedRemote.length + " remote");
if (skippedMissing.length) notes.push("skipped " + skippedMissing.length + " missing");
const suffix = notes.length ? " (" + notes.join(", ") + ")" : "";
console.log(
  "Opened " +
    folders.length +
    " " +
    (folders.length === 1 ? "folder" : "folders") +
    " from " +
    path.basename(targetFile) +
    " in Zed: " +
    names +
    suffix,
);
`.trim();

export function buildZedWorkspaceScript(
  runtimeResolverPrelude: readonly string[],
): string {
  return [
    ...runtimeResolverPrelude,
    'exec "$runtime" - "$0" "$@" <<\'__AGENT_NATIVE_ZED_WORKSPACE__\'',
    WORKSPACE_HELPER_NODE_BODY,
    "__AGENT_NATIVE_ZED_WORKSPACE__",
    "",
  ].join("\n");
}
