import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statfsSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";

import { guarded } from "./guarded.mjs";

interface Config {
  mod: {
    repository: string;
    commit: string;
    patchPath: string;
    patchSha256: string;
  };
  vscode: {
    repository: string;
    commit: string;
    nodeVersion: string;
    pnpmVersion: string;
    productIdentity: Record<string, string>;
  };
  ripgrep: {
    packageVersion: string;
    releaseVersion: string;
    target: string;
    assetName: string;
    url: string;
    sizeBytes: number;
    sha256: string;
  };
}

export type ErrorCategory =
  | "http_403"
  | "other_http_status"
  | "timeout"
  | "connection_failed"
  | "checksum_mismatch"
  | "size_mismatch"
  | "out_of_disk"
  | "install_script_failed"
  | "build_failed"
  | "unknown";

const KNOWN_PACKAGES = [
  "@vscode/ripgrep",
  "@vscode/sqlite3",
  "@vscode/spdlog",
  "@vscode/deviceid",
  "@vscode/fs-copyfile",
  "@vscode/native-watchdog",
  "@vscode/policy-watcher",
  "@vscode/vsce-sign",
  "@parcel/watcher",
  "@playwright/browser-chromium",
  "@azure/msal-node-extensions",
  "@azure/msal-node-runtime",
  "bufferutil",
  "esbuild",
  "foundry-local-sdk",
  "fsevents",
  "kerberos",
  "native-is-elevated",
  "native-keymap",
  "node-pty",
  "utf-8-validate",
  "electron",
  "copilot",
] as const;

type KnownPackage = (typeof KNOWN_PACKAGES)[number];

const KNOWN_SIGNALS = new Set([
  "SIGTERM",
  "SIGKILL",
  "SIGINT",
  "SIGABRT",
  "SIGSEGV",
  "SIGBUS",
  "SIGHUP",
]);

export interface FailureFacts {
  step: string;
  packageName: KnownPackage | null;
  exitCode: number | null;
  signal: string | null;
  httpStatus: number | null;
  errorCategory: ErrorCategory;
  attempts: number;
  elapsedMs: number;
}

class BuildError extends Error {
  readonly code: string;
  readonly facts: Partial<FailureFacts>;
  constructor(code: string, facts: Partial<FailureFacts> = {}) {
    super(code);
    this.code = code;
    this.facts = facts;
  }
}

const ALLOWED_FLAGS = new Set([
  "--variant",
  "--out-dir",
  "--build-home",
  "--evidence-dir",
  "--patch",
]);

type BuildVariant = "stock" | "patched";

function normalizeSignal(
  sig: NodeJS.Signals | null | undefined,
): string | null {
  if (!sig) return null;
  return KNOWN_SIGNALS.has(sig) ? sig : null;
}

function extractHttpStatus(text: string): number | null {
  const patterns = [
    /\brequest failed:\s*(\d{3})\b/i,
    /\bdownload failed with\s*(\d{3})\b/i,
    /\bstatusCode\s*[:=]\s*(\d{3})\b/i,
    /\bHTTP(?:\/[12](?:\.\d)?)?\s+(\d{3})\b/i,
    /\bstatus\s*[:=]\s*(\d{3})\b/i,
    /\bresponded with\s*(\d{3})\b/i,
    /\breturned\s*(\d{3})\b/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const code = Number.parseInt(m[1], 10);
      if (code >= 400 && code <= 599) {
        return code;
      }
    }
  }
  return null;
}

function detectKnownPackage(text: string): KnownPackage | null {
  // Prefer a package explicitly named on a lifecycle/error line over compiler warnings elsewhere.
  const lines = text.split(/\r?\n/);
  const priorityLines = lines.filter((line) =>
    /\b(postinstall|preinstall|ERR_PNPM_|ELIFECYCLE|exited with|failed|╰─▶)\b/i.test(
      line,
    ),
  );
  for (const line of priorityLines) {
    for (const pkg of KNOWN_PACKAGES) {
      if (line.includes(pkg)) {
        return pkg;
      }
    }
  }
  return null;
}

export function classifyCommandFailure(
  step: string,
  combinedOutput: string,
  exitCode: number | null,
  signal: NodeJS.Signals | null | undefined,
  attempts: number,
  elapsedMs: number,
): FailureFacts {
  const httpStatus = extractHttpStatus(combinedOutput);
  const packageName = detectKnownPackage(combinedOutput);

  let errorCategory: ErrorCategory = "unknown";
  if (httpStatus === 403) {
    errorCategory = "http_403";
  } else if (httpStatus !== null) {
    errorCategory = "other_http_status";
  } else if (/\b(ENOSPC|no space left on device)\b/i.test(combinedOutput)) {
    errorCategory = "out_of_disk";
  } else if (
    /\b(ETIMEDOUT|ESOCKETTIMEDOUT|ERR_PNPM_FETCH_TIMEOUT|timed out)\b/i.test(
      combinedOutput,
    )
  ) {
    errorCategory = "timeout";
  } else if (
    /\b(ECONNREFUSED|ECONNRESET|ENOTFOUND|EAI_AGAIN|EHOSTUNREACH|EPIPE|fetch failed)\b/i.test(
      combinedOutput,
    )
  ) {
    errorCategory = "connection_failed";
  } else if (
    /\b(sha256|checksum|integrity)\b.*\b(mismatch|check failed)\b/i.test(
      combinedOutput,
    )
  ) {
    errorCategory = "checksum_mismatch";
  } else if (
    /\b(ERR_PNPM_EXECUTOR_LIFECYCLE_SCRIPT_FAILED|ELIFECYCLE|postinstall|preinstall)\b/i.test(
      combinedOutput,
    )
  ) {
    errorCategory = "install_script_failed";
  } else if (
    (step === "pnpm_build_fast" ||
      step === "git_apply_check" ||
      step === "git_apply") &&
    /\b(error TS\d+|Build failed|patch does not apply|compilation failed|esbuild)\b/i.test(
      combinedOutput,
    )
  ) {
    errorCategory = "build_failed";
  }

  return {
    step,
    packageName,
    exitCode,
    signal: normalizeSignal(signal),
    httpStatus,
    errorCategory,
    attempts,
    elapsedMs,
  };
}

function parseStrictArgs(argv: string[]): {
  variant: BuildVariant;
  outDir: string;
  buildHome: string;
  evidenceDir?: string;
  patch?: string;
} {
  const parsed = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (!ALLOWED_FLAGS.has(flag)) {
      throw new BuildError("E_ARGS_UNKNOWN_FLAG");
    }
    if (parsed.has(flag)) {
      throw new BuildError("E_ARGS_DUPLICATE_FLAG");
    }
    const next = argv[i + 1];
    if (next === undefined || next.trim() === "" || next.startsWith("--")) {
      throw new BuildError("E_ARGS_MISSING_VALUE");
    }
    parsed.set(flag, next);
    i++;
  }
  const variantRaw = parsed.get("--variant");
  if (variantRaw !== "stock" && variantRaw !== "patched") {
    throw new BuildError("E_ARGS_INVALID_VARIANT");
  }
  if (process.env.VARIANT !== undefined && process.env.VARIANT !== variantRaw) {
    throw new BuildError("E_ARGS_INVALID_VARIANT");
  }
  const outDirRaw = parsed.get("--out-dir");
  const buildHomeRaw = parsed.get("--build-home");
  if (!outDirRaw) {
    throw new BuildError("E_ARGS_MISSING_OUT_DIR");
  }
  if (!buildHomeRaw) {
    throw new BuildError("E_ARGS_MISSING_BUILD_HOME");
  }
  const outDir = resolve(outDirRaw);
  const buildHome = resolve(buildHomeRaw);
  const cwd = resolve(process.cwd());
  if (outDir === "/" || buildHome === "/" || outDir === cwd) {
    throw new BuildError("E_ARGS_UNSAFE_PATH");
  }
  if (outDir === buildHome) {
    throw new BuildError("E_ARGS_OVERLAPPING_PATHS");
  }
  const evidenceRaw = parsed.get("--evidence-dir");
  const patchRaw = parsed.get("--patch");
  return {
    variant: variantRaw,
    outDir,
    buildHome,
    evidenceDir: evidenceRaw ? resolve(evidenceRaw) : undefined,
    patch: patchRaw ? resolve(patchRaw) : undefined,
  };
}

function verifyWholeTree(
  stepName: string,
  outDir: string,
  baseCommit: string,
  variant: BuildVariant,
  patchFile: string,
  buildHome: string,
  cleanEnv: NodeJS.ProcessEnv,
): void {
  const tmpIndex = join(buildHome, `verify-index-${stepName}`);
  rmSync(tmpIndex, { force: true });
  const indexEnv: NodeJS.ProcessEnv = { ...cleanEnv, GIT_INDEX_FILE: tmpIndex };
  try {
    runQuiet(
      `${stepName}_read_tree`,
      "E_TREE_VERIFY_FAILED",
      "git",
      ["read-tree", baseCommit],
      { cwd: outDir, env: indexEnv },
    );
    if (variant === "patched") {
      runQuiet(
        `${stepName}_apply_cached`,
        "E_PATCH_NOT_APPLIED",
        "git",
        ["apply", "--cached", patchFile],
        { cwd: outDir, env: indexEnv },
      );
    }
    runQuiet(
      `${stepName}_diff`,
      variant === "stock" ? "E_STOCK_TREE_MODIFIED" : "E_PATCHED_TREE_DRIFT",
      "git",
      ["diff", "--quiet", "--", ".", ":(exclude,top)product.json"],
      { cwd: outDir, env: indexEnv },
    );
    const untracked = runQuiet(
      `${stepName}_untracked`,
      variant === "stock" ? "E_STOCK_TREE_MODIFIED" : "E_PATCHED_TREE_DRIFT",
      "git",
      ["ls-files", "--others", "--exclude-standard"],
      { cwd: outDir, env: indexEnv },
    );
    if (untracked.length > 0) {
      throw new BuildError(
        variant === "stock" ? "E_STOCK_TREE_MODIFIED" : "E_PATCHED_TREE_DRIFT",
        {
          step: `${stepName}_untracked`,
          errorCategory: "build_failed",
        },
      );
    }
  } finally {
    try {
      rmSync(tmpIndex, { force: true });
    } catch {
      // ignore temp index cleanup error to avoid leaking paths or masking errors
    }
  }
}

function sha256Buffer(buf: Buffer): string {
  return createHash("sha256").update(buf).digest("hex");
}

function sha256File(filePath: string): string {
  return sha256Buffer(readFileSync(filePath));
}

function freeGiB(targetDir: string): number {
  const stats = statfsSync(targetDir);
  return Number(((stats.bavail * stats.bsize) / 1024 ** 3).toFixed(2));
}

function buildCleanEnv(
  baseEnv: NodeJS.ProcessEnv,
  buildHome: string,
  buildTmpDir: string,
): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...baseEnv };
  for (const key of Object.keys(env)) {
    if (
      /^(VSCODE_|CURSOR_|ELECTRON_RUN_AS_NODE|GITHUB_TOKEN$|GH_TOKEN$)/.test(
        key,
      )
    ) {
      delete env[key];
    }
  }
  env.HOME = buildHome;
  env.CFFIXED_USER_HOME = buildHome;
  env.TMPDIR = buildTmpDir;
  env.XDG_CONFIG_HOME = join(buildHome, ".config");
  env.GIT_CONFIG_GLOBAL = "/dev/null";
  env.GIT_CONFIG_NOSYSTEM = "1";
  env.COREPACK_HOME = join(buildHome, ".corepack");
  env.PNPM_HOME = join(buildHome, ".pnpm-home");
  env.ELECTRON_SKIP_BINARY_DOWNLOAD = "1";
  env.npm_config_frozen_lockfile = "true";
  return env;
}

function runQuiet(
  stepName: string,
  errorCode: string,
  cmd: string,
  args: string[],
  opts: {
    cwd?: string;
    env: NodeJS.ProcessEnv;
  },
): string {
  const started = Date.now();
  const res = spawnSync(cmd, args, {
    cwd: opts.cwd,
    env: opts.env,
    encoding: "utf8",
    maxBuffer: 128 * 1024 * 1024,
  });
  const elapsedMs = Date.now() - started;
  if (res.error || res.status !== 0) {
    const combined = `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
    const facts = classifyCommandFailure(
      stepName,
      combined,
      res.status,
      res.signal,
      1,
      elapsedMs,
    );
    console.error(
      `[build] step=${facts.step} status=fail code=${errorCode} category=${facts.errorCategory} package=${facts.packageName ?? "none"} http_status=${facts.httpStatus ?? "none"} exit_code=${facts.exitCode ?? "none"} signal=${facts.signal ?? "none"} attempts=${facts.attempts} duration_ms=${facts.elapsedMs}`,
    );
    throw new BuildError(errorCode, facts);
  }
  console.log(`[build] step=${stepName} status=ok duration_ms=${elapsedMs}`);
  return (res.stdout ?? "").trim();
}

/** The same for a step that downloads. It ends, with everything it started, as soon as a refusal shows in its output. */
async function runDownload(
  stepName: string,
  errorCode: string,
  cmd: string,
  args: string[],
  opts: { cwd: string; env: NodeJS.ProcessEnv },
): Promise<void> {
  const started = Date.now();
  let errors = "";
  const res = await guarded(cmd, args, {
    cwd: opts.cwd,
    env: opts.env,
    buildLog: "",
    onError: (chunk: Buffer) => {
      errors += chunk;
    },
  });
  const elapsedMs = Date.now() - started;
  if (res.refused || res.status !== 0) {
    const facts = classifyCommandFailure(
      stepName,
      `${res.output}\n${errors}`,
      res.status,
      null,
      1,
      elapsedMs,
    );
    throw new BuildError(res.refused ? "E_DOWNLOAD_REFUSED" : errorCode, facts);
  }
  console.log(`[build] step=${stepName} status=ok duration_ms=${elapsedMs}`);
}

async function fetchVerifiedArchive(opts: {
  step: string;
  packageName: KnownPackage | null;
  url: string;
  expectedSizeBytes: number;
  expectedSha256: string;
  destPath: string;
  maxAttempts: number;
  downloadErrorCode: string;
  sizeErrorCode: string;
  checksumErrorCode: string;
}): Promise<string> {
  const started = Date.now();
  let lastStatus: number | null = null;
  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    let bytes: Buffer;
    try {
      const response = await fetch(opts.url);
      lastStatus = response.status;
      if (!response.ok) {
        if (attempt < opts.maxAttempts && response.status >= 500) {
          await delay(attempt * 2_000);
          continue;
        }
        throw new BuildError(opts.downloadErrorCode, {
          step: opts.step,
          packageName: opts.packageName,
          httpStatus: response.status,
          errorCategory:
            response.status === 403 ? "http_403" : "other_http_status",
          attempts: attempt,
          elapsedMs: Date.now() - started,
        });
      }
      bytes = Buffer.from(await response.arrayBuffer());
    } catch (err) {
      if (err instanceof BuildError) throw err;
      if (attempt < opts.maxAttempts) {
        await delay(attempt * 2_000);
        continue;
      }
      throw new BuildError(opts.downloadErrorCode, {
        step: opts.step,
        packageName: opts.packageName,
        httpStatus: lastStatus,
        errorCategory: "connection_failed",
        attempts: attempt,
        elapsedMs: Date.now() - started,
      });
    }

    // Stop immediately on size or hash mismatch (never retry a bad digest).
    if (bytes.byteLength !== opts.expectedSizeBytes) {
      throw new BuildError(opts.sizeErrorCode, {
        step: opts.step,
        packageName: opts.packageName,
        httpStatus: lastStatus,
        errorCategory: "size_mismatch",
        attempts: attempt,
        elapsedMs: Date.now() - started,
      });
    }
    const actualSha = sha256Buffer(bytes);
    if (actualSha !== opts.expectedSha256) {
      throw new BuildError(opts.checksumErrorCode, {
        step: opts.step,
        packageName: opts.packageName,
        httpStatus: lastStatus,
        errorCategory: "checksum_mismatch",
        attempts: attempt,
        elapsedMs: Date.now() - started,
      });
    }
    writeFileSync(opts.destPath, bytes);
    return actualSha;
  }
  throw new BuildError(opts.downloadErrorCode, {
    step: opts.step,
    packageName: opts.packageName,
    httpStatus: lastStatus,
    errorCategory:
      lastStatus === 403
        ? "http_403"
        : lastStatus !== null
          ? "other_http_status"
          : "connection_failed",
    attempts: opts.maxAttempts,
    elapsedMs: Date.now() - started,
  });
}

async function main(): Promise<void> {
  const startedAll = Date.now();
  let stepReached = "parse_args";
  let variant: BuildVariant | null = null;
  let evidenceDir: string | undefined;
  let diskStart: number | null = null;
  let createdRipgrepCacheDir: string | undefined;

  // Capture token only for the single Electron binary download step, then strip from process.env immediately.
  const electronGithubToken = process.env.GITHUB_TOKEN || undefined;
  delete process.env.GITHUB_TOKEN;
  delete process.env.GH_TOKEN;

  try {
    // 1. Validate CLI arguments BEFORE touching any directory or reading config.
    const parsed = parseStrictArgs(process.argv.slice(2));
    variant = parsed.variant;
    const { outDir, buildHome, patch: localPatch } = parsed;
    evidenceDir = parsed.evidenceDir;
    console.log(`[build] step=parse_args status=ok variant=${variant}`);

    const config = JSON.parse(
      readFileSync(join(import.meta.dirname, "config.json"), "utf8"),
    ) as Config;

    stepReached = "platform_check";
    if (process.platform !== "darwin" || process.arch !== "arm64") {
      throw new BuildError("E_PLATFORM_UNSUPPORTED", {
        step: stepReached,
        errorCategory: "unknown",
      });
    }

    // Never delete an existing build target.
    stepReached = "target_check";
    if (existsSync(outDir)) {
      throw new BuildError("E_BUILD_TARGET_EXISTS", {
        step: stepReached,
        errorCategory: "unknown",
      });
    }

    const outParent = dirname(outDir);
    if (!existsSync(outParent)) {
      mkdirSync(outParent, { recursive: true });
    }
    mkdirSync(buildHome, { recursive: true });
    const buildTmpDir = join(buildHome, "tmp");
    mkdirSync(buildTmpDir, { recursive: true });

    stepReached = "disk_check";
    const available = freeGiB(outParent);
    diskStart = available;
    console.log(`[build] step=disk_check status=ok free_gib=${available}`);
    if (available < 14) {
      throw new BuildError("E_LOW_DISK", {
        step: stepReached,
        errorCategory: "out_of_disk",
      });
    }

    stepReached = "node_check";
    const nodeActual = process.versions.node;
    if (nodeActual !== config.vscode.nodeVersion) {
      throw new BuildError("E_NODE_VERSION_MISMATCH", {
        step: stepReached,
        errorCategory: "unknown",
      });
    }
    console.log(`[build] step=node_check status=ok version=${nodeActual}`);

    // 2. Obtain and verify mod patch (no token passed).
    // Reads --patch or the file at config.mod.patchPath in the checkout. Never downloads it.
    stepReached = "verify_patch";
    const patchFile = join(buildHome, "changes.patch");
    const resolvedLocalPatch =
      localPatch ??
      (existsSync(resolve(config.mod.patchPath))
        ? resolve(config.mod.patchPath)
        : undefined);
    if (!resolvedLocalPatch || !existsSync(resolvedLocalPatch)) {
      throw new BuildError("E_PATCH_FILE_MISSING", {
        step: stepReached,
        errorCategory: "unknown",
      });
    }
    writeFileSync(patchFile, readFileSync(resolvedLocalPatch));
    const actualPatchSha = sha256File(patchFile);
    if (actualPatchSha !== config.mod.patchSha256) {
      throw new BuildError("E_PATCH_SHA256_MISMATCH", {
        step: stepReached,
        errorCategory: "checksum_mismatch",
      });
    }
    console.log(`[build] step=verify_patch status=ok sha256=${actualPatchSha}`);

    // 3. Create target directory and clone microsoft/vscode at pinned commit (no token).
    stepReached = "git_clone";
    mkdirSync(outDir, { recursive: false });
    const cleanEnv = buildCleanEnv(process.env, buildHome, buildTmpDir);

    runQuiet("git_init", "E_GIT_INIT_FAILED", "git", ["init", "-q"], {
      cwd: outDir,
      env: cleanEnv,
    });
    runQuiet(
      "git_remote",
      "E_GIT_REMOTE_FAILED",
      "git",
      ["remote", "add", "origin", config.vscode.repository],
      { cwd: outDir, env: cleanEnv },
    );
    await runDownload(
      "git_fetch",
      "E_GIT_FETCH_FAILED",
      "git",
      ["fetch", "--depth", "1", "origin", config.vscode.commit],
      { cwd: outDir, env: cleanEnv },
    );
    runQuiet(
      "git_checkout",
      "E_GIT_CHECKOUT_FAILED",
      "git",
      ["checkout", "--detach", "FETCH_HEAD"],
      { cwd: outDir, env: cleanEnv },
    );
    const checkedOut = runQuiet(
      "git_verify_head",
      "E_GIT_VERIFY_FAILED",
      "git",
      ["rev-parse", "HEAD"],
      { cwd: outDir, env: cleanEnv },
    );
    if (checkedOut !== config.vscode.commit) {
      throw new BuildError("E_VSCODE_COMMIT_MISMATCH", {
        step: "git_verify_head",
        errorCategory: "checksum_mismatch",
      });
    }

    // 4. Apply verified patch ONLY for patched variant, then verify tree state and stamp My Code identity.
    stepReached = "apply_patch_and_brand";
    if (variant === "patched") {
      runQuiet(
        "git_apply_check",
        "E_PATCH_APPLY_CHECK_FAILED",
        "git",
        ["apply", "--check", patchFile],
        { cwd: outDir, env: cleanEnv },
      );
      runQuiet(
        "git_apply",
        "E_PATCH_APPLY_FAILED",
        "git",
        ["apply", patchFile],
        { cwd: outDir, env: cleanEnv },
      );
    }
    verifyWholeTree(
      "pre_build_tree",
      outDir,
      config.vscode.commit,
      variant,
      patchFile,
      buildHome,
      cleanEnv,
    );

    const productPath = join(outDir, "product.json");
    if (existsSync(join(outDir, "product.overrides.json"))) {
      throw new BuildError("E_UNEXPECTED_PRODUCT_OVERRIDES", {
        step: stepReached,
        errorCategory: "unknown",
      });
    }
    const product = JSON.parse(readFileSync(productPath, "utf8")) as Record<
      string,
      unknown
    >;
    Object.assign(product, config.vscode.productIdentity);
    writeFileSync(productPath, JSON.stringify(product, null, "\t") + "\n");
    console.log("[build] step=brand_product status=ok");

    // 5. Ensure exact pnpm version (no token) and prepend its bin dir to PATH.
    stepReached = "install_pnpm";
    let pnpmCmd = "pnpm";
    const existingPnpm = spawnSync("pnpm", ["--version"], {
      cwd: outDir,
      env: cleanEnv,
      encoding: "utf8",
    });
    if (
      existingPnpm.status !== 0 ||
      (existingPnpm.stdout ?? "").trim() !== config.vscode.pnpmVersion
    ) {
      mkdirSync(join(buildHome, ".pnpm-home"), { recursive: true });
      const pnpmPrefix = join(buildHome, ".pnpm-prefix");
      await runDownload(
        "install_pnpm",
        "E_PNPM_BOOTSTRAP_FAILED",
        "npm",
        [
          "install",
          "--prefix",
          pnpmPrefix,
          "--no-save",
          "--no-audit",
          "--no-fund",
          `pnpm@${config.vscode.pnpmVersion}`,
        ],
        { cwd: outDir, env: cleanEnv },
      );
      const pnpmBinDir = join(pnpmPrefix, "node_modules", ".bin");
      pnpmCmd = join(pnpmBinDir, "pnpm");
      cleanEnv.PATH = `${pnpmBinDir}:${cleanEnv.PATH ?? ""}`;
    }

    const pnpmVer = runQuiet(
      "verify_pnpm",
      "E_PNPM_VERSION_FAILED",
      pnpmCmd,
      ["--version"],
      { cwd: outDir, env: cleanEnv },
    );
    if (pnpmVer !== config.vscode.pnpmVersion) {
      throw new BuildError("E_PNPM_VERSION_MISMATCH", {
        step: "verify_pnpm",
        errorCategory: "unknown",
      });
    }

    // 6. Pre-populate @vscode/ripgrep cache from public release URL (no API, no token, SHA-256 verified).
    stepReached = "prefetch_ripgrep";
    const rgCacheDir = join(
      buildTmpDir,
      `vscode-ripgrep-cache-${config.ripgrep.packageVersion}`,
    );
    if (existsSync(rgCacheDir)) {
      throw new BuildError("E_RIPGREP_CACHE_EXISTS", {
        step: stepReached,
        packageName: "@vscode/ripgrep",
        errorCategory: "unknown",
      });
    }
    mkdirSync(rgCacheDir, { recursive: false });
    createdRipgrepCacheDir = rgCacheDir;
    const rgStarted = Date.now();
    const rgSha = await fetchVerifiedArchive({
      step: "prefetch_ripgrep",
      packageName: "@vscode/ripgrep",
      url: config.ripgrep.url,
      expectedSizeBytes: config.ripgrep.sizeBytes,
      expectedSha256: config.ripgrep.sha256,
      destPath: join(rgCacheDir, config.ripgrep.assetName),
      maxAttempts: 1,
      downloadErrorCode: "E_RIPGREP_DOWNLOAD_FAILED",
      sizeErrorCode: "E_RIPGREP_SIZE_MISMATCH",
      checksumErrorCode: "E_RIPGREP_SHA256_MISMATCH",
    });
    console.log(
      `[build] step=prefetch_ripgrep status=ok sha256=${rgSha} duration_ms=${Date.now() - rgStarted}`,
    );

    // 7. Install dependencies without GITHUB_TOKEN / GH_TOKEN (ELECTRON_SKIP_BINARY_DOWNLOAD=1).
    stepReached = "pnpm_install";
    await runDownload(
      "pnpm_install",
      "E_PNPM_INSTALL_FAILED",
      pnpmCmd,
      ["install", "--frozen-lockfile"],
      { cwd: outDir, env: cleanEnv },
    );

    // 8. Download Electron binary: the ONLY call that receives GITHUB_TOKEN (if provided).
    stepReached = "pnpm_electron";
    const electronEnv: NodeJS.ProcessEnv = { ...cleanEnv };
    delete electronEnv.ELECTRON_SKIP_BINARY_DOWNLOAD;
    if (electronGithubToken) {
      electronEnv.GITHUB_TOKEN = electronGithubToken;
    }
    await runDownload(
      "pnpm_electron",
      "E_ELECTRON_DOWNLOAD_FAILED",
      pnpmCmd,
      ["run", "electron"],
      { cwd: outDir, env: electronEnv },
    );

    // 9. Build client, extensions, and copilot without any token.
    stepReached = "pnpm_build_fast";
    await runDownload(
      "pnpm_build_fast",
      "E_BUILD_FAST_FAILED",
      pnpmCmd,
      ["run", "build-fast"],
      { cwd: outDir, env: cleanEnv },
    );

    // 10. Verify whole source tree, product.json, mod compiled output, and My Code bundle identity.
    stepReached = "verify_bundle";
    verifyWholeTree(
      "post_build_tree",
      outDir,
      config.vscode.commit,
      variant,
      patchFile,
      buildHome,
      cleanEnv,
    );
    if (existsSync(join(outDir, "product.overrides.json"))) {
      throw new BuildError("E_UNEXPECTED_PRODUCT_OVERRIDES", {
        step: stepReached,
        errorCategory: "build_failed",
      });
    }
    const baseProductRaw = runQuiet(
      "verify_base_product",
      "E_PRODUCT_JSON_DRIFT",
      "git",
      ["show", `${config.vscode.commit}:product.json`],
      { cwd: outDir, env: cleanEnv },
    );
    let actualProductObj: Record<string, unknown>;
    let expectedProductObj: Record<string, unknown>;
    try {
      actualProductObj = JSON.parse(
        readFileSync(join(outDir, "product.json"), "utf8"),
      ) as Record<string, unknown>;
      expectedProductObj = JSON.parse(baseProductRaw) as Record<
        string,
        unknown
      >;
    } catch {
      throw new BuildError("E_PRODUCT_JSON_DRIFT", {
        step: stepReached,
        errorCategory: "build_failed",
      });
    }
    Object.assign(expectedProductObj, config.vscode.productIdentity);
    if (!isDeepStrictEqual(actualProductObj, expectedProductObj)) {
      throw new BuildError("E_PRODUCT_JSON_DRIFT", {
        step: stepReached,
        errorCategory: "build_failed",
      });
    }

    const modEntryRel = "vs/workbench/contrib/skin/browser/inlineEdit";
    const modCompiledPath = join(outDir, "out", `${modEntryRel}.js`);
    const modSourcePath = join(outDir, "src", `${modEntryRel}.ts`);
    if (variant === "patched") {
      if (!existsSync(modCompiledPath) || !existsSync(modSourcePath)) {
        throw new BuildError("E_MOD_COMPILED_OUTPUT_MISSING", {
          step: stepReached,
          errorCategory: "build_failed",
        });
      }
      if (statSync(modCompiledPath).mtimeMs < statSync(modSourcePath).mtimeMs) {
        throw new BuildError("E_MOD_COMPILED_OUTPUT_STALE", {
          step: stepReached,
          errorCategory: "build_failed",
        });
      }
    } else if (existsSync(modCompiledPath)) {
      throw new BuildError("E_UNEXPECTED_MOD_OUTPUT_IN_STOCK", {
        step: stepReached,
        errorCategory: "build_failed",
      });
    }

    const appContents = join(
      outDir,
      ".build",
      "electron",
      `${config.vscode.productIdentity.nameLong}.app`,
      "Contents",
    );
    const executable = join(
      appContents,
      "MacOS",
      config.vscode.productIdentity.nameShort,
    );
    if (!existsSync(executable)) {
      throw new BuildError("E_MY_CODE_BINARY_MISSING", {
        step: stepReached,
        errorCategory: "build_failed",
      });
    }
    if (!existsSync(join(outDir, "out", "main.js"))) {
      throw new BuildError("E_MAIN_JS_MISSING", {
        step: stepReached,
        errorCategory: "build_failed",
      });
    }
    if (
      !existsSync(join(outDir, "extensions", "copilot", "dist", "extension.js"))
    ) {
      throw new BuildError("E_COPILOT_DIST_MISSING", {
        step: stepReached,
        packageName: "copilot",
        errorCategory: "build_failed",
      });
    }

    const plutilRes = spawnSync(
      "/usr/bin/plutil",
      ["-convert", "json", "-o", "-", join(appContents, "Info.plist")],
      { cwd: outDir, env: cleanEnv, encoding: "utf8" },
    );
    if (plutilRes.error || plutilRes.status !== 0) {
      throw new BuildError("E_PLUTIL_FAILED", {
        step: stepReached,
        exitCode: plutilRes.status,
        signal: normalizeSignal(plutilRes.signal),
        errorCategory: "build_failed",
      });
    }
    let plist: Record<string, string>;
    try {
      plist = JSON.parse(plutilRes.stdout ?? "") as Record<string, string>;
    } catch {
      throw new BuildError("E_PLUTIL_JSON_INVALID", {
        step: stepReached,
        errorCategory: "build_failed",
      });
    }
    if (
      plist.CFBundleName !== config.vscode.productIdentity.nameLong ||
      plist.CFBundleIdentifier !==
        config.vscode.productIdentity.darwinBundleIdentifier
    ) {
      throw new BuildError("E_BUNDLE_IDENTITY_MISMATCH", {
        step: stepReached,
        errorCategory: "build_failed",
      });
    }
    console.log(
      `[build] step=verify_bundle status=ok variant=${variant} bundle_id=${config.vscode.productIdentity.darwinBundleIdentifier} free_gib=${freeGiB(outParent)}`,
    );
  } catch (err) {
    const isBuildErr = err instanceof BuildError;
    const code = isBuildErr ? err.code : "E_UNEXPECTED_ERROR";
    const f = isBuildErr ? err.facts : {};
    const step = f.step ?? stepReached;
    const errorCategory: ErrorCategory = f.errorCategory ?? "unknown";
    const packageName = f.packageName ?? null;
    const exitCode = f.exitCode ?? null;
    const signal = f.signal ?? null;
    const httpStatus = f.httpStatus ?? null;
    const attempts = f.attempts ?? 1;
    const stepElapsedMs = f.elapsedMs ?? null;

    console.error(
      `[build] result=fail variant=${variant ?? "none"} step=${step} code=${code} category=${errorCategory} package=${packageName ?? "none"} http_status=${httpStatus ?? "none"} exit_code=${exitCode ?? "none"} signal=${signal ?? "none"} attempts=${attempts}`,
    );
    if (evidenceDir && existsSync(evidenceDir)) {
      try {
        const buildDiagnostics = {
          passed: false,
          phase: "build",
          variant,
          stepReached: step,
          errorCode: code,
          errorCategory,
          packageName,
          exitCode,
          signal,
          httpStatus,
          attempts,
          timingsMs: {
            total: Date.now() - startedAll,
            step: stepElapsedMs,
          },
          diskFreeGiB: {
            start: diskStart,
            end: freeGiB(evidenceDir),
          },
        };
        writeFileSync(
          join(evidenceDir, "diagnostics.json"),
          JSON.stringify(buildDiagnostics, null, 2) + "\n",
        );
      } catch {
        // do not mask original error
      }
    }
    process.exitCode = 1;
  } finally {
    // Clean up ONLY the ripgrep cache directory we created. Never delete outDir or buildHome.
    if (createdRipgrepCacheDir && existsSync(createdRipgrepCacheDir)) {
      try {
        rmSync(createdRipgrepCacheDir, { recursive: true, force: true });
      } catch {
        console.error(
          "[build] step=cleanup_ripgrep_cache status=fail code=E_CLEANUP_FAILED",
        );
        process.exitCode = 1;
      }
    }
  }
}

if (import.meta.main) {
  main();
}
