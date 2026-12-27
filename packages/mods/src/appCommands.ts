import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, realpathSync, rmSync } from "node:fs";
import { join, relative, sep } from "node:path";

import { origin } from "./packages.ts";
import {
  check,
  Failure,
  git,
  hash,
  json,
  oid,
  read,
  rootOf,
  save,
  stateHome,
} from "./runtime.ts";

export type AppCommandSlot = "setup" | "build" | "dev" | "launch";
export type AppRunMode = "launch" | "dev";

export interface AppCommands {
  setup?: string[];
  build?: string[];
  dev?: string[];
  launch?: string[];
}

export interface ManifestCommands {
  commands: AppCommands;
  digest: string;
  commit: string;
}

export interface SavedAppCommands {
  version: 1;
  root: string;
  repo: string;
  commit: string;
  commands: AppCommands;
  source: "manifest" | "local";
  manifestDigest?: string;
  verifiedAt: string;
}

export interface RunPlan {
  setup?: string[];
  build?: string[];
  run: string[];
  mode: AppRunMode;
}

export const COMMAND_SLOTS: readonly AppCommandSlot[] = [
  "setup",
  "build",
  "dev",
  "launch",
];

const MANIFEST_FILE = "agent-native.json";
const MAX_MANIFEST_BYTES = 16 * 1024;
const MAX_ARGS = 64;
const MAX_ARG_LENGTH = 1024;
const MAX_RELATIVE_SEGMENTS = 12;
const BARE_EXECUTABLE = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}$/;
const RELATIVE_SEGMENT = /^[A-Za-z0-9._+-]{1,128}$/;
const INVALID_CHARS = /[\0\p{Cc}\p{Bidi_Control}]/u;
const LONE_SURROGATE =
  /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

const FORBIDDEN_EXECUTABLES = new Set([
  "sh",
  "bash",
  "zsh",
  "dash",
  "fish",
  "ksh",
  "csh",
  "tcsh",
  "ash",
  "cmd",
  "powershell",
  "pwsh",
  "env",
  "cd",
  "sudo",
  "su",
  "doas",
  "an-mod",
]);

function cleanGitEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const name of [
    "GIT_DIR",
    "GIT_INDEX_FILE",
    "GIT_WORK_TREE",
    "GIT_COMMON_DIR",
    "GIT_OBJECT_DIRECTORY",
    "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  ])
    delete env[name];
  env.GIT_TERMINAL_PROMPT = "0";
  env.LC_ALL = "C";
  env.GIT_OPTIONAL_LOCKS = "0";
  return env;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isSafeRepoRelativeExecutable(executable: string): boolean {
  if (!executable.startsWith("./") || executable.includes("\\")) return false;
  const rest = executable.slice(2);
  if (!rest || rest.endsWith("/")) return false;
  const segments = rest.split("/");
  if (segments.length === 0 || segments.length > MAX_RELATIVE_SEGMENTS)
    return false;
  for (const segment of segments) {
    if (
      !segment ||
      segment === "." ||
      segment === ".." ||
      segment.toLowerCase() === ".git" ||
      !RELATIVE_SEGMENT.test(segment)
    )
      return false;
  }
  return true;
}

export function validateArgv(raw: unknown, label: string): string[] {
  check(
    Array.isArray(raw) && raw.length >= 1 && raw.length <= MAX_ARGS,
    `${label} must be a non-empty argv array of 1 to ${MAX_ARGS} strings, not a shell string.`,
  );
  const args: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    check(
      typeof item === "string" &&
        item.length <= MAX_ARG_LENGTH &&
        !INVALID_CHARS.test(item) &&
        !LONE_SURROGATE.test(item),
      `${label}[${i}] must be a plain UTF-8 string without control characters.`,
    );
    args.push(item);
  }
  const executable = args[0] ?? "";
  check(
    executable.length > 0 && !/\s/.test(executable),
    `${label}[0] must be a single executable name or ./repo-relative path, without spaces.`,
  );
  if (executable.startsWith("./")) {
    check(
      isSafeRepoRelativeExecutable(executable),
      `${label}[0] must stay inside the repository without traversal or .git paths.`,
    );
  } else {
    check(
      !executable.includes("/") &&
        !executable.includes("\\") &&
        BARE_EXECUTABLE.test(executable),
      `${label}[0] must be a bare executable name or a ./repo-relative path (no arbitrary directory paths).`,
    );
    const normalized = executable
      .toLowerCase()
      .replace(/\.(?:exe|cmd|bat|com)$/i, "");
    check(
      !FORBIDDEN_EXECUTABLES.has(normalized),
      `${label}[0] cannot use shell or wrapper command "${executable}". Pass the direct argv array instead.`,
    );
  }
  return args;
}

export function validateAppCommands(
  raw: unknown,
  label = "agent-native.json commands",
): AppCommands {
  check(isPlainObject(raw), `${label} must be a JSON object.`);
  for (const key of Object.keys(raw)) {
    check(
      (COMMAND_SLOTS as readonly string[]).includes(key),
      `Unsupported field "${key}" in ${label}. Only setup, build, dev and launch argv arrays are allowed.`,
    );
  }
  const commands: AppCommands = {};
  for (const slot of COMMAND_SLOTS) {
    const value = raw[slot];
    if (value !== undefined) {
      commands[slot] = validateArgv(value, `${label}.${slot}`);
    }
  }
  return commands;
}

export function hasAnyCommands(commands: AppCommands): boolean {
  return COMMAND_SLOTS.some((slot) => Boolean(commands[slot]?.length));
}

export function effectiveLaunch(commands: AppCommands): string[] {
  const chosen = commands.launch ?? commands.dev;
  return chosen ? [...chosen] : [];
}

export function selectRunPlan(
  commands: AppCommands,
  mode?: AppRunMode,
): RunPlan | undefined {
  if (mode === "dev") {
    if (!commands.dev) return undefined;
    return {
      ...(commands.setup ? { setup: [...commands.setup] } : {}),
      ...(!commands.launch && commands.build
        ? { build: [...commands.build] }
        : {}),
      run: [...commands.dev],
      mode: "dev",
    };
  }
  if (mode === "launch") {
    if (!commands.launch) return undefined;
    return {
      ...(commands.setup ? { setup: [...commands.setup] } : {}),
      ...(commands.build ? { build: [...commands.build] } : {}),
      run: [...commands.launch],
      mode: "launch",
    };
  }
  if (commands.launch) {
    return {
      ...(commands.setup ? { setup: [...commands.setup] } : {}),
      ...(commands.build ? { build: [...commands.build] } : {}),
      run: [...commands.launch],
      mode: "launch",
    };
  }
  if (commands.dev) {
    return {
      ...(commands.setup ? { setup: [...commands.setup] } : {}),
      ...(commands.build ? { build: [...commands.build] } : {}),
      run: [...commands.dev],
      mode: "dev",
    };
  }
  return undefined;
}

export function installedCommandFields(
  commands: AppCommands,
  commandSource: "manifest" | "local",
) {
  return {
    launch: effectiveLaunch(commands),
    setup: commands.setup ? [...commands.setup] : [],
    ...(commands.build ? { build: [...commands.build] } : {}),
    ...(commands.dev ? { dev: [...commands.dev] } : {}),
    commandSource,
  };
}

function sameArgv(
  a: readonly string[] | undefined,
  b: readonly string[] | undefined,
) {
  if (!a && !b) return true;
  if (!a || !b || a.length !== b.length) return false;
  return a.every((item, index) => item === b[index]);
}

export function sameInstalledCommands(
  app: {
    launch: readonly string[];
    setup: readonly string[];
    build?: readonly string[];
    dev?: readonly string[];
  },
  commands: AppCommands,
): boolean {
  return (
    sameArgv(app.launch, effectiveLaunch(commands)) &&
    sameArgv(app.setup, commands.setup ?? []) &&
    sameArgv(app.build, commands.build) &&
    sameArgv(app.dev, commands.dev)
  );
}

function readGitBlob(root: string, blobOid: string): Buffer {
  const result = spawnSync("git", ["cat-file", "blob", blobOid], {
    cwd: root,
    env: cleanGitEnv(),
    maxBuffer: MAX_MANIFEST_BYTES + 1024,
    windowsHide: true,
  });
  if (result.error) throw result.error;
  check(
    result.status === 0 && Buffer.isBuffer(result.stdout),
    `Could not read ${MANIFEST_FILE} from git revision.`,
    1,
  );
  check(
    result.stdout.length <= MAX_MANIFEST_BYTES,
    `${MANIFEST_FILE} exceeds the ${MAX_MANIFEST_BYTES}-byte limit.`,
  );
  return result.stdout;
}

/**
 * Read and strictly validate optional app commands from `agent-native.json`
 * at an exact Git commit (never the working tree or a symlink).
 */
export function readManifestCommands(
  root: string,
  commit: string,
): ManifestCommands | undefined {
  check(
    commit === "HEAD" || oid(commit),
    "Expected exact commit revision when reading agent-native.json.",
  );
  const resolvedCommit = git(root, [
    "rev-parse",
    "--verify",
    commit + "^{commit}",
  ]);
  check(oid(resolvedCommit), "Could not resolve commit revision.");
  const entry = git(root, [
    "ls-tree",
    "-l",
    resolvedCommit,
    "--",
    MANIFEST_FILE,
  ]).trim();
  if (!entry) return undefined;
  const match =
    /^(\d{6}) (blob|tree|commit) ([0-9a-f]{40})\s+(\d+|-)\t(.+)$/.exec(entry);
  check(
    match && match[5] === MANIFEST_FILE,
    `Invalid ${MANIFEST_FILE} git entry.`,
  );
  const [, mode, kind, blobOid, sizeText] = match;
  check(
    kind === "blob" && (mode === "100644" || mode === "100755") && blobOid,
    `${MANIFEST_FILE} must be a regular committed file, not a symlink.`,
  );
  const size = Number(sizeText);
  check(
    Number.isSafeInteger(size) && size >= 0 && size <= MAX_MANIFEST_BYTES,
    `${MANIFEST_FILE} exceeds the ${MAX_MANIFEST_BYTES}-byte limit.`,
  );
  const bytes = readGitBlob(root, blobOid);
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      bytes,
    );
  } catch {
    throw new Failure(2, `${MANIFEST_FILE} must be valid UTF-8.`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Failure(2, `Invalid JSON in ${MANIFEST_FILE}.`);
  }
  check(isPlainObject(parsed), `${MANIFEST_FILE} must be a JSON object.`);
  check(
    parsed.version === undefined || parsed.version === 1,
    `Unsupported ${MANIFEST_FILE} version: ${String(parsed.version)}.`,
  );

  const hasCommandsObject = parsed.commands !== undefined;
  const topLevelPresent = COMMAND_SLOTS.filter(
    (slot) => parsed[slot] !== undefined,
  );
  check(
    !(hasCommandsObject && topLevelPresent.length > 0),
    `Define commands either under ${MANIFEST_FILE} "commands" or at top level, not both.`,
  );
  if (!hasCommandsObject && topLevelPresent.length === 0) return undefined;

  let commands: AppCommands;
  if (hasCommandsObject) {
    commands = validateAppCommands(
      parsed.commands,
      `${MANIFEST_FILE} commands`,
    );
  } else {
    check(
      parsed.cwd === undefined &&
        parsed.dir === undefined &&
        parsed.directory === undefined &&
        parsed.workingDirectory === undefined &&
        parsed.shell === undefined,
      `Arbitrary directory or shell settings are not allowed in ${MANIFEST_FILE}.`,
    );
    const subset: Record<string, unknown> = {};
    for (const slot of topLevelPresent) subset[slot] = parsed[slot];
    commands = validateAppCommands(subset, MANIFEST_FILE);
  }

  if (!hasAnyCommands(commands)) return undefined;
  return {
    commands,
    digest: hash(bytes),
    commit: resolvedCommit,
  };
}

/**
 * Resolve a validated `argv[0]` inside `cwd` without allowing symlink escapes
 * outside the checked-out repository or into `.git`.
 */
export function resolveExecutable(cwd: string, executable: string): string {
  if (!executable.startsWith("./")) return executable;
  check(
    isSafeRepoRelativeExecutable(executable),
    "Executable path must stay inside the repository.",
  );
  const realCwd = realpathSync(cwd);
  const candidate = join(realCwd, executable.slice(2));
  check(
    existsSync(candidate),
    "Command executable not found inside repository: " + executable,
    1,
  );
  const resolved = realpathSync(candidate);
  const rel = relative(realCwd, resolved);
  check(
    resolved.startsWith(realCwd + sep) &&
      rel.length > 0 &&
      !rel.startsWith("..") &&
      !rel.split(sep).some((segment) => segment.toLowerCase() === ".git"),
    "Command executable escapes the repository checkout: " + executable,
  );
  check(
    lstatSync(resolved).isFile(),
    "Command executable must be a file: " + executable,
  );
  return resolved;
}

/**
 * Verify that `authorizeLaunch` has recorded explicit user consent for this
 * `(repo, root)` checkout in `stateHome()`.
 */
export function hasLaunchConsent(repo: string, root: string): boolean {
  const file = join(
    stateHome(),
    "launch-consent",
    hash(JSON.stringify([repo, root])),
  );
  if (!existsSync(file)) return false;
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.size !== 64) return false;
  return /^[0-9a-f]{64}$/.test(read(file, 128).trim());
}

const savedCommandsDir = () => join(stateHome(), "app-commands");
export const savedCommandsFile = (canonicalRoot: string) =>
  join(savedCommandsDir(), hash(canonicalRoot) + ".json");

export function saveVerifiedAppCommands(
  root: string,
  commands: AppCommands,
  options: {
    repo?: string | undefined;
    commit?: string | undefined;
    source?: "manifest" | "local" | undefined;
    manifestDigest?: string | undefined;
  } = {},
): SavedAppCommands {
  const canonicalRoot = realpathSync(rootOf(root).root);
  const validated = validateAppCommands(commands, "saved app commands");
  check(
    Boolean(validated.launch || validated.dev),
    "Saved app commands must include a launch or dev command.",
  );
  const repo = options.repo ?? origin(canonicalRoot);
  check(
    typeof repo === "string" && repo.trim().length > 0,
    "Cannot save commands without a repository identifier.",
  );
  const commit = options.commit ?? git(canonicalRoot, ["rev-parse", "HEAD"]);
  check(
    oid(commit),
    "Expected a 40-character commit SHA when saving commands.",
  );
  const source = options.source ?? "local";
  check(["manifest", "local"].includes(source), "Invalid command source.");
  if (source === "manifest") {
    check(
      typeof options.manifestDigest === "string" &&
        /^[0-9a-f]{64}$/.test(options.manifestDigest),
      "Expected manifest digest when saving manifest commands.",
    );
  }
  const record: SavedAppCommands = {
    version: 1,
    root: canonicalRoot,
    repo,
    commit,
    commands: validated,
    source,
    ...(source === "manifest" && options.manifestDigest
      ? { manifestDigest: options.manifestDigest }
      : {}),
    verifiedAt: new Date().toISOString(),
  };
  save(savedCommandsFile(canonicalRoot), record);
  return record;
}

export function readSavedAppCommands(
  root: string,
  expectedRepo?: string,
): SavedAppCommands | undefined {
  if (!existsSync(root)) return undefined;
  const canonicalRoot = realpathSync(root);
  const file = savedCommandsFile(canonicalRoot);
  if (!existsSync(file)) return undefined;
  const raw = json(file, 32 * 1024);
  check(isPlainObject(raw), "Invalid saved app commands record.");
  check(
    raw.version === 1 &&
      raw.root === canonicalRoot &&
      typeof raw.repo === "string" &&
      raw.repo.trim().length > 0 &&
      typeof raw.commit === "string" &&
      oid(raw.commit) &&
      (raw.source === "local" || raw.source === "manifest") &&
      typeof raw.verifiedAt === "string" &&
      !Number.isNaN(Date.parse(raw.verifiedAt)),
    "Invalid saved app commands record.",
  );
  const repo = expectedRepo ?? origin(canonicalRoot);
  if (repo) {
    check(
      raw.repo.toLowerCase() === repo.toLowerCase(),
      "Saved app commands do not match this repository.",
      3,
    );
  }
  if (raw.source === "manifest") {
    check(
      typeof raw.manifestDigest === "string" &&
        /^[0-9a-f]{64}$/.test(raw.manifestDigest),
      "Invalid saved manifest commands digest.",
    );
  } else {
    check(
      raw.manifestDigest === undefined,
      "Unexpected manifestDigest on local saved commands.",
    );
  }
  const commands = validateAppCommands(raw.commands, "saved app commands");
  check(
    Boolean(commands.launch || commands.dev),
    "Saved app commands must include a launch or dev command.",
  );
  return {
    version: 1,
    root: raw.root,
    repo: raw.repo,
    commit: raw.commit,
    commands,
    source: raw.source,
    ...(typeof raw.manifestDigest === "string"
      ? { manifestDigest: raw.manifestDigest }
      : {}),
    verifiedAt: raw.verifiedAt,
  };
}

export function clearSavedAppCommands(root: string): boolean {
  if (!existsSync(root)) return false;
  const file = savedCommandsFile(realpathSync(root));
  if (!existsSync(file)) return false;
  rmSync(file, { force: true });
  return true;
}
