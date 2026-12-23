import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import {
  closeSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  realpathSync,
  rmSync,
  statfsSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import { sandboxed, trustOnly } from "../tmp-chat-standin/trust.ts";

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
    productIdentity: {
      nameShort: string;
      nameLong: string;
      applicationName: string;
      dataFolderName: string;
      sharedDataFolderName: string;
      darwinBundleIdentifier: string;
      urlProtocol: string;
    };
  };
  ollama: {
    version: string;
    minSupportedVersion: string;
    license: string;
    assetName: string;
    url: string;
    sha256: string;
    sizeBytes: number;
    expectedAuthority: string;
    expectedTeamId: string;
    expectedIdentifier: string;
    host: string;
    port: number;
    contextLength: number;
    keepAlive: string;
  };
  model: {
    name: string;
    registry: string;
    license: string;
    licenseBlobDigest: string;
    manifestSha256: string;
    weightsBlobSha256: string;
    sizeBytes: number;
    quantization: string;
    toolSupport: boolean;
  };
  test: {
    warmupPrompt: string;
    chatPrompt: string;
    chatTimeoutMs: number;
  };
}

class CheckError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

interface Diagnostics {
  passed: boolean;
  cleanupVerified: boolean;
  stepReached: string;
  errorCode: string;
  ollamaCodesign: {
    verifyOk: boolean;
    authorityMatched: boolean;
    teamIdMatched: boolean;
    identifierMatched: boolean;
  };
  http: {
    directWarmupStatus: number | null;
    postSendChatRequestCount: number;
    postSendChatHttp200Count: number;
    postSendChatNon200Statuses: number[];
  };
  tokens: {
    directWarmupPromptEvalCount: number | null;
    directWarmupEvalCount: number | null;
    ollamaLogTokenLineCount: number;
    ollamaLargestTokenCount: number;
    statusBarInTokens: number | null;
    statusBarOutTokens: number | null;
  };
  ui: {
    windowCount: number | null;
    workbenchFound: boolean | null;
    skinActiveBefore: boolean | null;
    skinActiveAfter: boolean | null;
    dialogDetected: boolean;
    dialogCount: number;
    manageModelsCommandFound: boolean;
    modelsPageOpened: boolean;
    modelsPageListsLocalModel: boolean;
    modelsPageModelCount: number | null;
    modelsPageProviderCount: number | null;
    chatPanelVisible: boolean;
    moreButtonFound: boolean;
    menuVisible: boolean;
    menuEntryCount: number;
    expectedToggleSessionControlsFound: boolean;
    sessionTargetPickerFound: boolean;
    sessionTargetInitialMatchedLocal: boolean | null;
    sessionTargetOptionCount: number;
    expectedLocalOptionFound: boolean;
    sessionTargetMatchedLocal: boolean;
    modelPickerButtonFound: boolean;
    modelPickerPopupOpened: boolean;
    modelListCount: number;
    expectedLocalModelFound: boolean;
    chosenModelMatchedBeforeSend: boolean;
    chosenModelMatchedAfterSend: boolean | null;
    inputEditorFound: boolean;
    chatMessageSent: boolean;
    askModeShown: boolean | null;
    pendingConfirmationCount: number;
    responseRowVisible: boolean;
    responseFinished: boolean;
    responseErrorWidgetFound: boolean;
    responseCharCount: number;
    responseRejectedPatternHit: boolean;
  };
  timingsMs: {
    total: number;
    ollamaSetup: number | null;
    modelPullAndVerify: number | null;
    directWarmup: number | null;
    appLaunch: number | null;
    uiSetup: number | null;
    chatResponse: number | null;
  };
  diskFreeGiB: {
    start: number | null;
    afterModelPull: number | null;
    end: number | null;
  };
}

function loadConfig(): Config {
  return JSON.parse(
    readFileSync(join(import.meta.dirname, "config.json"), "utf8"),
  ) as Config;
}

const ALLOWED_FLAGS = new Set(["--variant", "--vscode-dir", "--evidence-dir"]);

const REJECTED_RESPONSE_PATTERNS = [
  /failed to get a response/i,
  /sign in to (use )?github copilot/i,
  /no models available/i,
  /rate limit/i,
  /sorry, no response was returned/i,
  /unable to (verify|connect|reach|fetch)/i,
  /please ensure ollama is running/i,
  /authentication failed/i,
];

function parseStrictArgs(argv: string[]): {
  variant: "stock" | "patched";
  vscodeDir: string;
  evidenceDir: string;
} {
  const parsed = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (!ALLOWED_FLAGS.has(flag)) {
      throw new CheckError("E_ARGS_INVALID");
    }
    if (parsed.has(flag)) {
      throw new CheckError("E_ARGS_INVALID");
    }
    const next = argv[i + 1];
    if (next === undefined || next.trim() === "" || next.startsWith("--")) {
      throw new CheckError("E_ARGS_INVALID");
    }
    parsed.set(flag, next);
    i++;
  }
  const variant = parsed.get("--variant");
  if (variant !== "stock" && variant !== "patched") {
    throw new CheckError("E_ARGS_INVALID");
  }
  const vscodeRaw = parsed.get("--vscode-dir");
  const evidenceRaw = parsed.get("--evidence-dir");
  if (!vscodeRaw || !evidenceRaw) {
    throw new CheckError("E_ARGS_INVALID");
  }
  const vscodeDir = resolve(vscodeRaw);
  const evidenceDir = resolve(evidenceRaw);
  if (vscodeDir === "/" || evidenceDir === "/" || vscodeDir === evidenceDir) {
    throw new CheckError("E_ARGS_INVALID");
  }
  return { variant, vscodeDir, evidenceDir };
}

function sha256File(filePath: string): string {
  return createHash("sha256").update(readFileSync(filePath)).digest("hex");
}

function freeGiB(targetDir: string): number {
  const stats = statfsSync(targetDir);
  return Number(((stats.bavail * stats.bsize) / 1024 ** 3).toFixed(2));
}

function buildCleanBaseEnv(privateHome: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH ?? "/usr/bin:/bin:/usr/sbin:/sbin",
    LANG: "en_US.UTF-8",
    LC_ALL: "en_US.UTF-8",
    TMPDIR: join(privateHome, "tmp"),
    HOME: privateHome,
    CFFIXED_USER_HOME: privateHome,
    XDG_CONFIG_HOME: join(privateHome, ".config"),
    XDG_DATA_HOME: join(privateHome, ".local", "share"),
    XDG_CACHE_HOME: join(privateHome, ".cache"),
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_CONFIG_NOSYSTEM: "1",
  };
  mkdirSync(env.TMPDIR!, { recursive: true });
  return env;
}

function verifyMyCodeProduct(
  config: Config,
  vscodeDir: string,
): {
  executable: string;
  bundleId: string;
  bundleName: string;
} {
  if (!existsSync(vscodeDir)) {
    throw new CheckError("E_VSCODE_DIR_MISSING");
  }
  const productPath = join(vscodeDir, "product.json");
  if (!existsSync(productPath)) {
    throw new CheckError("E_NOT_MY_CODE_PRODUCT");
  }
  if (existsSync(join(vscodeDir, "product.overrides.json"))) {
    throw new CheckError("E_NOT_MY_CODE_PRODUCT");
  }
  let product: Record<string, unknown>;
  try {
    product = JSON.parse(readFileSync(productPath, "utf8")) as Record<
      string,
      unknown
    >;
  } catch {
    throw new CheckError("E_NOT_MY_CODE_PRODUCT");
  }
  const id = config.vscode.productIdentity;
  for (const [key, value] of Object.entries(id)) {
    if (key === "urlProtocol") continue;
    if (product[key] !== value) {
      throw new CheckError("E_NOT_MY_CODE_PRODUCT");
    }
  }

  const bundleContents = join(
    vscodeDir,
    ".build",
    "electron",
    `${id.nameLong}.app`,
    "Contents",
  );
  const executable = join(bundleContents, "MacOS", id.nameShort);
  const plistPath = join(bundleContents, "Info.plist");
  if (!existsSync(executable) || !existsSync(plistPath)) {
    throw new CheckError("E_NOT_MY_CODE_BUNDLE");
  }
  if (realpathSync(executable) !== executable) {
    throw new CheckError("E_NOT_MY_CODE_BUNDLE");
  }

  const plistRes = spawnSync(
    "/usr/bin/plutil",
    ["-convert", "json", "-o", "-", plistPath],
    {
      encoding: "utf8",
    },
  );
  if (plistRes.status !== 0) {
    throw new CheckError("E_NOT_MY_CODE_BUNDLE");
  }
  const plist = JSON.parse(plistRes.stdout) as Record<string, string>;
  if (
    plist.CFBundleName !== id.nameLong ||
    plist.CFBundleIdentifier !== id.darwinBundleIdentifier
  ) {
    throw new CheckError("E_NOT_MY_CODE_BUNDLE");
  }
  if (
    !existsSync(
      join(vscodeDir, "extensions", "copilot", "dist", "extension.js"),
    )
  ) {
    throw new CheckError("E_MISSING_COPILOT_DIST");
  }
  return {
    executable,
    bundleId: id.darwinBundleIdentifier,
    bundleName: id.nameLong,
  };
}

async function downloadAndVerifyOllama(
  config: Config,
  scratchDir: string,
  cleanEnv: NodeJS.ProcessEnv,
  diag: Diagnostics,
): Promise<{
  binaryPath: string;
  tarballSha256: string;
  codesignAuthorityMatched: boolean;
  codesignTeamId: string;
}> {
  const downloadDir = join(scratchDir, "ollama-dist");
  const extractDir = join(scratchDir, "ollama-bin");
  mkdirSync(downloadDir, { recursive: true });
  mkdirSync(extractDir, { recursive: true });

  const tgzPath = join(downloadDir, config.ollama.assetName);
  let bytes: Buffer | undefined;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const resp = await fetch(config.ollama.url);
      if (!resp.ok) {
        if (attempt < 4 && resp.status >= 500) {
          await delay(attempt * 2_000);
          continue;
        }
        throw new CheckError("E_OLLAMA_DOWNLOAD_HTTP");
      }
      bytes = Buffer.from(await resp.arrayBuffer());
      break;
    } catch (err) {
      if (err instanceof CheckError) throw err;
      if (attempt < 4) {
        await delay(attempt * 2_000);
        continue;
      }
      throw new CheckError("E_OLLAMA_DOWNLOAD_HTTP");
    }
  }
  if (!bytes) {
    throw new CheckError("E_OLLAMA_DOWNLOAD_HTTP");
  }
  writeFileSync(tgzPath, bytes);
  if (bytes.byteLength !== config.ollama.sizeBytes) {
    throw new CheckError("E_OLLAMA_SIZE_MISMATCH");
  }
  const actualSha = sha256File(tgzPath);
  if (actualSha !== config.ollama.sha256) {
    throw new CheckError("E_OLLAMA_SHA256_MISMATCH");
  }

  const tarRes = spawnSync(
    "/usr/bin/tar",
    ["-xzf", tgzPath, "-C", extractDir],
    {
      env: cleanEnv,
      encoding: "utf8",
    },
  );
  rmSync(tgzPath, { force: true });
  if (tarRes.status !== 0) {
    throw new CheckError("E_OLLAMA_BINARY_MISSING");
  }

  const binaryPath = join(extractDir, "ollama");
  if (!existsSync(binaryPath)) {
    throw new CheckError("E_OLLAMA_BINARY_MISSING");
  }

  const verifyRes = spawnSync(
    "/usr/bin/codesign",
    ["--verify", "--strict", "--verbose=2", binaryPath],
    { env: cleanEnv, encoding: "utf8" },
  );
  if (verifyRes.status !== 0) {
    throw new CheckError("E_OLLAMA_CODESIGN_INVALID");
  }
  diag.ollamaCodesign.verifyOk = true;

  const inspect = spawnSync(
    "/usr/bin/codesign",
    ["-dv", "--verbose=4", binaryPath],
    {
      env: cleanEnv,
      encoding: "utf8",
    },
  );
  if (inspect.status !== 0) {
    throw new CheckError("E_OLLAMA_CODESIGN_INVALID");
  }
  const details = `${inspect.stdout ?? ""}\n${inspect.stderr ?? ""}`;
  const detailLines = details.split(/\r?\n/);
  const authorityLine = detailLines.find((line) =>
    line.startsWith("Authority="),
  );
  const teamLine = detailLines.find((line) =>
    line.startsWith("TeamIdentifier="),
  );
  const identifierLine = detailLines.find((line) =>
    line.startsWith("Identifier="),
  );
  const codesignAuthority =
    authorityLine?.slice("Authority=".length).trim() ?? "";
  const codesignTeamId = teamLine?.slice("TeamIdentifier=".length).trim() ?? "";
  const codesignIdentifier =
    identifierLine?.slice("Identifier=".length).trim() ?? "";

  diag.ollamaCodesign.authorityMatched =
    codesignAuthority === config.ollama.expectedAuthority;
  diag.ollamaCodesign.teamIdMatched =
    codesignTeamId === config.ollama.expectedTeamId;
  diag.ollamaCodesign.identifierMatched =
    codesignIdentifier === config.ollama.expectedIdentifier;

  if (!diag.ollamaCodesign.authorityMatched) {
    throw new CheckError("E_OLLAMA_AUTHORITY_MISMATCH");
  }
  if (!diag.ollamaCodesign.teamIdMatched) {
    throw new CheckError("E_OLLAMA_TEAM_ID_MISMATCH");
  }
  if (!diag.ollamaCodesign.identifierMatched) {
    throw new CheckError("E_OLLAMA_IDENTIFIER_MISMATCH");
  }
  return {
    binaryPath,
    tarballSha256: actualSha,
    codesignAuthorityMatched: true,
    codesignTeamId,
  };
}

function verifyLoopbackOnly(port: number, cleanEnv: NodeJS.ProcessEnv): number {
  const res = spawnSync(
    "/usr/sbin/lsof",
    ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN"],
    {
      env: cleanEnv,
      encoding: "utf8",
    },
  );
  if (res.status !== 0) {
    throw new CheckError("E_OLLAMA_NOT_LOOPBACK_ONLY");
  }
  const lines = (res.stdout ?? "")
    .split(/\r?\n/)
    .slice(1)
    .filter((line) => line.trim().length > 0);
  if (lines.length === 0) {
    throw new CheckError("E_OLLAMA_NOT_LOOPBACK_ONLY");
  }
  for (const line of lines) {
    if (
      !line.includes(`127.0.0.1:${port} (LISTEN)`) ||
      line.includes(`*:${port}`) ||
      line.includes(`0.0.0.0:${port}`) ||
      line.includes(`[::]:${port}`)
    ) {
      throw new CheckError("E_OLLAMA_NOT_LOOPBACK_ONLY");
    }
  }
  return lines.length;
}

async function waitForOllamaReady(baseUrl: string): Promise<string> {
  for (let i = 0; i < 60; i++) {
    try {
      const resp = await fetch(`${baseUrl}/api/version`);
      if (resp.ok) {
        const body = (await resp.json()) as { version?: unknown };
        const rawVer =
          typeof body.version === "string" ? body.version.trim() : "";
        if (/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.]+)?$/.test(rawVer)) {
          return rawVer;
        }
        return "unparsed";
      }
    } catch {
      // retry
    }
    await delay(500);
  }
  throw new CheckError("E_OLLAMA_START_TIMEOUT");
}

async function waitForWindowWithSelector(
  app: { windows: () => any[]; process: () => ChildProcess },
  selector: string,
  seen: (windowCount: number, workbenchFound: boolean) => void,
  timeoutMs = 90_000,
) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const appProcess = app.process();
    if (appProcess.exitCode !== null || appProcess.signalCode !== null) {
      throw new CheckError("E_APP_EXITED_BEFORE_WINDOW");
    }
    const pages = app.windows();
    if (pages.length === 0) seen(0, false);
    for (const page of pages) {
      const workbenchFound = await page
        .evaluate(() => Boolean(document.querySelector(".monaco-workbench")))
        .catch(() => false);
      seen(pages.length, workbenchFound);
      const matched = await page
        .evaluate(
          (sel: string) => Boolean(document.querySelector(sel)),
          selector,
        )
        .catch(() => false);
      if (matched) return page;
    }
    await delay(300);
  }
  throw new CheckError("E_EDITOR_WINDOW_SKIN_TIMEOUT");
}

async function checkForBlockingDialog(
  page: any,
  diag: Diagnostics,
): Promise<void> {
  const count = await page
    .locator(".monaco-dialog-box:visible")
    .count()
    .catch(() => 0);
  if (count > 0) {
    diag.ui.dialogDetected = true;
    diag.ui.dialogCount = count;
    throw new CheckError("E_BLOCKING_DIALOG_APPEARED");
  }
}

async function checkForRestrictedMode(page: any): Promise<void> {
  const count = await page
    .locator('[id="status.workspaceTrust"]:visible')
    .count()
    .catch(() => 1);
  if (count > 0) {
    throw new CheckError("E_WORKSPACE_RESTRICTED");
  }
}

function parseStatusBarTokens(raw: string): {
  inTokens: number | null;
  outTokens: number | null;
} {
  const m = raw.match(/([\d,]+)\s+in,\s+([\d,]+)\s+out\s+tokens/i);
  if (!m) return { inTokens: null, outTokens: null };
  return {
    inTokens: Number.parseInt(m[1].replace(/,/g, ""), 10),
    outTokens: Number.parseInt(m[2].replace(/,/g, ""), 10),
  };
}

async function main(): Promise<void> {
  // Always strip auth tokens from process environment.
  delete process.env.GITHUB_TOKEN;
  delete process.env.GH_TOKEN;

  const totalStarted = Date.now();
  const diag: Diagnostics = {
    passed: false,
    cleanupVerified: false,
    stepReached: "parse_args",
    errorCode: "NONE",
    ollamaCodesign: {
      verifyOk: false,
      authorityMatched: false,
      teamIdMatched: false,
      identifierMatched: false,
    },
    http: {
      directWarmupStatus: null,
      postSendChatRequestCount: 0,
      postSendChatHttp200Count: 0,
      postSendChatNon200Statuses: [],
    },
    tokens: {
      directWarmupPromptEvalCount: null,
      directWarmupEvalCount: null,
      ollamaLogTokenLineCount: 0,
      ollamaLargestTokenCount: 0,
      statusBarInTokens: null,
      statusBarOutTokens: null,
    },
    ui: {
      windowCount: null,
      workbenchFound: null,
      skinActiveBefore: null,
      skinActiveAfter: null,
      dialogDetected: false,
      dialogCount: 0,
      manageModelsCommandFound: false,
      modelsPageOpened: false,
      modelsPageListsLocalModel: false,
      modelsPageModelCount: null,
      modelsPageProviderCount: null,
      chatPanelVisible: false,
      moreButtonFound: false,
      menuVisible: false,
      menuEntryCount: 0,
      expectedToggleSessionControlsFound: false,
      sessionTargetPickerFound: false,
      sessionTargetInitialMatchedLocal: null,
      sessionTargetOptionCount: 0,
      expectedLocalOptionFound: false,
      sessionTargetMatchedLocal: false,
      modelPickerButtonFound: false,
      modelPickerPopupOpened: false,
      modelListCount: 0,
      expectedLocalModelFound: false,
      chosenModelMatchedBeforeSend: false,
      chosenModelMatchedAfterSend: null,
      inputEditorFound: false,
      chatMessageSent: false,
      askModeShown: null,
      pendingConfirmationCount: 0,
      responseRowVisible: false,
      responseFinished: false,
      responseErrorWidgetFound: false,
      responseCharCount: 0,
      responseRejectedPatternHit: false,
    },
    timingsMs: {
      total: 0,
      ollamaSetup: null,
      modelPullAndVerify: null,
      directWarmup: null,
      appLaunch: null,
      uiSetup: null,
      chatResponse: null,
    },
    diskFreeGiB: {
      start: null,
      afterModelPull: null,
      end: null,
    },
  };

  let evidenceDir: string | undefined;
  let scratchDir: string | undefined;
  // macOS rejects socket paths over 103 bytes. VS Code puts one in the profile folder, so keep this short.
  const scratchPrefix = "/private/tmp/mc-";
  let ollamaProc: ChildProcess | undefined;
  let ollamaLogFd: number | undefined;
  let electronApp: any;
  let countChatRequests: (() => void) | undefined;

  try {
    // 1. Validate CLI arguments BEFORE creating any directories or reading anything.
    const parsedArgs = parseStrictArgs(process.argv.slice(2));
    const vscodeDir = parsedArgs.vscodeDir;
    evidenceDir = parsedArgs.evidenceDir;
    // The look is on by default in the patched build, and plain VS Code has none.
    const expectSkin = parsedArgs.variant === "patched";
    const config = loadConfig();

    if (process.platform !== "darwin") {
      throw new CheckError("E_PLATFORM_UNSUPPORTED");
    }

    // 2. Verify My Code build BEFORE creating scratch folder.
    diag.stepReached = "verify_my_code";
    const myCode = verifyMyCodeProduct(config, vscodeDir);
    console.log(
      `[test] step=verify_my_code status=ok bundle_id=${myCode.bundleId}`,
    );

    mkdirSync(evidenceDir, { recursive: true });
    diag.diskFreeGiB.start = freeGiB(evidenceDir);

    // 3. Create our own scratch folder via mkdtempSync (the ONLY folder we ever delete).
    scratchDir = realpathSync(mkdtempSync(scratchPrefix));
    const privateHome = join(scratchDir, "home");
    const profileDir = join(scratchDir, "profile");
    if (Buffer.byteLength(join(profileDir, "data", "1.00-main.sock")) > 100) {
      throw new CheckError("E_SOCKET_PATH_TOO_LONG");
    }
    const ollamaModelsDir = join(scratchDir, "ollama-models");
    const sampleWorkspace = join(scratchDir, "orchard-workspace");
    const ollamaLogPath = join(scratchDir, "ollama.log");

    for (const dir of [
      privateHome,
      join(profileDir, "data", "User"),
      join(profileDir, "extensions"),
      join(profileDir, "shared"),
      ollamaModelsDir,
      sampleWorkspace,
    ]) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(
      join(sampleWorkspace, "harvest.ts"),
      'export const harvest = ["plum", "pear", "peach"];\n',
    );
    const cleanEnv = buildCleanBaseEnv(privateHome);

    // 4. Download, verify, and start Ollama bound to 127.0.0.1 only.
    diag.stepReached = "ollama_setup";
    const ollamaStarted = Date.now();
    const ollamaInfo = await downloadAndVerifyOllama(
      config,
      scratchDir,
      cleanEnv,
      diag,
    );

    const baseUrl = `http://${config.ollama.host}:${config.ollama.port}`;
    const ollamaEnv: NodeJS.ProcessEnv = {
      ...cleanEnv,
      OLLAMA_HOST: `${config.ollama.host}:${config.ollama.port}`,
      OLLAMA_MODELS: ollamaModelsDir,
      OLLAMA_CONTEXT_LENGTH: String(config.ollama.contextLength),
      OLLAMA_KEEP_ALIVE: config.ollama.keepAlive,
      OLLAMA_DEBUG: "1",
      OLLAMA_NOPRUNE: "1",
    };
    ollamaLogFd = openSync(ollamaLogPath, "a", 0o600);
    ollamaProc = spawn(ollamaInfo.binaryPath, ["serve"], {
      env: ollamaEnv,
      stdio: ["ignore", ollamaLogFd, ollamaLogFd],
    });

    const reportedOllamaVersion = await waitForOllamaReady(baseUrl);
    const loopbackListeners = verifyLoopbackOnly(config.ollama.port, cleanEnv);
    diag.timingsMs.ollamaSetup = Date.now() - ollamaStarted;
    console.log(
      `[test] step=ollama_setup status=ok version=${reportedOllamaVersion} listeners=${loopbackListeners} duration_ms=${diag.timingsMs.ollamaSetup}`,
    );

    // 5. Pull model and verify published manifest + weights blob + tools capability.
    diag.stepReached = "model_pull_and_verify";
    const pullStarted = Date.now();
    const pullRes = spawnSync(
      ollamaInfo.binaryPath,
      ["pull", config.model.name],
      {
        env: ollamaEnv,
        encoding: "utf8",
        maxBuffer: 16 * 1024 * 1024,
      },
    );
    if (pullRes.status !== 0) {
      throw new CheckError("E_MODEL_PULL_FAILED");
    }

    const tagsResp = await fetch(`${baseUrl}/api/tags`);
    if (!tagsResp.ok) {
      throw new CheckError("E_MODEL_MISSING_IN_TAGS");
    }
    const tagsData = (await tagsResp.json()) as {
      models: Array<{
        name: string;
        model: string;
        digest: string;
        size: number;
      }>;
    };
    const tagEntry = tagsData.models.find(
      (m) => m.name === config.model.name || m.model === config.model.name,
    );
    if (!tagEntry) {
      throw new CheckError("E_MODEL_MISSING_IN_TAGS");
    }
    if (tagEntry.digest !== config.model.manifestSha256) {
      throw new CheckError("E_MODEL_MANIFEST_DIGEST_MISMATCH");
    }

    const weightsBlobPath = join(
      ollamaModelsDir,
      "blobs",
      `sha256-${config.model.weightsBlobSha256}`,
    );
    if (!existsSync(weightsBlobPath)) {
      throw new CheckError("E_MODEL_WEIGHTS_BLOB_MISSING");
    }
    const weightsSha = sha256File(weightsBlobPath);
    if (weightsSha !== config.model.weightsBlobSha256) {
      throw new CheckError("E_MODEL_WEIGHTS_SHA256_MISMATCH");
    }

    const showResp = await fetch(`${baseUrl}/api/show`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: config.model.name }),
    });
    if (!showResp.ok) {
      throw new CheckError("E_MODEL_NO_TOOLS_CAPABILITY");
    }
    const showData = (await showResp.json()) as {
      capabilities?: string[];
      remote_model?: string;
      model_info?: Record<string, unknown>;
    };
    const capabilities = showData.capabilities ?? [];
    if (!capabilities.includes("tools")) {
      throw new CheckError("E_MODEL_NO_TOOLS_CAPABILITY");
    }
    const expectedDisplayName = String(
      showData.model_info?.["general.basename"] ??
        showData.remote_model ??
        config.model.name,
    );
    diag.timingsMs.modelPullAndVerify = Date.now() - pullStarted;
    diag.diskFreeGiB.afterModelPull = freeGiB(evidenceDir);
    console.log(
      `[test] step=model_pull_and_verify status=ok duration_ms=${diag.timingsMs.modelPullAndVerify} free_gib=${diag.diskFreeGiB.afterModelPull}`,
    );

    // 6. Direct warmup prompt (verifies model answers and keeps it warm).
    diag.stepReached = "direct_warmup";
    const warmupStarted = Date.now();
    const warmupResp = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.model.name,
        stream: false,
        keep_alive: config.ollama.keepAlive,
        options: { num_ctx: config.ollama.contextLength },
        messages: [{ role: "user", content: config.test.warmupPrompt }],
      }),
    });
    diag.http.directWarmupStatus = warmupResp.status;
    if (!warmupResp.ok) {
      throw new CheckError("E_WARMUP_HTTP_FAILED");
    }
    const warmupData = (await warmupResp.json()) as {
      message?: { content?: string };
      eval_count?: number;
      prompt_eval_count?: number;
    };
    const warmupText = (warmupData.message?.content ?? "").trim();
    diag.tokens.directWarmupPromptEvalCount =
      warmupData.prompt_eval_count ?? null;
    diag.tokens.directWarmupEvalCount = warmupData.eval_count ?? null;
    if (warmupText.length === 0 || (warmupData.eval_count ?? 0) <= 0) {
      throw new CheckError("E_WARMUP_EMPTY_OR_ZERO_TOKENS");
    }
    diag.timingsMs.directWarmup = Date.now() - warmupStarted;
    console.log(
      `[test] step=direct_warmup status=ok eval_count=${warmupData.eval_count} duration_ms=${diag.timingsMs.directWarmup}`,
    );

    // 7. Write isolated My Code profile settings and Ollama provider entry.
    const userDir = join(profileDir, "data", "User");
    writeFileSync(
      join(userDir, "settings.json"),
      JSON.stringify(
        {
          "telemetry.telemetryLevel": "off",
          "update.mode": "none",
          "extensions.autoCheckUpdates": false,
          "extensions.autoUpdate": false,
          "workbench.startupEditor": "none",
          "workbench.tips.enabled": false,
          "window.restoreWindows": "none",
          "window.title": "Orchard",
          "window.menuStyle": "custom",
          // Ask sends far fewer tools than Agent, which this small model can answer without a graphics chip.
          "chat.newSession.defaultMode": "ask",
          "chat.notifyWindowOnConfirmation": "off",
          "chat.notifyWindowOnResponseReceived": "off",
        },
        null,
        2,
      ) + "\n",
    );
    writeFileSync(
      join(userDir, "chatLanguageModels.json"),
      JSON.stringify(
        [
          {
            vendor: "ollama",
            name: "Ollama",
            url: baseUrl,
          },
        ],
        null,
        2,
      ) + "\n",
    );

    // Trust only the made-up workspace. Workspace Trust stays on.
    trustOnly(join(profileDir, "shared"), sampleWorkspace);

    // 8. Launch My Code with Playwright in isolated profile.
    diag.stepReached = "app_launch";
    const launchStarted = Date.now();
    const requireFromVscode = createRequire(join(vscodeDir, "package.json"));
    const { _electron } = requireFromVscode("playwright");

    const launchEnv: NodeJS.ProcessEnv = {
      ...cleanEnv,
      VSCODE_DEV: "1",
      NODE_ENV: "development",
      VSCODE_CLI: "1",
      VSCODE_SKIP_PRELAUNCH: "1",
    };
    const launchArgs = [
      vscodeDir,
      "--user-data-dir",
      join(profileDir, "data"),
      "--extensions-dir",
      join(profileDir, "extensions"),
      "--shared-data-dir",
      join(profileDir, "shared"),
      "--use-mock-keychain",
      "--password-store=basic",
      "--disable-updates",
      "--skip-welcome",
      "--skip-release-notes",
      "--disable-extension=vscode.vscode-api-tests",
      sampleWorkspace,
    ];

    try {
      electronApp = await _electron.launch({
        executablePath: myCode.executable,
        args: launchArgs,
        cwd: vscodeDir,
        env: launchEnv,
        timeout: 90_000,
      });
    } catch {
      throw new CheckError("E_ELECTRON_LAUNCH_FAILED");
    }

    const page = await waitForWindowWithSelector(
      electronApp,
      `.monaco-workbench:not(.agent-sessions-workbench)${expectSkin ? ".skin" : ":not(.skin)"}`,
      (windowCount, workbenchFound) => {
        diag.ui.windowCount = windowCount;
        diag.ui.workbenchFound = workbenchFound;
      },
      90_000,
    );
    await page.setViewportSize({ width: 1280, height: 800 }).catch(() => {});
    await checkForBlockingDialog(page, diag);
    diag.ui.skinActiveBefore = await page.evaluate(() =>
      Boolean(
        document.querySelector(
          ".monaco-workbench:not(.agent-sessions-workbench).skin",
        ),
      ),
    );
    if (diag.ui.skinActiveBefore !== expectSkin) {
      throw new CheckError("E_EDITOR_WINDOW_SKIN_TIMEOUT");
    }
    if (!(await sandboxed(electronApp))) {
      throw new CheckError("E_APP_NOT_SANDBOXED");
    }
    await checkForRestrictedMode(page);
    diag.timingsMs.appLaunch = Date.now() - launchStarted;
    console.log(
      `[test] step=app_launch status=ok duration_ms=${diag.timingsMs.appLaunch}`,
    );

    // 9. Turn on the local model provider the way a person does. On the first start of a new profile, VS Code
    // keeps its built-in chat extension off until chat is set up, and that extension provides Ollama.
    // "Chat: Manage Language Models" turns it on without an account.
    diag.stepReached = "enable_local_models";
    const uiStarted = Date.now();
    const quickInput = page.locator(".quick-input-widget:visible").first();
    const manageCommand = quickInput
      .locator(".monaco-list-row:visible")
      .filter({ hasText: /Chat: Manage Language Models/ })
      .first();
    // The palette lists what is ready when it is searched, so search again while the window is still starting.
    const manageDeadline = Date.now() + 60_000;
    while (!diag.ui.manageModelsCommandFound) {
      await page.keyboard.press("F1");
      try {
        await quickInput.waitFor({ state: "visible", timeout: 20_000 });
      } catch {
        throw new CheckError("E_COMMAND_PALETTE_MISSING");
      }
      await page.keyboard.type("Chat: Manage Language Models", { delay: 25 });
      try {
        await manageCommand.waitFor({ state: "visible", timeout: 5_000 });
        diag.ui.manageModelsCommandFound = true;
      } catch {
        await checkForBlockingDialog(page, diag);
        if (Date.now() > manageDeadline) {
          throw new CheckError("E_MANAGE_MODELS_COMMAND_MISSING");
        }
        await page.keyboard.press("Escape");
        await delay(2_000);
      }
    }
    await manageCommand.click();
    const modelsPage = page.locator(".ai-models-management-editor:visible");
    try {
      await modelsPage.first().waitFor({ state: "visible", timeout: 60_000 });
      diag.ui.modelsPageOpened = true;
    } catch {
      await checkForBlockingDialog(page, diag);
      throw new CheckError("E_MODELS_PAGE_NOT_OPENED");
    }
    const listedModel = modelsPage
      .locator(".models-model-row:visible")
      .filter({ hasText: /qwen2\.5/i })
      .first();
    try {
      await listedModel.waitFor({ state: "visible", timeout: 90_000 });
      diag.ui.modelsPageListsLocalModel = true;
    } catch {
      diag.ui.modelsPageModelCount = await modelsPage
        .locator(".models-model-row:visible")
        .count()
        .catch(() => null);
      diag.ui.modelsPageProviderCount = await modelsPage
        .locator(".models-vendor-row:visible")
        .count()
        .catch(() => null);
      await checkForBlockingDialog(page, diag);
      throw new CheckError("E_LOCAL_MODEL_NOT_ON_MODELS_PAGE");
    }
    // The page can open as a tab or as an overlay. Stop as soon as it has closed.
    for (const key of ["Meta+w", "Escape"]) {
      if (!(await modelsPage.first().isVisible())) break;
      await page.keyboard.press(key);
      await modelsPage
        .first()
        .waitFor({ state: "hidden", timeout: 5_000 })
        .catch(() => {});
    }
    if (await modelsPage.first().isVisible()) {
      throw new CheckError("E_MODELS_PAGE_NOT_CLOSED");
    }
    await checkForBlockingDialog(page, diag);
    console.log("[test] step=enable_local_models status=ok");

    // Open chat panel, switch session type to Local, select Ollama model.
    diag.stepReached = "ui_setup";

    const chatSession = page
      .locator(".part.auxiliarybar .interactive-session")
      .first();
    if (!(await chatSession.isVisible().catch(() => false))) {
      await page.keyboard.press("Meta+i");
      try {
        await chatSession.waitFor({ state: "visible", timeout: 30_000 });
      } catch {
        throw new CheckError("E_CHAT_PANEL_NOT_VISIBLE");
      }
    }
    diag.ui.chatPanelVisible = true;
    await checkForBlockingDialog(page, diag);

    // Reveal session controls row if hidden.
    diag.stepReached = "toggle_session_controls";
    const targetPicker = page
      .locator(".chat-session-target-picker-item:visible")
      .first();
    // Plain VS Code always shows this row. Agent Workbench keeps it behind a menu entry.
    if (!expectSkin) {
      await targetPicker
        .waitFor({ state: "visible", timeout: 20_000 })
        .catch(() => {});
    }
    if (!(await targetPicker.isVisible().catch(() => false))) {
      const moreButton = page
        .locator(".part.auxiliarybar > .composite.title .codicon-toolbar-more")
        .first();
      try {
        await moreButton.waitFor({ state: "visible", timeout: 20_000 });
        diag.ui.moreButtonFound = true;
      } catch {
        throw new CheckError("E_MORE_ACTIONS_BUTTON_MISSING");
      }
      await moreButton.click();

      const menuLabels = page.locator(".monaco-menu .action-label:visible");
      try {
        await menuLabels.first().waitFor({ state: "visible", timeout: 10_000 });
        diag.ui.menuVisible = true;
        diag.ui.menuEntryCount = await menuLabels.count();
      } catch {
        throw new CheckError("E_VIEW_MENU_NOT_OPENED");
      }

      const toggleItem = menuLabels
        .filter({ hasText: "Toggle Session Controls" })
        .first();
      if (!(await toggleItem.isVisible().catch(() => false))) {
        throw new CheckError("E_TOGGLE_SESSION_CONTROLS_MISSING");
      }
      diag.ui.expectedToggleSessionControlsFound = true;
      await toggleItem.click();

      try {
        await targetPicker.waitFor({ state: "visible", timeout: 15_000 });
      } catch {
        throw new CheckError("E_SESSION_TARGET_PICKER_MISSING");
      }
    } else {
      diag.ui.expectedToggleSessionControlsFound = true;
    }
    diag.ui.sessionTargetPickerFound = true;

    // Switch session target to Local.
    diag.stepReached = "select_session_target_local";
    const initialTargetText = (
      (await targetPicker.innerText().catch(() => "")) || ""
    ).trim();
    diag.ui.sessionTargetInitialMatchedLocal = /\bLocal\b/i.test(
      initialTargetText,
    );
    if (!diag.ui.sessionTargetInitialMatchedLocal) {
      await targetPicker.click();
      const targetOptions = page.locator(
        ".action-widget .monaco-list-row:visible",
      );
      try {
        await targetOptions
          .first()
          .waitFor({ state: "visible", timeout: 15_000 });
        diag.ui.sessionTargetOptionCount = await targetOptions.count();
      } catch {
        throw new CheckError("E_SESSION_TARGET_LOCAL_OPTION_MISSING");
      }
      const localChoice = targetOptions.filter({ hasText: /^Local\b/ }).first();
      if (!(await localChoice.isVisible().catch(() => false))) {
        throw new CheckError("E_SESSION_TARGET_LOCAL_OPTION_MISSING");
      }
      diag.ui.expectedLocalOptionFound = true;
      await localChoice.click();
      await delay(1_000);
    } else {
      diag.ui.expectedLocalOptionFound = true;
    }

    const finalTargetText = (
      (await targetPicker.innerText().catch(() => "")) || ""
    ).trim();
    diag.ui.sessionTargetMatchedLocal = /\bLocal\b/i.test(finalTargetText);
    if (!diag.ui.sessionTargetMatchedLocal) {
      throw new CheckError("E_SESSION_TARGET_NOT_LOCAL");
    }

    // Select the local Ollama model in the model picker.
    diag.stepReached = "select_local_model";
    const modelNameMatches = (label: string): boolean => {
      const low = label.toLowerCase();
      return (
        low.includes(expectedDisplayName.toLowerCase()) ||
        low.includes(config.model.name.toLowerCase()) ||
        low.includes("qwen2.5")
      );
    };
    const escapedDisplay = expectedDisplayName.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&",
    );
    const modelPattern = new RegExp(`${escapedDisplay}|qwen2\\.5`, "i");

    const modelPickerButton = page
      .locator(".model-picker-name:visible")
      .first();
    try {
      await modelPickerButton.waitFor({ state: "visible", timeout: 30_000 });
      diag.ui.modelPickerButtonFound = true;
    } catch {
      throw new CheckError("E_MODEL_PICKER_BUTTON_MISSING");
    }

    // In a narrow panel VS Code shows only an icon here and keeps the model in the button's accessible name.
    const pickerLabel = (): Promise<string> =>
      modelPickerButton
        .evaluate(
          (el: Element) =>
            `${(el as HTMLElement).innerText} ${el.ariaLabel ?? ""}`,
        )
        .catch(() => "");
    let selectedModelLabel = "";
    const modelWaitDeadline = Date.now() + 60_000;
    while (Date.now() < modelWaitDeadline) {
      await checkForBlockingDialog(page, diag);
      selectedModelLabel = (await pickerLabel()).trim();
      if (modelNameMatches(selectedModelLabel)) {
        diag.ui.expectedLocalModelFound = true;
        diag.ui.chosenModelMatchedBeforeSend = true;
        break;
      }

      // Only click the picker button when the popup is not already visible.
      const popup = page.locator(".chat-model-picker-widget:visible").first();
      if (!(await popup.isVisible().catch(() => false))) {
        await modelPickerButton.click();
        await popup
          .waitFor({ state: "visible", timeout: 5_000 })
          .catch(() => {});
      }
      if (await popup.isVisible().catch(() => false)) {
        diag.ui.modelPickerPopupOpened = true;
        // The popup opens on one provider's tab. Typing searches all of them.
        await page.keyboard.type("qwen2.5", { delay: 40 });
        await delay(700);
        const modelRows = popup.locator(
          ".monaco-list-row.chat-model-picker-model:visible",
        );
        diag.ui.modelListCount = await modelRows.count();
        const candidate = modelRows.filter({ hasText: modelPattern }).first();
        if (await candidate.isVisible().catch(() => false)) {
          diag.ui.expectedLocalModelFound = true;
          await candidate.click();
          await delay(1_000);
          selectedModelLabel = (await pickerLabel()).trim();
          if (modelNameMatches(selectedModelLabel)) {
            diag.ui.chosenModelMatchedBeforeSend = true;
            break;
          }
        } else {
          for (
            let presses = 0;
            presses < 3 && (await popup.isVisible().catch(() => false));
            presses++
          ) {
            await page.keyboard.press("Escape");
            await delay(300);
          }
        }
      }
      await delay(2_000);
    }

    if (!diag.ui.chosenModelMatchedBeforeSend) {
      if (!diag.ui.modelPickerPopupOpened) {
        throw new CheckError("E_MODEL_PICKER_POPUP_NOT_OPENED");
      }
      if (diag.ui.modelListCount === 0) {
        throw new CheckError("E_MODEL_LIST_EMPTY");
      }
      if (!diag.ui.expectedLocalModelFound) {
        throw new CheckError("E_LOCAL_MODEL_NOT_IN_PICKER");
      }
      throw new CheckError("E_LOCAL_MODEL_NOT_SELECTED");
    }
    diag.timingsMs.uiSetup = Date.now() - uiStarted;
    console.log(
      `[test] step=ui_setup status=ok model_rows=${diag.ui.modelListCount} duration_ms=${diag.timingsMs.uiSetup}`,
    );

    // 10. Record Ollama log offset and send EXACTLY ONE chat message (no retry).
    diag.stepReached = "send_chat_message";
    const logOffsetBeforeSend = existsSync(ollamaLogPath)
      ? statSync(ollamaLogPath).size
      : 0;
    // Counts only. Also runs after a failure, so a missing answer can be explained.
    countChatRequests = () => {
      const postSendLog = readFileSync(ollamaLogPath)
        .subarray(logOffsetBeforeSend)
        .toString("utf8");
      const postLines = postSendLog.split(/\r?\n/);

      const postChatRequests = postLines.filter(
        (line) =>
          line.includes("127.0.0.1") &&
          /POST\s+"\/(v1\/chat\/completions|api\/chat)"/.test(line),
      );
      diag.http.postSendChatRequestCount = postChatRequests.length;
      diag.http.postSendChatHttp200Count = 0;
      diag.http.postSendChatNon200Statuses = [];
      for (const line of postChatRequests) {
        const m = line.match(/\|\s*(\d{3})\s*\|/);
        if (m) {
          const code = Number.parseInt(m[1], 10);
          if (code === 200) {
            diag.http.postSendChatHttp200Count++;
          } else {
            diag.http.postSendChatNon200Statuses.push(code);
          }
        }
      }
      diag.tokens.ollamaLogTokenLineCount = postLines.filter((line) =>
        /(eval[_ ]count|completion_tokens|output_tokens|n_decoded|eval\s+time|prompt\s+eval|done_reason)/i.test(
          line,
        ),
      ).length;
      diag.tokens.ollamaLargestTokenCount = postLines.reduce(
        (max, line) =>
          Math.max(max, Number(line.match(/\bn_tokens\s*=\s*(\d+)/)?.[1] ?? 0)),
        0,
      );
    };

    if (diag.ui.chatMessageSent) {
      throw new CheckError("E_DUPLICATE_SEND_GUARD");
    }
    const inputEditor = page
      .locator(
        ".part.auxiliarybar .interactive-input-part .chat-editor-container .monaco-editor",
      )
      .first();
    try {
      await inputEditor.waitFor({ state: "visible", timeout: 20_000 });
      diag.ui.inputEditorFound = true;
    } catch {
      throw new CheckError("E_CHAT_INPUT_EDITOR_MISSING");
    }
    // The entry can appear a little after the window opens, so check again here.
    await checkForRestrictedMode(page);
    diag.ui.askModeShown = await page
      .locator(".part.auxiliarybar .chat-mode-picker-item:visible")
      .first()
      .evaluate((el: Element) =>
        /\bAsk\b/.test(
          [el, ...Array.from(el.querySelectorAll("[aria-label]"))]
            .map((n) => `${(n as HTMLElement).innerText} ${n.ariaLabel ?? ""}`)
            .join(" "),
        ),
      )
      .catch(() => null);
    await inputEditor.click();
    await page.keyboard.type(config.test.chatPrompt, { delay: 15 });
    diag.ui.chatMessageSent = true;
    await page.keyboard.press("Enter");
    console.log("[test] step=send_chat_message status=ok");

    // 11. Wait for finished non-empty response without error or blocking dialog.
    diag.stepReached = "wait_chat_response";
    const chatStarted = Date.now();
    const responseRow = page
      .locator(
        ".part.auxiliarybar .interactive-item-container.interactive-response",
      )
      .last();
    try {
      await responseRow.waitFor({ state: "visible", timeout: 60_000 });
      diag.ui.responseRowVisible = true;
    } catch {
      throw new CheckError("E_RESPONSE_ROW_TIMEOUT");
    }

    // Leaves about five of the step's 25 minutes for closing and cleaning up.
    const chatDeadline =
      Date.now() + Math.max(config.test.chatTimeoutMs, 15 * 60_000);
    while (Date.now() < chatDeadline) {
      await checkForBlockingDialog(page, diag);
      const state = await responseRow
        .evaluate((el: Element) => {
          const loading = el.classList.contains("chat-response-loading");
          const hasError = Boolean(
            el.querySelector(
              ".chat-notification-widget, .chat-error-confirmation, .chat-error-codicon",
            ),
          );
          const mdNodes = Array.from(
            el.querySelectorAll(".rendered-markdown"),
          ).filter((n) => !n.closest(".chat-thinking-box"));
          const text = mdNodes
            .map((n) => (n as HTMLElement).innerText ?? n.textContent ?? "")
            .join("\n")
            .trim();
          return { loading, hasError, charCount: text.length };
        })
        .catch(() => ({ loading: true, hasError: false, charCount: 0 }));

      if (state.hasError) {
        diag.ui.responseErrorWidgetFound = true;
        throw new CheckError("E_RESPONSE_ERROR_WIDGET");
      }
      if (!state.loading && state.charCount > 0) {
        break;
      }
      await delay(1_000);
    }

    const finalResponse = await responseRow.evaluate((el: Element) => {
      const loading = el.classList.contains("chat-response-loading");
      const hasError = Boolean(
        el.querySelector(
          ".chat-notification-widget, .chat-error-confirmation, .chat-error-codicon",
        ),
      );
      const mdNodes = Array.from(
        el.querySelectorAll(".rendered-markdown"),
      ).filter((n) => !n.closest(".chat-thinking-box"));
      const text = mdNodes
        .map((n) => (n as HTMLElement).innerText ?? n.textContent ?? "")
        .join("\n")
        .trim();
      const statusUsage =
        (
          document.querySelector(
            '[id="status.chatUsage"]',
          ) as HTMLElement | null
        )?.innerText?.trim() ?? "";
      return { loading, hasError, text, statusUsage };
    });

    diag.timingsMs.chatResponse = Date.now() - chatStarted;
    diag.ui.responseFinished = !finalResponse.loading;
    diag.ui.responseErrorWidgetFound = finalResponse.hasError;
    diag.ui.responseCharCount = finalResponse.text.length;
    const parsedUsage = parseStatusBarTokens(finalResponse.statusUsage);
    diag.tokens.statusBarInTokens = parsedUsage.inTokens;
    diag.tokens.statusBarOutTokens = parsedUsage.outTokens;

    if (finalResponse.loading) {
      diag.ui.pendingConfirmationCount = await responseRow
        .locator(".chat-confirmation-widget:visible")
        .count()
        .catch(() => 0);
      throw new CheckError("E_RESPONSE_TIMEOUT_STILL_LOADING");
    }
    if (finalResponse.hasError) {
      throw new CheckError("E_RESPONSE_ERROR_WIDGET");
    }
    if (finalResponse.text.length === 0) {
      throw new CheckError("E_RESPONSE_EMPTY");
    }
    for (const pattern of REJECTED_RESPONSE_PATTERNS) {
      if (pattern.test(finalResponse.text)) {
        diag.ui.responseRejectedPatternHit = true;
        throw new CheckError("E_RESPONSE_REJECTED_TEXT");
      }
    }

    // 12. Verify the look has not changed and local model still selected after send.
    diag.stepReached = "verify_post_send_state";
    diag.ui.skinActiveAfter = await page.evaluate(() =>
      Boolean(
        document.querySelector(
          ".monaco-workbench:not(.agent-sessions-workbench).skin",
        ),
      ),
    );
    if (diag.ui.skinActiveAfter !== expectSkin) {
      throw new CheckError("E_SKIN_CHANGED_AFTER_SEND");
    }
    const postSendModelLabel = (await pickerLabel()).trim();
    diag.ui.chosenModelMatchedAfterSend = modelNameMatches(postSendModelLabel);
    if (!diag.ui.chosenModelMatchedAfterSend) {
      throw new CheckError("E_MODEL_CHANGED_AFTER_SEND");
    }

    // 13. Verify Ollama log shows a new HTTP 200 chat request from 127.0.0.1 after send.
    diag.stepReached = "verify_ollama_http_log";
    await delay(1_000);
    countChatRequests();

    if (diag.http.postSendChatHttp200Count < 1) {
      throw new CheckError("E_OLLAMA_NO_POST_SEND_HTTP_200");
    }

    // 14. Save chat-answer.png ONLY after ALL checks passed.
    diag.stepReached = "capture_pass_screenshot";
    await checkForBlockingDialog(page, diag);
    await page.screenshot({
      path: join(evidenceDir, "chat-answer.png"),
      animations: "disabled",
    });

    // 15. Write allowlisted versions-and-hashes.json (no free text, no URLs, no paths, no raw child output).
    diag.stepReached = "complete";
    diag.passed = true;
    const versionsSummary = {
      passed: true,
      variant: parsedArgs.variant,
      timestampUtc: new Date().toISOString(),
      doesNotProve: [
        "The Ollama provider entry was written directly into the profile's chatLanguageModels.json, so the manual 'Add Models' UI clicks are untested.",
        "A new signed-out profile has no local models until 'Chat: Manage Language Models' is opened once. The test does that first.",
        "No ChatGPT login (or any other account/API key login) is tested.",
        "The Agents window chat is not covered; this checks Local chat in the editor window only.",
        diag.ui.askModeShown === true
          ? "The local model chat was sent in Ask mode. Agent mode with a local model is not tested."
          : "The chat mode was not confirmed, so this does not show which mode answered.",
      ],
      mod: {
        repository: config.mod.repository,
        commit: config.mod.commit,
        patchSha256: config.mod.patchSha256,
      },
      vscode: {
        commit: config.vscode.commit,
        nodeVersion: process.versions.node,
        bundleName: myCode.bundleName,
        bundleIdentifier: myCode.bundleId,
        skinActiveBefore: diag.ui.skinActiveBefore,
        skinActiveAfter: diag.ui.skinActiveAfter,
      },
      ollama: {
        releaseTag: config.ollama.version,
        reportedVersion: reportedOllamaVersion,
        license: config.ollama.license,
        assetName: config.ollama.assetName,
        sizeBytes: config.ollama.sizeBytes,
        sha256: ollamaInfo.tarballSha256,
        codesignAuthorityMatched: ollamaInfo.codesignAuthorityMatched,
        codesignTeamId: ollamaInfo.codesignTeamId,
        bindAddress: `${config.ollama.host}:${config.ollama.port}`,
        loopbackListenerCount: loopbackListeners,
        contextLength: config.ollama.contextLength,
        keepAlive: config.ollama.keepAlive,
      },
      model: {
        name: config.model.name,
        license: config.model.license,
        quantization: config.model.quantization,
        sizeBytes: config.model.sizeBytes,
        manifestSha256: config.model.manifestSha256,
        weightsBlobSha256: weightsSha,
        hasToolsCapability: capabilities.includes("tools"),
        chosenModelMatchedBeforeSend: diag.ui.chosenModelMatchedBeforeSend,
        chosenModelMatchedAfterSend: diag.ui.chosenModelMatchedAfterSend,
      },
      checks: {
        sessionTypeMatchedLocal: diag.ui.sessionTargetMatchedLocal,
        directWarmupHttpStatus: diag.http.directWarmupStatus,
        directWarmupEvalCount: diag.tokens.directWarmupEvalCount,
        postSendChatHttp200Count: diag.http.postSendChatHttp200Count,
        responseNonEmpty: diag.ui.responseCharCount > 0,
        responseCharCount: diag.ui.responseCharCount,
        responseErrorWidgetFound: diag.ui.responseErrorWidgetFound,
        responseRejectedPatternHit: diag.ui.responseRejectedPatternHit,
      },
    };
    writeFileSync(
      join(evidenceDir, "versions-and-hashes.json"),
      JSON.stringify(versionsSummary, null, 2) + "\n",
    );
  } catch (err) {
    diag.passed = false;
    diag.errorCode =
      err instanceof CheckError ? err.code : "E_UNEXPECTED_ERROR";
    console.error(
      `[test] result=fail step=${diag.stepReached} code=${diag.errorCode}`,
    );
    process.exitCode = 1;
  } finally {
    // Clean up Electron, Ollama, and ONLY our mkdtempSync scratch folder. Never delete vscodeDir or evidenceDir.
    // Nothing is deleted or called clean before both processes have really ended.
    let ended = true;
    const exited = async (
      child: ChildProcess,
      milliseconds: number,
    ): Promise<boolean> => {
      const end = Date.now() + milliseconds;
      while (child.exitCode === null && child.signalCode === null) {
        if (Date.now() > end) return false;
        await delay(100);
      }
      return true;
    };
    if (electronApp) {
      // VS Code asks before it quits during an unfinished chat, and nobody is here to answer.
      const child: ChildProcess = electronApp.process();
      void electronApp.close().catch(() => {});
      if (!(await exited(child, 15_000))) {
        child.kill("SIGKILL");
        ended = await exited(child, 10_000);
      }
    }
    try {
      countChatRequests?.();
    } catch {
      // do not hide original error
    }
    if (ollamaProc && ollamaProc.exitCode === null) {
      ollamaProc.kill("SIGTERM");
      if (!(await exited(ollamaProc, 5_000))) {
        ollamaProc.kill("SIGKILL");
        ended = (await exited(ollamaProc, 5_000)) && ended;
      }
    }
    if (ollamaLogFd !== undefined) {
      try {
        closeSync(ollamaLogFd);
      } catch {
        // ignore
      }
    }
    let removed = true;
    if (scratchDir && scratchDir.startsWith(scratchPrefix)) {
      try {
        if (ended) rmSync(scratchDir, { recursive: true, force: true });
        removed = !existsSync(scratchDir);
      } catch {
        removed = false;
      }
    }
    const clean = ended && removed;
    if (!clean) {
      // An unproven cleanup is never a pass, so the passing summary is withdrawn too.
      process.exitCode = 1;
      diag.passed = false;
      if (diag.errorCode === "NONE") diag.errorCode = "E_CLEANUP_UNCERTAIN";
      if (evidenceDir) {
        for (const name of ["versions-and-hashes.json", "chat-answer.png"]) {
          rmSync(join(evidenceDir, name), { force: true });
        }
      }
    }
    diag.cleanupVerified = clean;
    diag.timingsMs.total = Date.now() - totalStarted;
    if (evidenceDir && existsSync(evidenceDir)) {
      diag.diskFreeGiB.end = freeGiB(evidenceDir);
      try {
        writeFileSync(
          join(evidenceDir, "diagnostics.json"),
          JSON.stringify(diag, null, 2) + "\n",
        );
      } catch {
        // do not hide original error
      }
    }
    console.log(
      `[test] step=cleanup status=${clean ? "ok" : "uncertain"} duration_ms=${diag.timingsMs.total}`,
    );
    if (diag.passed) {
      console.log(
        `[test] result=pass step=${diag.stepReached} http200=${diag.http.postSendChatHttp200Count} response_chars=${diag.ui.responseCharCount}`,
      );
    }
  }
}

main();
