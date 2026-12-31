import fs from "node:fs";
import path from "node:path";

import { minimatch } from "minimatch";

import { nativeManifestSchema } from "../app-config/schema.js";
import {
  scanDatabaseSchema,
  scanDbToolScoping,
  scanDrizzlePush,
  scanEmptyMigrations,
  scanEnvCredentials,
  scanEnvMutation,
  scanExplicitCollabAccess,
  scanIdentityColumnsRegistered,
  scanLocalhostFallback,
  scanResourceActionAccess,
  scanServerPluginDefaultExport,
  scanUnscopedCredentials,
  scanUnscopedQueries,
  scanWorkspaceDatabaseSchemas,
  parseTestEnvKeys,
} from "../guards/index.js";
import type { GuardFinding, GuardResult } from "../guards/index.js";
import {
  AGENT_NATIVE_MIGRATION_GUIDE_URL,
  AGENT_NATIVE_UPGRADE_CODEMOD_COMMAND,
  loadMigrationManifestsForProject,
  resolveMigrationSymbolMove,
  scanDeprecatedImports,
  type MigrationManifest,
} from "../package-lifecycle/index.js";
import { readAgentNativeJsonConfig } from "../vite/agent-native-config-loader.js";
import { formatBytes, scanCleanTargets } from "./clean.js";
import {
  loadActiveMigrationDependencies,
  isDirectCoreDependency,
  readCliCoreVersion,
  readUpgradeEnvironment,
  resolveInstalledPackageVersion,
  selectMigrationDependencies,
  type PackageJsonLike,
} from "./upgrade.js";

const AGENTKIT_CHAT_MIGRATION_GUIDE_URL = new URL(
  "../../docs/migrations/agentkit-chat.md",
  import.meta.url,
).href;
const AGENTKIT_CHAT_MIGRATION_GUIDE_SOURCE_URL =
  "https://github.com/BuilderIO/agent-native/blob/main/packages/core/docs/migrations/agentkit-chat.md";

function resolveRemovedExportMigrationGuide(guide?: string): string {
  return !guide || guide === AGENTKIT_CHAT_MIGRATION_GUIDE_SOURCE_URL
    ? AGENTKIT_CHAT_MIGRATION_GUIDE_URL
    : guide;
}

export type GuardName =
  | "database-schema"
  | "no-drizzle-push"
  | "no-empty-migrations"
  | "no-unscoped-credentials"
  | "no-unscoped-queries"
  | "no-env-credentials"
  | "db-tool-scoping"
  | "no-env-mutation"
  | "no-localhost-fallback"
  | "explicit-collab-access"
  | "identity-columns-registered"
  | "resource-action-access"
  | "feature-dependencies"
  | "server-plugin-default-export"
  | "migration-manifest"
  | "native-manifest";

export const ALL_GUARD_NAMES: GuardName[] = [
  "database-schema",
  "no-drizzle-push",
  "no-empty-migrations",
  "no-unscoped-credentials",
  "no-unscoped-queries",
  "no-env-credentials",
  "db-tool-scoping",
  "no-env-mutation",
  "no-localhost-fallback",
  "explicit-collab-access",
  "identity-columns-registered",
  "resource-action-access",
  "feature-dependencies",
  "server-plugin-default-export",
  "migration-manifest",
  "native-manifest",
];

export interface DoctorConfig {
  disabledGuards: string[];
  dbToolScopingDenylist: Record<string, string>;
  testEnvKeys: string[];
  failOnBuild: boolean;
}

const DEFAULT_DOCTOR_CONFIG: DoctorConfig = {
  disabledGuards: [],
  dbToolScopingDenylist: {},
  testEnvKeys: [],
  failOnBuild: true,
};

export interface DoctorFinding {
  guard: string;
  file: string;
  line: number;
  message: string;
}

export interface DoctorReport {
  ok: boolean;
  findings: DoctorFinding[];
  warnings: DoctorFinding[];
  guardsRun: string[];
}

interface DoctorGuardResult extends GuardResult {
  warnings?: GuardFinding[];
}

export function readDoctorConfig(root: string): DoctorConfig {
  const manifestPath = path.join(root, "agent-native.json");
  if (!fs.existsSync(manifestPath)) {
    return {
      ...DEFAULT_DOCTOR_CONFIG,
      dbToolScopingDenylist: {},
      testEnvKeys: [],
    };
  }
  try {
    const raw = fs.readFileSync(manifestPath, "utf-8");
    const parsed = JSON.parse(raw) as { doctor?: Record<string, unknown> };
    const doctor = parsed.doctor ?? {};
    const disabledGuards = Array.isArray(doctor.disabledGuards)
      ? doctor.disabledGuards.filter((v): v is string => typeof v === "string")
      : [];
    const dbToolScopingDenylist =
      doctor.dbToolScopingDenylist &&
      typeof doctor.dbToolScopingDenylist === "object"
        ? (Object.fromEntries(
            Object.entries(
              doctor.dbToolScopingDenylist as Record<string, unknown>,
            ).filter(
              (entry): entry is [string, string] =>
                typeof entry[1] === "string",
            ),
          ) as Record<string, string>)
        : {};
    const failOnBuild =
      typeof doctor.failOnBuild === "boolean"
        ? doctor.failOnBuild
        : DEFAULT_DOCTOR_CONFIG.failOnBuild;
    const testEnvKeys = parseTestEnvKeys(doctor.testEnvKeys);
    return { disabledGuards, dbToolScopingDenylist, testEnvKeys, failOnBuild };
  } catch (error) {
    throw new Error(
      `Could not read Doctor configuration from ${manifestPath}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

function runGuard(
  name: GuardName,
  root: string,
  config: DoctorConfig,
  migrationManifests?: MigrationManifest[],
  shellEnvironment: NodeJS.ProcessEnv = process.env,
): DoctorGuardResult {
  switch (name) {
    case "native-manifest": {
      const file = path.join(root, "agent-native.json");
      if (!fs.existsSync(file)) return { name, findings: [] };
      const manifest: unknown = JSON.parse(fs.readFileSync(file, "utf-8"));
      if (
        !manifest ||
        typeof manifest !== "object" ||
        Array.isArray(manifest)
      ) {
        return {
          name,
          findings: [
            {
              file: "agent-native.json",
              line: 1,
              message: "Expected a manifest object",
            },
          ],
        };
      }
      if (!("native" in manifest)) return { name, findings: [] };
      const result = nativeManifestSchema.safeParse(manifest.native);
      return {
        name,
        findings: result.success
          ? []
          : result.error.issues.map((issue) => ({
              file: "agent-native.json",
              line: 1,
              message: `native.${issue.path.join(".")}: ${issue.message}`,
            })),
      };
    }
    case "database-schema":
      return scanDatabaseSchema({ root });
    case "no-drizzle-push":
      return scanDrizzlePush({ root });
    case "no-empty-migrations":
      return scanEmptyMigrations({ root });
    case "no-unscoped-credentials":
      return scanUnscopedCredentials({ root });
    case "no-unscoped-queries":
      return scanUnscopedQueries({ root, extraExemptPaths: [] });
    case "no-env-credentials":
      return scanEnvCredentials({ root, testEnvKeys: config.testEnvKeys });
    case "db-tool-scoping":
      return scanDbToolScoping({
        root,
        denylist: config.dbToolScopingDenylist,
      });
    case "no-env-mutation":
      return scanEnvMutation({ root });
    case "no-localhost-fallback":
      return scanLocalhostFallback({ root, extraExemptPaths: [] });
    case "explicit-collab-access":
      return scanExplicitCollabAccess({ root });
    case "identity-columns-registered":
      return scanIdentityColumnsRegistered({ root });
    case "resource-action-access":
      return scanResourceActionAccess({ root });
    case "feature-dependencies": {
      let packageJson: unknown;
      const packageJsonPath = path.join(root, "package.json");
      try {
        packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") {
          return { name, findings: [] };
        }
        throw new Error(
          `Could not read ${packageJsonPath}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      if (
        packageJson === null ||
        typeof packageJson !== "object" ||
        Array.isArray(packageJson)
      ) {
        throw new Error(`Invalid ${packageJsonPath}: expected a JSON object`);
      }
      if (!isDirectCoreDependency(packageJson as PackageJsonLike)) {
        return { name, findings: [] };
      }

      const dependencies = selectMigrationDependencies(
        loadActiveMigrationDependencies(
          root,
          readCliCoreVersion(),
          migrationManifests,
        ),
        readUpgradeEnvironment(root, root, shellEnvironment),
      );
      return {
        name,
        findings: dependencies.flatMap((dependency) =>
          resolveInstalledPackageVersion(root, dependency.name)
            ? []
            : [
                {
                  file: "package.json",
                  line: 1,
                  message: `Configured ${dependency.when} feature requires optional peer ${dependency.name}@${dependency.version}, which is not resolvable. Run \`agent-native upgrade\` to add it. Migration guide: ${AGENT_NATIVE_MIGRATION_GUIDE_URL}`,
                },
              ],
        ),
      };
    }
    case "server-plugin-default-export":
      return scanServerPluginDefaultExport({ root });
    case "migration-manifest": {
      const manifests =
        migrationManifests ?? loadMigrationManifestsForProject(root);
      const imports = scanDeprecatedImports({
        root,
        manifests,
      });
      return {
        name,
        findings: imports
          .filter(
            (finding) =>
              finding.status === "active" || finding.status === "removed",
          )
          .map((finding) => {
            const move = manifests
              .map((manifest) => manifest.moves[finding.from])
              .find(Boolean);
            const destinations = finding.symbols.length
              ? finding.symbols
                  .map((symbol) => {
                    const destination = move
                      ? resolveMigrationSymbolMove(move, symbol)?.to
                      : undefined;
                    return `${symbol} → ${destination ?? finding.to.join(", ")}`;
                  })
                  .join(", ")
              : finding.to.join(", ");
            return {
              file: path.relative(root, finding.file),
              line: finding.line,
              message:
                finding.status === "removed"
                  ? `${finding.symbols.join(", ")} was removed from ${finding.from}. See the migration guide: ${resolveRemovedExportMigrationGuide(finding.migrationGuide)}`
                  : `${finding.from}${finding.symbols.length > 0 ? ` (${finding.symbols.join(", ")})` : ""} moves to ${destinations}. Run: ${AGENT_NATIVE_UPGRADE_CODEMOD_COMMAND}. Migration guide: ${AGENT_NATIVE_MIGRATION_GUIDE_URL}`,
            };
          }),
        warnings: imports
          .filter((finding) => finding.status === "planned")
          .map((finding) => ({
            file: path.relative(root, finding.file),
            line: finding.line,
            message: `${finding.from} is planned to move to ${finding.to.join(", ")} in a future release. No rewrite is available yet.`,
          })),
      };
    }
  }
}

export interface RunDoctorScanOptions {
  root: string;
  only?: string[];
  migrationManifests?: MigrationManifest[];
  shellEnvironment?: NodeJS.ProcessEnv;
}

export function runDoctorScan(options: RunDoctorScanOptions): DoctorReport {
  const root = options.root;
  const config = readDoctorConfig(root);

  let names: GuardName[];
  if (options.only && options.only.length > 0) {
    const knownOnly = options.only.filter((n): n is GuardName =>
      (ALL_GUARD_NAMES as string[]).includes(n),
    );
    names = knownOnly;
  } else {
    names = ALL_GUARD_NAMES.filter(
      (n) =>
        n === "migration-manifest" ||
        n === "native-manifest" ||
        !config.disabledGuards.includes(n),
    );
  }

  const findings: DoctorFinding[] = [];
  const warnings: DoctorFinding[] = [];
  for (const name of names) {
    const result = runGuard(
      name,
      root,
      config,
      options.migrationManifests,
      options.shellEnvironment,
    );
    for (const f of result.findings) {
      findings.push({
        guard: name,
        file: f.file,
        line: f.line,
        message: f.message,
      });
    }
    for (const warning of result.warnings ?? []) {
      warnings.push({
        guard: name,
        file: warning.file,
        line: warning.line,
        message: warning.message,
      });
    }
  }

  return {
    ok: findings.length === 0,
    findings,
    warnings,
    guardsRun: names,
  };
}

interface WorkspaceDoctorRoots {
  appRoots: string[];
  scanRoots: string[];
}

function workspaceDoctorRoots(root: string): WorkspaceDoctorRoots | null {
  const packagePath = path.join(root, "package.json");
  if (!fs.existsSync(packagePath)) return null;

  try {
    const packageJson = JSON.parse(fs.readFileSync(packagePath, "utf-8"));
    if (typeof packageJson?.["agent-native"]?.workspaceCore !== "string") {
      return null;
    }
  } catch (error) {
    throw new Error(
      `Could not read workspace metadata from ${packagePath}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const workspaceConfig = readAgentNativeJsonConfig(root).deployment?.workspace;
  const resolvedRoot = path.resolve(root);
  const appsDir = path.resolve(root, workspaceConfig?.appsDirectory ?? "apps");
  if (!fs.existsSync(appsDir)) return null;
  const include = workspaceConfig?.appInclude;
  const isWorkspaceRoot = appsDir === resolvedRoot;

  const appRoots = fs
    .readdirSync(appsDir, { withFileTypes: true })
    .filter((entry) => {
      if (!entry.isDirectory()) return false;
      if (entry.name.startsWith(".") || entry.name === "node_modules") {
        return false;
      }
      if (isWorkspaceRoot && entry.name === "packages") return false;
      return (
        !include || include.some((pattern) => minimatch(entry.name, pattern))
      );
    })
    .map((entry) => path.join(appsDir, entry.name))
    .filter((appRoot) => fs.existsSync(path.join(appRoot, "package.json")))
    .sort();
  const scanRoots = [...appRoots];
  const sharedRoot = path.join(root, "packages", "shared");
  if (fs.existsSync(path.join(sharedRoot, "package.json"))) {
    scanRoots.push(sharedRoot);
  }
  return { appRoots, scanRoots };
}

function prefixWorkspaceFindings(
  findings: DoctorFinding[],
  root: string,
  appRoot: string,
): DoctorFinding[] {
  const prefix = path.relative(root, appRoot).replaceAll("\\", "/");
  return findings.map((finding) => ({
    ...finding,
    file: `${prefix}/${finding.file}`,
  }));
}

function runWorkspaceDoctorScan(
  root: string,
  appRoots: string[],
  scanRoots: string[],
  only?: string[],
): DoctorReport {
  const reports = scanRoots.map((scanRoot) => ({
    scanRoot,
    report: runDoctorScan({ root: scanRoot, only }),
  }));

  const guardsRun = Array.from(
    new Set(reports.flatMap(({ report }) => report.guardsRun)),
  );
  const findings = reports.flatMap(({ scanRoot, report }) =>
    prefixWorkspaceFindings(report.findings, root, scanRoot),
  );
  if (
    (!only || only.length === 0 || only.includes("database-schema")) &&
    !readDoctorConfig(root).disabledGuards.includes("database-schema")
  ) {
    const enabledAppRoots = appRoots.filter(
      (appRoot) =>
        !readDoctorConfig(appRoot).disabledGuards.includes("database-schema"),
    );
    for (const conflict of scanWorkspaceDatabaseSchemas(
      root,
      enabledAppRoots,
    )) {
      findings.push({
        guard: "database-schema",
        file: conflict.file,
        line: conflict.line,
        message: conflict.message,
      });
    }
  }

  return {
    ok: findings.length === 0,
    findings,
    warnings: reports.flatMap(({ scanRoot, report }) =>
      prefixWorkspaceFindings(report.warnings, root, scanRoot),
    ),
    guardsRun,
  };
}

export const LOW_DISK_FREE_BYTES = 500 * 1024 * 1024;

export interface DoctorDisk {
  freeBytes: number;
  totalBytes: number;
  reclaimableBytes?: number;
  scanFailures?: number;
  low: boolean;
}

export interface DoctorDiskError {
  error: string;
}

export type DoctorDiskReport = DoctorDisk | DoctorDiskError;

export function checkDisk(
  root: string,
  { measureReclaimable = false } = {},
): DoctorDiskReport {
  let stats: fs.StatsFs;
  try {
    stats = fs.statfsSync(root);
  } catch (err) {
    return {
      error: `could not read free space for ${root}: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
  const freeBytes = Number(stats.bavail) * Number(stats.bsize);
  const disk: DoctorDisk = {
    freeBytes,
    totalBytes: Number(stats.blocks) * Number(stats.bsize),
    low: freeBytes < LOW_DISK_FREE_BYTES,
  };
  if (!measureReclaimable) return disk;

  const scan = scanCleanTargets({ root });
  return {
    ...disk,
    reclaimableBytes: scan.targets.reduce(
      (total, target) => total + target.bytes,
      0,
    ),
    scanFailures: scan.failures.length,
  };
}

function formatDiskLine(disk: DoctorDiskReport): string {
  if ("error" in disk) return `Disk: ${disk.error}`;
  const space = `${formatBytes(disk.freeBytes)} free of ${formatBytes(disk.totalBytes)}`;
  if (disk.reclaimableBytes === undefined) {
    return disk.low
      ? `Disk: ${space} — LOW. \`agent-native clean\` frees build caches (\`doctor --disk\` measures how much).`
      : `Disk: ${space}.`;
  }
  const partial =
    disk.scanFailures && disk.scanFailures > 0
      ? ` (at least — ${disk.scanFailures} path(s) unreadable)`
      : "";
  const reclaim = `\`agent-native clean\` can reclaim ${formatBytes(disk.reclaimableBytes)} of build caches${partial}.`;
  return disk.low
    ? `Disk: ${space} — LOW. ${reclaim}`
    : `Disk: ${space}. ${reclaim}`;
}

export function shouldFailBuild(
  hasFindings: boolean,
  opts: { strict?: boolean; failOnBuild?: boolean },
): boolean {
  return hasFindings && Boolean(opts.strict || opts.failOnBuild);
}

export interface DoctorIo {
  log: (message: string) => void;
  err: (message: string) => void;
}

const defaultIo: DoctorIo = {
  log: (message) => console.log(message),
  err: (message) => console.error(message),
};

function formatDoctorHuman(
  report: DoctorReport,
  root: string,
  disk: DoctorDiskReport,
  workspaceApps?: string[],
): string {
  const lines: string[] = [];
  lines.push(`agent-native doctor: ${root}`);
  if (workspaceApps) {
    lines.push(
      `Workspace apps scanned: ${workspaceApps.join(", ") || "(none)"}`,
    );
  }
  lines.push(`Guards run: ${report.guardsRun.join(", ") || "(none)"}`);
  lines.push(formatDiskLine(disk));
  if (report.findings.length === 0) {
    lines.push("Clean — no findings.");
  } else {
    lines.push(`${report.findings.length} finding(s):`);
    for (const f of report.findings) {
      lines.push(`  [${f.guard}] ${f.file}:${f.line} — ${f.message}`);
    }
  }
  if (report.warnings.length > 0) {
    lines.push(`${report.warnings.length} warning(s):`);
    for (const warning of report.warnings) {
      lines.push(
        `  [${warning.guard}] ${warning.file}:${warning.line} — ${warning.message}`,
      );
    }
  }
  return lines.join("\n");
}

export interface DoctorCliOptions {
  json?: boolean;
  cwd?: string;
  only?: string[];
  strict?: boolean;
  help?: boolean;
  fix?: boolean;
  disk?: boolean;
}

export function parseDoctorArgs(argv: string[]): DoctorCliOptions {
  const opts: DoctorCliOptions = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else if (arg === "--json") {
      opts.json = true;
    } else if (arg === "--strict") {
      opts.strict = true;
    } else if (arg === "--fix") {
      opts.fix = true;
    } else if (arg === "--disk") {
      opts.disk = true;
    } else if (arg === "--cwd" && argv[i + 1] !== undefined) {
      opts.cwd = argv[++i];
    } else if (arg.startsWith("--cwd=")) {
      opts.cwd = arg.slice("--cwd=".length);
    } else if (arg === "--only" && argv[i + 1] !== undefined) {
      opts.only = splitGuardList(argv[++i]);
    } else if (arg.startsWith("--only=")) {
      opts.only = splitGuardList(arg.slice("--only=".length));
    }
  }
  return opts;
}

function splitGuardList(value: string): string[] {
  return value
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function printDoctorHelp(io: Pick<DoctorIo, "log"> = defaultIo): void {
  io.log(
    [
      "Usage:",
      "  agent-native doctor                        Scan app source for security-critical guard violations",
      "  agent-native doctor --json                 Machine-readable report: { ok, findings, warnings, guardsRun, disk, strict }",
      "  agent-native doctor --only <guard,guard>   Run only the named guard(s)",
      "  agent-native doctor --strict                Keep the build gate explicit when invoked by `agent-native build`",
      "  agent-native doctor --cwd <dir>             Run against a project root other than the current directory",
      "  agent-native doctor --disk                  Also measure what `agent-native clean` would reclaim (scans every build cache)",
      "  agent-native doctor --fix                   Not implemented in this version",
      "  agent-native doctor --help                  Show this help",
      "",
      `Guards: ${ALL_GUARD_NAMES.join(", ")}`,
      "",
      "Exit codes: 0 clean, 1 findings present, 2 usage/execution error.",
      "",
      "Every run also reports free space on the volume holding the project;",
      "`--disk` adds how much of it `agent-native clean` could give back. Disk",
      "is advisory — it never changes the exit code.",
      "",
      "`agent-native build` runs doctor before the build and fails on findings",
      'by default. Set `agent-native.json` to `{ "doctor": {',
      '\"failOnBuild\": false } }` only with a reviewed reason; `--strict`',
      "always keeps the gate enabled.",
      "",
      "For dependency-pin health (framework overrides/patches, stale",
      "@agent-native/* pins), run `agent-native upgrade check` instead.",
      `For import migrations, run \`${AGENT_NATIVE_UPGRADE_CODEMOD_COMMAND}\`.`,
    ].join("\n"),
  );
}

export async function runDoctor(
  argv: string[],
  io: DoctorIo = defaultIo,
): Promise<number> {
  const opts = parseDoctorArgs(argv);

  if (opts.help) {
    printDoctorHelp(io);
    return 0;
  }

  if (opts.fix) {
    io.err(
      "agent-native doctor --fix is not implemented in this version. Fix findings manually and re-run `agent-native doctor`.",
    );
    return 2;
  }

  const root = path.resolve(opts.cwd ?? process.cwd());
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    const message = `--cwd path does not exist or is not a directory: ${root}`;
    if (opts.json) io.err(JSON.stringify({ ok: false, message }, null, 2));
    else io.err(message);
    return 2;
  }

  if (opts.only) {
    const unknown = opts.only.filter(
      (n) => !(ALL_GUARD_NAMES as string[]).includes(n),
    );
    if (unknown.length > 0) {
      const message = `Unknown guard name(s) in --only: ${unknown.join(", ")}. Known guards: ${ALL_GUARD_NAMES.join(", ")}`;
      if (opts.json) io.err(JSON.stringify({ ok: false, message }, null, 2));
      else io.err(message);
      return 2;
    }
  }

  const workspaceRoots = workspaceDoctorRoots(root);
  const report =
    workspaceRoots === null
      ? runDoctorScan({ root, only: opts.only })
      : runWorkspaceDoctorScan(
          root,
          workspaceRoots.appRoots,
          workspaceRoots.scanRoots,
          opts.only,
        );
  const disk = checkDisk(root, { measureReclaimable: Boolean(opts.disk) });

  if (opts.json) {
    io.log(
      JSON.stringify(
        {
          ...report,
          ...(workspaceRoots === null
            ? {}
            : {
                workspaceApps: workspaceRoots.appRoots.map((appRoot) =>
                  path.relative(root, appRoot).replaceAll("\\", "/"),
                ),
              }),
          disk,
          strict: Boolean(opts.strict),
        },
        null,
        2,
      ),
    );
  } else {
    io.log(
      formatDoctorHuman(
        report,
        root,
        disk,
        workspaceRoots?.appRoots.map((appRoot) =>
          path.relative(root, appRoot).replaceAll("\\", "/"),
        ),
      ),
    );
    if (!report.ok) {
      io.err("");
      io.err(
        "agent-native doctor found issues above. Fix them, or add a `// guard:allow-<check> — reason` opt-out with reviewer approval.",
      );
    }
  }

  return report.ok ? 0 : 1;
}

export interface DoctorBuildHookOptions {
  cwd: string;
  strict?: boolean;
}

export interface DoctorBuildHookResult {
  ok: boolean;
  report: DoctorReport;
}

export async function runDoctorBuildHook(
  options: DoctorBuildHookOptions,
  io: DoctorIo = defaultIo,
): Promise<DoctorBuildHookResult> {
  const root = path.resolve(options.cwd);
  const config = readDoctorConfig(root);
  const workspaceRoots = workspaceDoctorRoots(root);
  const report =
    workspaceRoots === null
      ? runDoctorScan({ root })
      : runWorkspaceDoctorScan(
          root,
          workspaceRoots.appRoots,
          workspaceRoots.scanRoots,
        );

  if (report.findings.length > 0) {
    io.err(
      `\n[doctor] ${report.findings.length} finding(s) from \`agent-native doctor\` — fix them before the build can continue.`,
    );
    for (const f of report.findings) {
      io.err(`  [${f.guard}] ${f.file}:${f.line} — ${f.message}`);
    }
  }
  if (report.warnings.length > 0) {
    io.err(
      `\n[doctor] ${report.warnings.length} planned migration warning(s) — no rewrite is available yet.`,
    );
    for (const warning of report.warnings) {
      io.err(
        `  [${warning.guard}] ${warning.file}:${warning.line} — ${warning.message}`,
      );
    }
  }

  const fail = shouldFailBuild(report.findings.length > 0, {
    strict: options.strict,
    failOnBuild: config.failOnBuild,
  });
  if (fail) {
    io.err(
      `\n[doctor] Failing build: ${options.strict ? "--strict was passed" : "the doctor.failOnBuild gate is enabled (default: true)"}.`,
    );
  }

  return { ok: !fail, report };
}
