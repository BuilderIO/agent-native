#!/usr/bin/env node

import { execFileSync, spawn } from "child_process";
import fs from "fs";
import { createRequire } from "module";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

import crossSpawn from "cross-spawn";

import {
  clearAgentNativeNitroPresetMarker,
  resolveAgentNativeNitroPreset,
} from "../deploy/nitro-preset.js";
import { loadOptionalPeer } from "../shared/optional-peer.js";
import { generateActionRegistryForProject } from "../vite/action-types-plugin.js";
import {
  CREATE_FINISHED_EVENT,
  createFinishedProperties,
  DEPLOY_FINISHED_EVENT,
  deployFinishedProperties,
  noteCreateReturned,
  readPresetForReport,
  reportAtExit,
  startDevReadyReport,
} from "./activation-telemetry.js";
import {
  appendOutputTail,
  buildStepFailureReport,
  settleBuildStep,
} from "./build-failure-report.js";
import { resolveDeployPostBuildInvocation } from "./deploy-build.js";
import {
  cliSpawnOptions,
  tsxInvocation,
  runDevServer,
  WORKSPACE_DEPLOY_BUILD_ENV,
} from "./process.js";
import {
  findBinUpwards,
  findReactRouterInvocation,
} from "./react-router-command.js";
import {
  captureSentryException as captureOptionalSentryException,
  flushSentryTelemetry,
  setCliSentryVersion,
} from "./sentry-telemetry.js";
import {
  classifyCliImportError,
  shouldTrackCliRun,
  telemetryCommandName,
} from "./telemetry-routing.js";
import { createCliTelemetry } from "./telemetry.js";
import { getTemplate } from "./templates-meta.js";

let _version = "unknown";
try {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const pkg = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "../../package.json"), "utf-8"),
  );
  _version = pkg.version;
} catch {}
setCliSentryVersion(_version);

const REQUIRED_NODE_MAJOR = 22;
const REQUIRED_NODE_MINOR = 22;
const _nodeVersion = process.versions.node;
const _nodeIsStable = /^\d+\.\d+\.\d+$/.test(_nodeVersion);
const [_nodeMajor, _nodeMinor] = _nodeVersion.split(".").map(Number);
const _unsupportedNode =
  !_nodeIsStable ||
  _nodeMajor < REQUIRED_NODE_MAJOR ||
  (_nodeMajor === REQUIRED_NODE_MAJOR && _nodeMinor < REQUIRED_NODE_MINOR);
if (_unsupportedNode) {
  console.error(
    `agent-native requires Node.js ${REQUIRED_NODE_MAJOR}.${REQUIRED_NODE_MINOR}.0 or newer, but you're on Node ${process.versions.node}.\n` +
      `Upgrade Node (https://nodejs.org) and re-run. With nvm: \`nvm install ${REQUIRED_NODE_MAJOR}\`.`,
  );
  process.exit(1);
}
const FEEDBACK_URL =
  "https://forms.agent-native.com/f/agent-native-feedback/_16ewV?source=cli";
const BUGS_URL = "https://github.com/BuilderIO/agent-native/issues";

const command = process.argv[2];
const args = process.argv.slice(3).filter((a) => a !== "--");
const telemetryCommand = telemetryCommandName(command);
const cliTelemetry = createCliTelemetry({
  cli: "core",
  cliVersion: _version,
  command: telemetryCommand,
  interactive: Boolean(process.stdin.isTTY && process.stdout.isTTY),
});

function parseScaffoldArgs(argv: string[]): {
  name?: string;
  template?: string;
  standalone: boolean;
  headless: boolean;
} {
  let name: string | undefined;
  let template: string | undefined;
  let standalone = false;
  let headless = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--template" && argv[i + 1]) {
      template = argv[++i];
    } else if (arg.startsWith("--template=")) {
      template = arg.slice("--template=".length);
    } else if (arg === "--standalone") {
      standalone = true;
    } else if (arg === "--headless") {
      headless = true;
    } else if (!arg.startsWith("-") && !name) {
      name = arg;
    }
  }

  return { name, template, standalone, headless };
}

const CREATE_HELP = `agent-native create — set up a project

Usage:
  agent-native create [name] [options]

With a terminal, create opens a guided setup for a Chat workspace, standalone
app, headless app, first-party templates, or a community template.

Options:
  --template <names>  Comma-separated first-party templates or a community GitHub URL
  --standalone        Create one app without Dispatch
  --headless          Create an actions-and-CLI app without a UI
  --help, -h          Show this help

Examples:
  agent-native create
  agent-native create my-platform --template chat,forms
  agent-native create my-app --standalone --template chat
  agent-native create my-app --headless`;

function trackCli(event: string, props?: Record<string, unknown>): void {
  try {
    cliTelemetry.track(event, { command: telemetryCommand, ...props });
  } catch {}
}

function captureCliException(
  error: unknown,
  context?: Parameters<typeof cliTelemetry.captureException>[1],
): void {
  try {
    cliTelemetry.captureException(error, context);
  } catch {}
}

/**
 * Analytics goes out first: loading Sentry can block the event loop for long
 * enough to strand a send that hasn't left yet.
 */
function reportToSentryAndExit(
  code: number,
  error: unknown,
  context?: Parameters<typeof captureOptionalSentryException>[1],
): void {
  void cliTelemetry
    .flush()
    .then(() => captureOptionalSentryException(error, context))
    .then(() => flushSentryTelemetry(2000))
    .finally(() => process.exit(code));
}

process.on("uncaughtException", (err) => {
  console.error(`\n  Unexpected error: ${err.message}\n`);
  console.error(`  Report this bug: ${BUGS_URL}`);
  console.error(`  Send feedback:   ${FEEDBACK_URL}\n`);
  trackCli("cli.crash", { error: err });
  captureCliException(err, { handled: false, tags: { source: "process" } });
  reportToSentryAndExit(1, err);
});

process.on("unhandledRejection", (reason: any) => {
  console.error(`\n  Unhandled error: ${reason?.message ?? reason}\n`);
  console.error(`  Report this bug: ${BUGS_URL}`);
  console.error(`  Send feedback:   ${FEEDBACK_URL}\n`);
  trackCli("cli.crash", { error: reason });
  captureCliException(reason, {
    handled: false,
    tags: { source: "unhandled-rejection" },
  });
  reportToSentryAndExit(1, reason);
});

function handleScaffoldImportError(err: any): void {
  const msg = err?.message ?? String(err);
  const classification = classifyCliImportError(err);
  const looksLikeCorruptCache =
    err?.code === "ERR_MODULE_NOT_FOUND" ||
    err?.code === "MODULE_NOT_FOUND" ||
    err?.code === "ENOENT" ||
    /Cannot find module|tarball|integrity|EINTEGRITY|corrupt|truncated/i.test(
      msg,
    );
  if (classification.kind === "run-store") {
    console.error(`\n  ${msg}\n`);
  } else if (looksLikeCorruptCache) {
    console.error(
      `\n  Failed to load the scaffolder. This usually means an earlier\n  \`npx\` run was interrupted and left a corrupt cache.\n\n  Clear the npx cache and try again:\n    rm -rf ~/.npm/_npx\n    npx @agent-native/core@latest create\n\n  Original error: ${msg}\n`,
    );
  } else {
    console.error(`\n  Failed to load the scaffolder: ${msg}\n`);
  }
  trackCli(classification.event, { error: err });
  captureCliException(err, {
    handled: false,
    tags: { source: classification.source },
  });
  reportToSentryAndExit(1, err);
}

function findViteBin(): string {
  return findBinUpwards("vite") ?? "vite";
}

function findViteJsEntry(): string | null {
  try {
    const require = createRequire(path.join(process.cwd(), "package.json"));
    const pkgJsonPath = require.resolve("vite/package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, "utf-8")) as {
      bin?: string | Record<string, string>;
    };
    const rel = typeof pkg.bin === "string" ? pkg.bin : pkg.bin?.vite;
    if (!rel) return null;
    const entry = path.join(path.dirname(pkgJsonPath), rel);
    return fs.existsSync(entry) ? entry : null;
  } catch {
    return null;
  }
}

function findTsxBin(): string {
  return findBinUpwards("tsx") ?? "tsx";
}

function runTsx(args: string[]): void {
  const target = tsxInvocation(args, findTsxBin());
  run(target.command, target.args, { shell: target.shell });
}

function findTypeScriptCompilerBin(): string | undefined {
  const groups =
    process.platform === "win32"
      ? [
          ["tsgo.cmd", "tsgo"],
          ["tsc.cmd", "tsc"],
        ]
      : [["tsgo"], ["tsc"]];
  for (const names of groups) {
    const found = findBinUpwards(names);
    if (found) return found;
  }
  return undefined;
}

function runTypeScriptCompiler(args: string[]): void {
  const compiler = findTypeScriptCompilerBin();
  if (process.platform === "win32" && args.some((arg) => /[\r\n]/.test(arg))) {
    throw new Error(
      "Cannot run the TypeScript compiler with a newline in an argument on Windows.",
    );
  }
  run(compiler ?? "tsc", args, {
    shell: false,
    spawnProcess: process.platform === "win32" ? crossSpawn.spawn : spawn,
    onError: (error) => {
      if (error.code === "ENOENT") {
        console.error(error.message);
        console.error(
          "Could not execute TypeScript compiler; check that TypeScript and its interpreter are installed.",
        );
        process.exit(1);
      }
      if (error.code === "EACCES") {
        console.error(error.message);
        console.error(
          "Permission denied while executing the TypeScript compiler. Check executable and directory permissions, the compiler location on PATH, and mount options such as noexec.",
        );
        process.exit(1);
      }
      throw error;
    },
  });
}

function isReactRouterFramework(): boolean {
  return (
    fs.existsSync(path.resolve("react-router.config.ts")) ||
    fs.existsSync(path.resolve("react-router.config.js"))
  );
}

function canResolveFromProject(specifier: string): boolean {
  try {
    const requireFromProject = createRequire(path.resolve("package.json"));
    requireFromProject.resolve(specifier);
    return true;
  } catch {
    return false;
  }
}

function projectUsesFsRoutes(): boolean {
  for (const file of [
    path.resolve("app/routes.ts"),
    path.resolve("app/routes.tsx"),
    path.resolve("routes.ts"),
    path.resolve("routes.tsx"),
  ]) {
    try {
      if (
        fs.existsSync(file) &&
        fs.readFileSync(file, "utf-8").includes("@react-router/fs-routes")
      ) {
        return true;
      }
    } catch {}
  }
  return false;
}

function validateReactRouterBuildDependencies(): void {
  const required: Array<[packageName: string, specifier: string]> = [
    ["react-router", "react-router"],
    ["@react-router/dev", "@react-router/dev/vite"],
    ["vite", "vite"],
  ];
  if (projectUsesFsRoutes()) {
    required.push(["@react-router/fs-routes", "@react-router/fs-routes"]);
  }

  const missing = required
    .filter(([, specifier]) => !canResolveFromProject(specifier))
    .map(([packageName]) => packageName);

  if (missing.length === 0) return;

  const packageManager = fs.existsSync(path.resolve("pnpm-lock.yaml"))
    ? "pnpm"
    : fs.existsSync(path.resolve("yarn.lock"))
      ? "yarn"
      : "npm";
  const installCommand =
    packageManager === "pnpm"
      ? `pnpm add ${missing.join(" ")}`
      : packageManager === "yarn"
        ? `yarn add ${missing.join(" ")}`
        : `npm install ${missing.join(" ")}`;

  console.error(
    [
      "React Router framework mode requires build packages that are not installed from this app root.",
      `Missing: ${missing.join(", ")}`,
      `Install them with: ${installCommand}`,
    ].join("\n"),
  );
  process.exit(1);
}

function isWorkspaceRoot(): boolean {
  const pkgPath = path.resolve("package.json");
  if (!fs.existsSync(pkgPath)) return false;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
    return typeof pkg?.["agent-native"]?.workspaceCore === "string";
  } catch {
    return false;
  }
}

function extractNodeInspectFlag(args: string[]): {
  inspectFlag: string | null;
  rest: string[];
} {
  const rest: string[] = [];
  let inspectFlag: string | null = null;
  for (const arg of args) {
    if (/^--inspect(-brk)?(=.+)?$/.test(arg)) {
      inspectFlag = arg;
      continue;
    }
    rest.push(arg);
  }
  return { inspectFlag, rest };
}

/**
 * The exit status the CLI reports for a finished child (57526).
 *
 * `code ?? 0` made a child killed by a signal look successful, so a SIGKILLed `tsc` passed a preflight that then shipped. A signal exit is 128 plus the
 * signal's number, the shell convention: nonzero for a caller that only asks "did it fail", and still the signal for a caller that asks which.
 */
export function childExitCode(
  code: number | null,
  signal: NodeJS.Signals | string | null,
): number {
  if (signal) {
    const number =
      typeof signal === "string"
        ? (os.constants.signals as Record<string, number>)[signal]
        : undefined;
    return typeof number === "number" ? 128 + number : 1;
  }
  return code ?? 1;
}

function run(
  cmd: string,
  cmdArgs: string[],
  opts?: {
    stdio?: "inherit" | "pipe";
    env?: NodeJS.ProcessEnv;
    shell?: boolean;
    onError?: (error: NodeJS.ErrnoException) => void;
    spawnProcess?: typeof spawn;
  },
) {
  const child = (opts?.spawnProcess ?? spawn)(
    cmd,
    cmdArgs,
    cliSpawnOptions(opts),
  );
  if (opts?.onError) child.on("error", opts.onError);
  child.on("exit", (code, signal) => process.exit(childExitCode(code, signal)));
  for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    process.on(sig, () => {
      child.kill(sig);
      setTimeout(() => {
        try {
          child.kill("SIGKILL");
        } catch {}
        process.exit(1);
      }, 5000).unref();
    });
  }
  return child;
}

// Only our own template names: any other folder name is the developer's word.
function inferFirstPartyTemplate(cwd: string): string | undefined {
  const segs = cwd.split(path.sep);
  let template: string | undefined;
  for (let i = 0; i < segs.length - 1; i++) {
    const next = segs[i + 1];
    if (segs[i] === "templates" && next && getTemplate(next)) template = next;
  }
  return template;
}

// What `build` was doing when it ended, for its finished event.
let buildStep = "doctor";
let buildStdoutClosed = false;

function tolerateClosedBuildStdout(): void {
  process.stdout.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code !== "EPIPE") throw err;
    buildStdoutClosed = true;
  });
}

function runBuildStep(
  cmd: string,
  cmdArgs: string[],
  opts: { label: string; env?: NodeJS.ProcessEnv; shell?: boolean },
): Promise<void> {
  return new Promise<void>((resolve) => {
    const child = spawn(cmd, cmdArgs, {
      stdio: ["inherit", "pipe", "pipe"],
      shell: opts.shell ?? process.platform === "win32",
      env: opts.env ?? process.env,
    });

    const output = { stdout: "", stderr: "" };
    let pendingWrites = 0;
    let writesFinished: (() => void) | undefined;
    const relay = (stream: NodeJS.WriteStream, chunk: Buffer) => {
      pendingWrites++;
      stream.write(chunk, () => {
        if (--pendingWrites === 0) writesFinished?.();
      });
    };
    child.stdout?.on("data", (chunk: Buffer) => {
      output.stdout = appendOutputTail(output.stdout, chunk);
      if (!buildStdoutClosed) relay(process.stdout, chunk);
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      output.stderr = appendOutputTail(output.stderr, chunk);
      relay(process.stderr, chunk);
    });

    settleBuildStep(child, {
      waitForWrites(done) {
        if (pendingWrites === 0) done();
        else writesFinished = done;
      },
      onError: (err) => {
        const template = inferFirstPartyTemplate(process.cwd());
        const tags = {
          source: "build-step",
          buildStep: opts.label,
          ...(template ? { template } : {}),
        };
        captureCliException(err, {
          handled: false,
          tags,
          extra: { stage: "spawn" },
        });
        reportToSentryAndExit(1, err, { tags, extra: { stage: "spawn" } });
      },
      onSuccess: resolve,
      onFailure: (exitCode, signal, outputDrainTimedOut) => {
        const template = inferFirstPartyTemplate(process.cwd());
        const report = buildStepFailureReport({
          label: opts.label,
          exitCode,
          signal,
          outputDrainTimedOut,
          ...(template ? { template } : {}),
          output,
        });
        const err = report.error;
        captureCliException(err, {
          handled: false,
          tags: report.tags,
          extra: report.extra,
        });
        reportToSentryAndExit(exitCode, err, {
          fingerprint: report.fingerprint,
          tags: report.tags,
          extra: report.extra,
        });
      },
    });
  });
}

function runWorkspaceDevCommand(): void {
  let appCount = 0;
  const env = startDevReadyReport(cliTelemetry, {
    workspace: true,
    appCount: () => appCount,
  });
  import("./workspace-dev.js")
    .then((m) => m.runWorkspaceDev({ args, env }))
    .then((workspace) => {
      appCount = workspace.apps.length;
    })
    .catch((err) => {
      console.error(err?.message ?? err);
      process.exit(1);
    });
}

if (shouldTrackCliRun(command, args)) trackCli("cli.run");

switch (command) {
  case "dev": {
    if (isWorkspaceRoot()) {
      runWorkspaceDevCommand();
      break;
    }
    const devEnv = startDevReadyReport(cliTelemetry, {
      workspace: false,
      appCount: () => 1,
    });
    const vite = findViteBin();
    const { inspectFlag, rest } = extractNodeInspectFlag(args);
    if (!inspectFlag && process.platform !== "win32") {
      runDevServer(vite, rest, { env: devEnv, shell: false });
      break;
    }
    const viteJsEntry = findViteJsEntry();
    if (!viteJsEntry && process.platform === "win32") {
      throw new Error(
        "Install Vite in this project to run the development server.",
      );
    }
    if (!viteJsEntry) {
      console.warn(
        "[agent-native] Could not resolve Vite's JS entry; starting dev " +
          "server without the debugger.",
      );
      runDevServer(vite, rest, { env: devEnv });
      break;
    }
    if (!inspectFlag) {
      runDevServer(process.execPath, [viteJsEntry, ...rest], {
        env: devEnv,
        shell: false,
      });
      break;
    }
    const parsed = inspectFlag.match(/^--(inspect(?:-brk)?)(?:=(.+))?$/);
    const kind = parsed?.[1] ?? "inspect";
    const target = parsed?.[2] ?? "9229";
    const directive = `--${kind}=${target}`;
    const preload =
      "data:text/javascript," +
      encodeURIComponent(
        `process.env.NODE_OPTIONS=((process.env.NODE_OPTIONS??"")+" ${directive}").trim();`,
      );
    const env = {
      ...devEnv,
      NITRO_DEV_RUNNER: devEnv.NITRO_DEV_RUNNER ?? "node-process",
    };
    console.log(`[agent-native] API server debugger listening on ${target}`);
    runDevServer(
      process.execPath,
      ["--import", preload, viteJsEntry, ...rest],
      {
        env,
        shell: false,
      },
    );
    break;
  }

  case "workspace-dev": {
    runWorkspaceDevCommand();
    break;
  }

  case "build": {
    if (!process.env[WORKSPACE_DEPLOY_BUILD_ENV]) {
      reportAtExit(cliTelemetry, DEPLOY_FINISHED_EVENT, (exitCode) =>
        deployFinishedProperties(exitCode, {
          step: buildStep,
          preset: readPresetForReport(resolveAgentNativeNitroPreset),
        }),
      );
    }
    tolerateClosedBuildStdout();
    (async () => {
      try {
        const { runDoctorBuildHook } = await import("./doctor.js");
        const hook = await runDoctorBuildHook({
          cwd: process.cwd(),
          strict: args.includes("--strict"),
        });
        if (!hook.ok) {
          console.error(
            "\nBuild aborted by `agent-native doctor` (see findings above).",
          );
          process.exit(1);
        }
      } catch (err) {
        console.error(
          `[doctor] pre-build scan failed, so the build is blocked: ${err instanceof Error ? err.message : String(err)}`,
        );
        process.exit(1);
      }

      if (isReactRouterFramework()) {
        buildStep = "react-router-build";
        clearAgentNativeNitroPresetMarker();
        const { clearAgentNativeBuildConfigMarker } =
          await import("../vite/agent-native-config-loader.js");
        clearAgentNativeBuildConfigMarker(process.cwd());
        validateReactRouterBuildDependencies();
        const rr = findReactRouterInvocation(["build"]);
        console.log("Building (React Router framework mode)...");
        await runBuildStep(rr.command, rr.args, {
          label: "react-router-build",
          shell: rr.shell,
        });
      } else {
        buildStep = "vite-build";
        const vite = findViteBin();
        console.log("Building...");
        await runBuildStep(vite, ["build"], { label: "vite-build" });
      }

      if (isReactRouterFramework()) {
        buildStep = "deploy-build";
        const configuredNitroPreset = resolveAgentNativeNitroPreset();
        const deployEnv = configuredNitroPreset
          ? { ...process.env, NITRO_PRESET: configuredNitroPreset }
          : process.env;
        const __dirname = path.dirname(fileURLToPath(import.meta.url));
        const deployBuild = resolveDeployPostBuildInvocation({
          cliDir: __dirname,
          env: deployEnv,
          findTsxBin,
        });
        if (deployBuild) {
          await runBuildStep(deployBuild.command, deployBuild.args, {
            label: "deploy-build",
            env: deployEnv,
          });
        } else {
          console.warn(
            "[build] Deploy build script not found and no deploy preset is configured. Skipping post-build step.",
          );
        }
      }

      console.log("\nBuild complete.");
    })().catch((err) => {
      captureCliException(err, {
        handled: false,
        tags: { source: "orchestration" },
      });
      reportToSentryAndExit(1, err);
    });
    break;
  }

  case "start": {
    const serverEntry = path.resolve(".output/server/index.mjs");
    if (!fs.existsSync(serverEntry)) {
      console.error(
        'No production build found. Run "agent-native build" first.',
      );
      process.exit(1);
    }
    run(process.execPath, [serverEntry, ...args], { shell: false });
    break;
  }

  case "action": {
    const actionName = args[0];
    if (!actionName) {
      console.error(
        `Usage: agent-native action <name> ['{"arg":"value"}'] [--args]`,
      );
      process.exit(1);
    }
    const actionsRun = path.resolve("actions/run.ts");
    const scriptsRun = path.resolve("scripts/run.ts");
    const runFile = fs.existsSync(actionsRun) ? actionsRun : scriptsRun;
    runTsx([runFile, ...args]);
    break;
  }

  case "identity": {
    const [operation, ...identityArgs] = args;
    if (operation !== "rekey") {
      console.error(
        "Usage: agent-native identity rekey --from <old-email> --to <new-email> [--yes] | --resume",
      );
      process.exit(1);
    }
    const cliDir = path.dirname(fileURLToPath(import.meta.url));
    const script = path.resolve(cliDir, "../scripts/identity-rekey.js");
    // Apps declare their identity columns from the module graph of their
    // database plugin. Without it the rekey refuses every app-owned column.
    const declarations = path.resolve("server/plugins/db.ts");
    if (fs.existsSync(declarations))
      runTsx([
        script,
        "--identity-declarations",
        declarations,
        ...identityArgs,
      ]);
    else run(process.execPath, [script, ...identityArgs], { shell: false });
    break;
  }

  case "agent": {
    import("./agent.js")
      .then(async (m) => {
        const code = await m.runAgent(args);
        if (code !== 0) process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "script": {
    // @deprecated — use `agent-native action` instead
    const scriptName = args[0];
    if (!scriptName) {
      console.error("Usage: agent-native script <name> [--args]");
      process.exit(1);
    }
    const actionsRunScript = path.resolve("actions/run.ts");
    const scriptsRunScript = path.resolve("scripts/run.ts");
    const runFileScript = fs.existsSync(actionsRunScript)
      ? actionsRunScript
      : scriptsRunScript;
    runTsx([runFileScript, ...args]);
    break;
  }

  case "typecheck": {
    if (isReactRouterFramework()) {
      // Typed action hooks and the server action registry import these. The
      // Core Vite plugins write them during dev and build, but typegen below
      // runs without those plugins.
      generateActionRegistryForProject(process.cwd());
      validateReactRouterBuildDependencies();
      // Typegen resolves the Vite config only to detect the React Router RSC
      // plugin, which agent-native apps don't use. The app's own config runs
      // every Core Vite plugin and costs seconds, so typegen gets an empty one.
      // Without the explicit "." root, typegen would use that config's folder.
      // With a missing or stale dist, bin/agent-native.js runs this file from
      // src, where the stub exists only as .ts, so it takes this file's
      // extension.
      const cliFile = fileURLToPath(import.meta.url);
      const typegenViteConfig = path.join(
        path.dirname(cliFile),
        `typegen-vite-config${path.extname(cliFile)}`,
      );
      const rr = findReactRouterInvocation([
        "typegen",
        ".",
        "--config",
        typegenViteConfig,
      ]);
      try {
        if (rr.shell)
          throw new Error(
            "Could not locate the React Router typegen entry point.",
          );
        execFileSync(rr.command, rr.args, { stdio: "inherit", shell: false });
      } catch (error) {
        console.error(
          "\nreact-router typegen failed, so this app's route types are missing or stale. Fix the error above, then rerun typecheck.",
        );
        process.exit((error as { status?: number | null }).status ?? 1);
      }
    }
    runTypeScriptCompiler(["--noEmit", ...args]);
    break;
  }

  case "create": {
    if (args.includes("--help") || args.includes("-h")) {
      console.log(CREATE_HELP);
      break;
    }
    reportAtExit(cliTelemetry, CREATE_FINISHED_EVENT, createFinishedProperties);
    const parsed = parseScaffoldArgs(args);
    import("./create.js")
      .then((m) =>
        m.runCreateCommand(parsed.name, {
          template: parsed.headless ? "headless" : parsed.template,
          standalone: parsed.standalone,
        }),
      )
      .then(noteCreateReturned)
      .catch(handleScaffoldImportError);
    break;
  }

  case "invoke": {
    import("./invoke.js")
      .then(async (m) => {
        const code = await m.runInvoke(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "agents": {
    import("./agents.js")
      .then(async (m) => {
        const code = await m.runAgents(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "migrate": {
    import("./migrate.js")
      .then((m) => m.runMigrate(args))
      .catch(handleScaffoldImportError);
    break;
  }

  case "upgrade": {
    import("./upgrade.js")
      .then(async (m) => {
        const code = await m.runUpgrade(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "template": {
    import("./template-sync.js")
      .then(async (m) => {
        const code = await m.runTemplate(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "telemetry": {
    import("./telemetry-command.js")
      .then((m) => m.runTelemetryCommand(args))
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "doctor": {
    import("./doctor.js")
      .then(async (m) => {
        const code = await m.runDoctor(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "db-migrate": {
    import("./db-migrate.js")
      .then(async (m) => {
        const code = await m.runDbMigrate(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "db-move-schema": {
    import("./db-move-schema.js")
      .then(async (m) => {
        const code = await m.runDbMoveSchema(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "db": {
    if (args[0] === "move-schema") {
      import("./db-move-schema.js")
        .then(async (m) => {
          const code = await m.runDbMoveSchema(args.slice(1));
          process.exit(code);
        })
        .catch((err) => {
          console.error(err?.message ?? err);
          process.exit(1);
        });
      break;
    }
    console.error(`Unknown db subcommand: ${args[0] ?? "(none)"}`);
    console.error("Available: agent-native db move-schema");
    process.exit(1);
  }

  case "clean": {
    import("./clean.js")
      .then(async (m) => {
        const code = await m.runClean(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "code": {
    import("./code.js")
      .then((m) => m.runCode(args))
      .catch(handleScaffoldImportError);
    break;
  }

  case "mcp": {
    import("./mcp.js")
      .then((m) => m.runMcp(args))
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "connect": {
    import("./connect.js")
      .then(async (m) => {
        await m.runConnect(args);
        process.exit(process.exitCode ?? 0);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "reconnect":
  case "reauth": {
    import("./connect.js")
      .then((m) => m.runConnect(["reconnect", ...args]))
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "app-skill": {
    import("./app-skill.js")
      .then((m) => m.runAppSkill(args))
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "plugin": {
    import("./agent-plugin.js")
      .then((m) => m.runAgentPlugin(args))
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "skills": {
    import("./skills.js")
      .then((m) => m.runSkills(args))
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "content": {
    import("./content-local.js")
      .then(async (m) => {
        const code = await m.runContentLocal(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "visualize-repo": {
    import("./visualize-repo.js")
      .then(async (m) => {
        const code = await m.runVisualizeRepo(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "design": {
    import("./design-connect.js")
      .then(async (m) => {
        const code = await m.runDesign(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "recap": {
    loadOptionalPeer(
      "@agent-native/recap-cli",
      () => import("@agent-native/recap-cli"),
    )
      .then(() => import("./recap.js"))
      .then((m) => m.runRecap(args))
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "plan": {
    loadOptionalPeer(
      "@agent-native/recap-cli",
      () => import("@agent-native/recap-cli"),
    )
      .then(() => import("./plan-local.js"))
      .then((m) => m.runPlan(args))
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "create-workspace": {
    const parsed = parseScaffoldArgs(args);
    import("./create-workspace.js")
      .then((m) =>
        m.createWorkspace({ name: parsed.name, template: parsed.template }),
      )
      .catch(handleScaffoldImportError);
    break;
  }

  case "add-app": {
    const parsed = parseScaffoldArgs(args);
    import("./create.js")
      .then((m) =>
        m.addAppToWorkspace(parsed.name, { template: parsed.template }),
      )
      .catch(handleScaffoldImportError);
    break;
  }

  case "deploy": {
    const deployRun: { step: string; preset?: string } = { step: "prepare" };
    reportAtExit(cliTelemetry, DEPLOY_FINISHED_EVENT, (exitCode) =>
      deployFinishedProperties(exitCode, deployRun),
    );
    import("../deploy/workspace-deploy.js")
      .then((m) =>
        m.runWorkspaceDeploy({
          args,
          onProgress: (progress) => Object.assign(deployRun, progress),
        }),
      )
      .catch((err) => {
        console.error("Deploy failed:", err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "netlify-deploy": {
    import("./netlify-deploy.js")
      .then((m) => m.runNetlifyDeploy(args))
      .catch((err) => {
        console.error("Netlify deploy failed:", err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "builder-import": {
    import("./builder-import.js")
      .then((m) => m.runBuilderImport(args))
      .catch((err) => {
        console.error("Builder import failed:", err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "amplify-stream": {
    import("./amplify-stream.js")
      .then((m) => m.runAmplifyStream(args))
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "setup-agents": {
    import("./setup-agents.js")
      .then((m) => m.runSetupAgents())
      .catch(handleScaffoldImportError);
    break;
  }

  case "info": {
    import("./info.js")
      .then((m) => m.runInfo(args[0]))
      .catch(handleScaffoldImportError);
    break;
  }

  case "add": {
    import("./add.js")
      .then((m) => {
        const code = m.runAdd(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "package": {
    import("./package-lifecycle.js")
      .then(async (m) => {
        const code = await m.runPackageLifecycle(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "eject": {
    import("./eject.js")
      .then(async (m) => {
        const code = await m.runEject(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "audit-agent-web": {
    import("./audit-agent-web.js")
      .then((m) => m.runAuditAgentWeb(args))
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "capture-evidence": {
    import("./capture-evidence.js")
      .then((m) => m.runCaptureEvidence(args))
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "eval": {
    import("./eval.js")
      .then((m) => m.runEval(args))
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "changelog": {
    import("./changelog.js")
      .then(async (m) => {
        const code = await m.runChangelog(args);
        process.exit(code);
      })
      .catch((err) => {
        console.error(err?.message ?? err);
        process.exit(1);
      });
    break;
  }

  case "--version":
  case "-v": {
    console.log(_version);
    break;
  }

  case undefined:
    import("./code.js")
      .then((m) => m.runCode([]))
      .catch(handleScaffoldImportError);
    break;

  case "--help":
  case "-h":
    console.log(`agent-native v${_version}

Usage:
  agent-native                  Launch Agent-Native Code workspace
  agent-native "fix tests"      Start an Agent-Native Code coding session
  agent-native dev              Start development server
                                (or the workspace gateway at a workspace root)
  agent-native build            Build for production (client + server)
  agent-native start            Start production server
  agent-native action <name>    Run an action from actions/
  agent-native agent "prompt"   Run the app-agent loop once against local actions
  agent-native agents list      List connected/discoverable agents
  agent-native invoke <app> "prompt"
                                Call another agent-native app over A2A
  agent-native script <name>    Run an action (deprecated alias for 'action')
  agent-native typecheck        Run TypeScript type checking
  agent-native doctor           Scan app/workspace source for guard violations
  agent-native telemetry <cmd>  Control anonymous usage data.
                                cmds: status | enable | disable | reset
  agent-native create [name]    Set up a Chat workspace, standalone app,
                                headless app, or first-party/community template.
  agent-native code             Launch Agent-Native Code workspace. Type a task or
                                use goals like /migrate and /audit.
  agent-native code serve       Run the Agent-Native Code remote connector.
  agent-native mcp <cmd>        Connect external coding agents over MCP.
                                cmds: serve | install | uninstall | status |
                                token (--client claude-code|codex|cowork|
                                cursor|opencode|github-copilot)
  agent-native connect <url>    Authenticate your coding agent to a DEPLOYED app.
                                OAuth-capable clients (Claude Code) get a /mcp
                                authenticate prompt; Codex / Cowork use the
                                browser device-code flow. --all connects every
                                first-party app; --token is the no-browser
                                fallback. Usually run for you by 'skills add'.
  agent-native reconnect [url]  Re-authenticate an existing MCP entry without
                                reinstalling app skills/connectors.
  agent-native app-skill <cmd>  Install, launch, or package app-backed skills.
                                cmds: ensure | launch | pack
  agent-native plugin import <path> [--into <workspace>] [--yes] [--force]
                                Import standard Agent Plugin Skills and remote MCP servers.
  agent-native skills add assets|content|design-exploration|visual-edit|visual-plan|visual-recap|context-xray
                                Install the skill instructions, register the MCP
                                connector, AND authenticate it in one step.
                                --no-connect skips auth (run 'connect' later);
                                non-interactive shells print the connect command.
                                --with-github-action also writes the PR Visual
                                Recap workflow into .github/workflows/.
  agent-native content local-files <file-or-folder>
                                Connect a local docs/content folder to normal
                                database-backed Content. Use --no-open, --port N,
                                or --profile docs/no-bookkeeping as needed.
  agent-native design connect  Start a localhost Design bridge for a running
                                dev server. Use --url, --port, --root, or
                                --json to print the route/source manifest.
  agent-native recap <cmd>      PR visual recap setup and GitHub Action helpers.
                                Run 'agent-native recap help' for subcommands.
  agent-native plan <cmd>       Plan helpers for block catalogs and local files.
                                cmds: blocks | local init | local check |
                                local serve | local verify | local preview
  agent-native migrate <source> Create an Agent-Native Code /migrate session, or use
                                --emit for a portable own-agent dossier.
  agent-native upgrade          Bring an existing app/workspace to current
                                @agent-native/* packages, refresh scaffold
                                skills, and typecheck. Prefer this over
                                patching core/dispatch. 'upgrade check' is
                                doctor-only.
  agent-native template <cmd>   Pull later upstream template changes into an
                                app generated from a first-party template, via
                                a 3-way merge against the tree it was
                                scaffolded from. cmds: status | diff | sync |
                                baseline | accept. Run after 'upgrade'.
  agent-native add-app [name]   Add one or more apps to the current workspace
  agent-native workspace-dev    Start the multi-app workspace gateway
  agent-native deploy           Build & deploy every app in the workspace to
                                a single origin (your-agents.com/<app>/*)
  agent-native netlify-deploy   Zip workspace functions deterministically and
                                run 'netlify deploy', so unchanged functions
                                are not re-uploaded
  agent-native builder-import [dir]
                                ZIP an app (git-ignored files and .env left
                                out) and create a Builder project from it.
                                Signs in to Builder in the browser, or uses
                                BUILDER_PERSONAL_ACCESS_TOKEN with --space
                                <id>. --as-is skips the port to the
                                agent-native starter (no Publish); --dry-run
                                lists what would be sent.
  agent-native amplify-stream   Build a Nitro streaming Lambda and connect it
                                to an AWS Amplify branch
  agent-native setup-agents     Create symlinks for all agent tools
  agent-native info <pkg>       Print info about an installed package:
                                exports, source paths, and docs links.
  agent-native add <kind> <name|url>
                                Emit an integration blueprint to stdout for your
                                coding agent to apply. Pipe it in:
                                'agent-native add provider stripe | claude'.
                                kinds: provider | channel | sandbox | action.
                                Pass a URL instead of a name for a generic
                                research-and-integrate blueprint. --list to
                                browse available blueprints.
  agent-native package <cmd> <package>
                                Manifest package lifecycle: inspect | add | eject.
                                add/eject are dry-run unless --apply; --json emits
                                a machine-readable compatibility/change report.
  agent-native eject <unit>    Copy a supported feature into app-owned source.
                                --list discovers units; inspect/diff are read-only;
                                eject/restore are dry-run unless --apply.
  agent-native changelog <cmd>  Author the app's user-facing changelog.
                                cmds: add "<summary>" [--type added|fixed|...] |
                                release | list. Pending entries live in
                                changelog/; 'release' rolls them into CHANGELOG.md.
  agent-native db-migrate       Apply drizzle migrations. With PGlite and a running
                                dev server, applies them through that server
                                (reads drizzle.config.ts, or --config <path>);
                                otherwise runs drizzle-kit migrate.
  agent-native db-move-schema   Print (or --apply) a 3-deploy search_path bridge
                                plan to move app tables into a dedicated schema.
  agent-native clean            Reclaim disk by deleting regenerable build
                                caches (node_modules/.vite, .nitro). Dry-run
                                unless --apply; --builds also selects build/,
                                dist/, .output/ and .netlify bundles.
  agent-native audit-agent-web  Audit a public URL for agent-readable surfaces
  agent-native capture-evidence Capture bounded evidence of a page effect in one
                                browser session (viewports, geometry, motion,
                                GPU facts, source slices) into a manifest.
                                Run with --help for options.
  agent-native eval [pattern]   Run the app's evals (**/*.eval.ts, evals/*.ts)
                                and exit non-zero if any scores below its
                                threshold. A CI deploy gate. --json for CI,
                                --threshold N to override all thresholds.
                                eval promote <runId> [--write path] [--json]
                                turns a completed production trace into a
                                defineEval case (SQL dataset; --write emits
                                the *.eval.ts CI already discovers).

Options:
  -h, --help                    Show this help message
  -v, --version                 Show version number
  --template <names>            Comma-separated templates to pre-select
                                (mail,calendar,analytics,...), or install a
                                community repo from a plain GitHub URL or
                                community:owner/repo[?app=id][#ref]
  --headless                    Create the primitive-first action-only scaffold
  --standalone                  Scaffold a single standalone app (no workspace)
  --emit [dir]                  With migrate, emit an own-agent dossier
  --describe <text>             With migrate, describe URL/prose-only sources
  --preset <name>               Workspace deploy preset: netlify (default) or vercel
  --build-only                  Build workspace deploy artifacts without publishing
  --eager                       With workspace dev, start every app immediately
  --prewarm                     With workspace dev, warm non-default apps in the background
  --no-prewarm                  With workspace dev, keep non-default apps lazy
  --no-open                     With dev or workspace dev, do not open a browser
  --url <url>                   URL to audit with audit-agent-web

Feedback:  ${FEEDBACK_URL}
Bugs:      ${BUGS_URL}`);
    break;

  default:
    if (command && !command.startsWith("-")) {
      const looksLikeMistypedSubcommand =
        args.length === 0 && /^[a-z][a-z0-9-]*$/i.test(command);
      if (!looksLikeMistypedSubcommand) {
        import("./code.js")
          .then((m) => m.runCode([command, ...args]))
          .catch(handleScaffoldImportError);
        break;
      }
      console.error(`Unknown command: ${command}`);
      console.error(
        `If you meant to start a coding session with this as the task, run:\n` +
          `  agent-native code ${JSON.stringify(command)}\n` +
          `or quote a natural-language task:\n` +
          `  agent-native "fix the failing tests"`,
      );
      console.error('Run "agent-native --help" for usage.');
      console.error(`Bugs: ${BUGS_URL}`);
      process.exit(1);
    }
    console.error(`Unknown command: ${command}`);
    console.error('Run "agent-native --help" for usage.');
    console.error(`Bugs: ${BUGS_URL}`);
    process.exit(1);
}
