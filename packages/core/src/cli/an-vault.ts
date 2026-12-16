import fs from "node:fs";
import path from "node:path";

import dotenv from "dotenv";

import {
  AN_VAULT_DEFAULT_ADMIN_URL,
  AN_VAULT_DEFAULT_URL,
  AN_VAULT_ID_PATTERN,
  AnVaultError,
  DeploymentClient,
  generateDeploymentKey,
  publicKeyFingerprint,
  publicKeyOf,
  readVaultResponse,
  type DeploymentTokens,
} from "../an-vault/client.js";
import { findWorkspaceRoot } from "../mcp/workspace-resolve.js";
import {
  writeJsonFileAtomically,
  writeTextFileAtomically,
} from "./atomic-json-file.js";
import { openUrlInBrowser } from "./open-url.js";

export const AN_VAULT_ENV = {
  url: "AGENT_NATIVE_VAULT_URL",
  deploymentId: "AGENT_NATIVE_VAULT_DEPLOYMENT_ID",
  deploymentKey: "AGENT_NATIVE_VAULT_DEPLOYMENT_KEY",
  enrollmentCode: "AGENT_NATIVE_VAULT_ENROLLMENT_CODE",
} as const;

const STATE_FILE = path.join(".agent-native", "an-vault.json");
const REFRESH_MARGIN_MS = 60_000;

export interface AnVaultDeps {
  cwd?: string;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => Date;
  openBrowser?: (url: string) => void;
  readStdin?: () => Promise<string>;
  logOut?: (message: string) => void;
  logErr?: (message: string) => void;
}

interface Resolved {
  cwd: string;
  fetchImpl: typeof fetch;
  sleep: (ms: number) => Promise<void>;
  now: () => Date;
  openBrowser: (url: string) => void;
  readStdin: () => Promise<string>;
  out: (message: string) => void;
  err: (message: string) => void;
}

interface Flags {
  positional: string[];
  values: Map<string, string>;
  switches: Set<string>;
}

const VALUE_FLAGS = new Set(["app", "workspace", "url", "admin-url", "org"]);

function parseFlags(argv: string[]): Flags {
  const flags: Flags = {
    positional: [],
    values: new Map(),
    switches: new Set(),
  };
  const queue = [...argv];
  for (let arg = queue.shift(); arg !== undefined; arg = queue.shift()) {
    if (!arg.startsWith("--")) {
      flags.positional.push(arg);
      continue;
    }
    const [name, inline] = arg.slice(2).split(/=(.*)/s, 2) as [string, string?];
    if (!VALUE_FLAGS.has(name)) {
      flags.switches.add(name);
      continue;
    }
    const value = inline ?? queue.shift();
    if (value === undefined || value.startsWith("--")) {
      throw new UsageError(`--${name} needs a value`);
    }
    flags.values.set(name, value);
  }
  return flags;
}

class UsageError extends Error {}

const HELP = `Usage: agent-native an-vault <command>

Connects this app to AN Vault, the hosted secrets service, and tries it out.

Commands:
  connect      Request a deployment for this app and approve it in the browser.
               Writes ${AN_VAULT_ENV.url}, ${AN_VAULT_ENV.deploymentId}
               and ${AN_VAULT_ENV.deploymentKey} to the env file.
    --app <id>          App id (default: package.json name)
    --workspace <name>  Workspace, the vault's issuer (default: workspace folder name)
    --reenroll          Give the connected deployment a new key instead
    --url <url>         Data plane (default: ${AN_VAULT_DEFAULT_URL})
    --admin-url <url>   Approval host (default: ${AN_VAULT_DEFAULT_ADMIN_URL})
    --no-open           Print the approval link without opening a browser
  status       Enroll if needed, refresh the tokens and show the deployment.
  set <key> [value]    Write an app item (value from stdin when omitted).
  get <key>            Print an app item's value.
  list                 List app item keys.
  delete <key>         Delete an app item.
    --org <id>          Org the app items belong to (default: dev)

The private key never leaves this machine. Tokens are kept in ${STATE_FILE}.
For a self-signed test certificate, point NODE_EXTRA_CA_CERTS at it.`;

export async function runAnVault(
  argv: string[],
  deps: AnVaultDeps = {},
): Promise<void> {
  const r: Resolved = {
    cwd: path.resolve(deps.cwd ?? process.cwd()),
    fetchImpl: deps.fetchImpl ?? fetch,
    sleep: deps.sleep ?? ((ms) => new Promise((done) => setTimeout(done, ms))),
    now: deps.now ?? (() => new Date()),
    openBrowser:
      deps.openBrowser ??
      ((url) => {
        if (process.env.AGENT_NATIVE_NO_OPEN !== "1") openUrlInBrowser(url);
      }),
    readStdin: deps.readStdin ?? readAllStdin,
    out: deps.logOut ?? ((m) => console.log(m)),
    err: deps.logErr ?? ((m) => console.error(m)),
  };
  const command = argv.at(0);
  const rest = argv.slice(1);
  try {
    const flags = parseFlags(rest);
    switch (command) {
      case "connect":
        return await connect(r, flags);
      case "status":
        return await status(r);
      case "set":
      case "get":
      case "delete":
      case "list":
        return await item(r, command, flags);
      case undefined:
      case "help":
      case "--help":
      case "-h":
        r.out(HELP);
        return;
      default:
        throw new UsageError(`Unknown an-vault command: ${command}`);
    }
  } catch (error) {
    if (error instanceof UsageError) {
      r.err(`${error.message}\n\n${HELP}`);
    } else if (error instanceof AnVaultError) {
      r.err(`AN Vault refused: ${error.message} (${error.code})`);
    } else {
      r.err(error instanceof Error ? error.message : String(error));
    }
    process.exitCode = 1;
  }
}

async function readAllStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks)
    .toString("utf8")
    .replace(/\r?\n$/, "");
}

function envFile(cwd: string): string {
  const local = path.join(cwd, ".env.local");
  return fs.existsSync(local) ? local : path.join(cwd, ".env");
}

function readEnv(file: string): Partial<Record<string, string>> {
  if (!fs.existsSync(file)) return {};
  return dotenv.parse(fs.readFileSync(file, "utf8"));
}

function writeEnv(file: string, changes: Record<string, string | undefined>) {
  const lines = fs.existsSync(file)
    ? fs.readFileSync(file, "utf8").replace(/\n+$/, "").split(/\r?\n/)
    : [];
  const pending = new Map(Object.entries(changes));
  const next: string[] = [];
  for (const line of lines) {
    const key = /^\s*(?:export\s+)?([A-Za-z0-9_]+)\s*=/.exec(line)?.[1];
    if (key === undefined || !pending.has(key)) {
      next.push(line);
      continue;
    }
    const value = pending.get(key);
    pending.delete(key);
    if (value !== undefined) next.push(`${key}=${value}`);
  }
  for (const [key, value] of pending) {
    if (value !== undefined) next.push(`${key}=${value}`);
  }
  writeTextFileAtomically(
    file,
    next.length ? `${next.join("\n")}\n` : "",
    fs.existsSync(file) ? undefined : { mode: 0o600 },
  );
}

interface TokenState extends DeploymentTokens {
  deploymentId: string;
  publicKey: string;
  appId: string | undefined;
}

function stateFile(cwd: string): string {
  return path.join(cwd, STATE_FILE);
}

function readState(cwd: string): Partial<TokenState> | undefined {
  const file = stateFile(cwd);
  if (!fs.existsSync(file)) return undefined;
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Partial<TokenState>;
  } catch {
    throw new Error(
      `${file} isn't valid JSON. Delete it and run \`agent-native an-vault connect --reenroll\`.`,
    );
  }
}

function writeState(cwd: string, state: Partial<TokenState>): void {
  writeJsonFileAtomically(stateFile(cwd), state, { mode: 0o600 });
}

function readJson(file: string): Record<string, unknown> | undefined {
  if (!fs.existsSync(file)) return undefined;
  return JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
}

function idFrom(name: string): string {
  return name
    .replace(/^@[^/]+\//, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^[^A-Za-z0-9]+/, "")
    .slice(0, 128);
}

function defaultAppId(cwd: string): string | undefined {
  const name = readJson(path.join(cwd, "package.json"))?.name;
  const id =
    typeof name === "string" ? idFrom(name) : idFrom(path.basename(cwd));
  return id || undefined;
}

function defaultWorkspace(cwd: string): string {
  return path.basename(findWorkspaceRoot(cwd) ?? cwd);
}

interface RequestStart {
  requestId: string;
  userCode: string;
  pollSecret: string;
  fingerprint: string;
  expiresAt: string;
  verificationUri: string | null;
}

type PollResult =
  | { status: "pending"; expiresAt: string }
  | { status: "expired" | "denied" | "delivered" }
  | { status: "exhausted"; deploymentId: string }
  | {
      status: "approved";
      deploymentId: string;
      activatesAt: string;
      enrollmentCode: string;
      enrollmentCodeExpiresAt: string;
    };

const POLL_INTERVAL_MS = 3_000;

async function connect(r: Resolved, flags: Flags): Promise<void> {
  const file = envFile(r.cwd);
  const env = readEnv(file);
  const reenroll = flags.switches.has("reenroll");
  const existingId = env[AN_VAULT_ENV.deploymentId];
  if (reenroll && !existingId) {
    throw new UsageError(
      `--reenroll needs ${AN_VAULT_ENV.deploymentId} in ${path.basename(file)}; run connect without it first.`,
    );
  }
  if (!reenroll && existingId) {
    throw new UsageError(
      `This app is already connected as ${existingId}. Use --reenroll to give it a new key.`,
    );
  }
  const state = readState(r.cwd);
  const appId = flags.values.get("app") ?? state?.appId ?? defaultAppId(r.cwd);
  if (!appId || !AN_VAULT_ID_PATTERN.test(appId)) {
    throw new UsageError(
      `Pass --app with letters, digits, ".", "_" or "-"${appId ? `; "${appId}" won't do` : ""}.`,
    );
  }
  const workspace = (
    flags.values.get("workspace") ?? defaultWorkspace(r.cwd)
  ).trim();
  const url = trimSlash(
    flags.values.get("url") ?? env[AN_VAULT_ENV.url] ?? AN_VAULT_DEFAULT_URL,
  );
  const adminUrl = trimSlash(
    flags.values.get("admin-url") ?? AN_VAULT_DEFAULT_ADMIN_URL,
  );

  const key = generateDeploymentKey();
  const start = await postJson<RequestStart>(
    r,
    `${adminUrl}/v1/deployment-requests`,
    {
      appId,
      workspace,
      publicKey: key.publicKeyB64,
      ...(reenroll ? { deploymentId: existingId } : {}),
    },
  );
  const fingerprint = publicKeyFingerprint(key.publicKeyB64);
  if (start.fingerprint !== fingerprint) {
    throw new Error(
      "AN Vault echoed a different key fingerprint than the key sent. Nothing was written.",
    );
  }
  const link =
    start.verificationUri ??
    `${adminUrl}/#/approve?code=${encodeURIComponent(start.userCode)}`;
  r.out("");
  r.out(
    reenroll
      ? `  Re-enrolling ${existingId} (${appId} in ${workspace})`
      : `  Connecting ${appId} in workspace ${workspace} to AN Vault`,
  );
  r.out("");
  r.out(`  Code:         ${start.userCode}`);
  r.out(`  Fingerprint:  ${fingerprint}`);
  r.out(`  Approve at:   ${link}`);
  r.out("");
  r.out("  Check that the page shows this code and fingerprint, then approve.");
  if (!flags.switches.has("no-open")) r.openBrowser(link);

  const result = await pollUntilDecided(r, adminUrl, start);
  if (result.status !== "approved") {
    throw new Error(pollFailure(result));
  }
  if (reenroll && result.deploymentId !== existingId) {
    throw new Error(
      `AN Vault approved ${result.deploymentId}, not ${existingId}. Nothing was written.`,
    );
  }

  writeEnv(file, {
    [AN_VAULT_ENV.url]: url === AN_VAULT_DEFAULT_URL ? undefined : url,
    [AN_VAULT_ENV.deploymentId]: result.deploymentId,
    [AN_VAULT_ENV.deploymentKey]: key.privateKeyB64,
    [AN_VAULT_ENV.enrollmentCode]: result.enrollmentCode,
  });
  writeState(r.cwd, { appId });
  r.out("");
  r.out(
    `  Approved. Wrote ${result.deploymentId}, its key and an enrollment code to ${path.basename(file)}.`,
  );

  if (new Date(result.activatesAt) > r.now()) {
    r.out(
      `  It activates ${result.activatesAt}, unless an owner approves it sooner under Pending changes.`,
    );
    r.out(
      `  Run \`agent-native an-vault status\` after that to enroll; the code expires ${result.enrollmentCodeExpiresAt}.`,
    );
    return;
  }
  await session(r);
  r.out("  Enrolled. Try `agent-native an-vault set HELLO world`.");
}

function pollFailure(
  result: Exclude<PollResult, { status: "approved" }>,
): string {
  switch (result.status) {
    case "denied":
      return "The request was denied, or its deployment was blocked or revoked. Nothing was written.";
    case "expired":
      return "The request expired before it was approved. Run connect again.";
    case "delivered":
      return "This request's code was already redeemed. Run connect again.";
    case "exhausted":
      return `This request handed out all its codes; re-enroll ${result.deploymentId} with \`agent-native an-vault connect --reenroll\`.`;
    case "pending":
      return "The request is still pending.";
  }
}

async function pollUntilDecided(
  r: Resolved,
  adminUrl: string,
  start: RequestStart,
): Promise<PollResult> {
  const deadline = new Date(start.expiresAt).getTime();
  let interval = POLL_INTERVAL_MS;
  for (;;) {
    await r.sleep(interval);
    let result: PollResult;
    try {
      result = await postJson<PollResult>(
        r,
        `${adminUrl}/v1/deployment-requests/poll`,
        { requestId: start.requestId, pollSecret: start.pollSecret },
      );
    } catch (error) {
      if (error instanceof AnVaultError && error.status === 429) {
        interval += POLL_INTERVAL_MS;
        continue;
      }
      throw error;
    }
    if (result.status !== "pending") return result;
    if (r.now().getTime() >= deadline) return { status: "expired" };
  }
}

async function postJson<T>(
  r: Resolved,
  url: string,
  body: unknown,
): Promise<T> {
  const response = await r.fetchImpl(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  return readVaultResponse<T>(response);
}

function trimSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

interface Session {
  client: DeploymentClient;
  accessToken: string;
  deploymentId: string;
  appId: string | undefined;
  tokens: DeploymentTokens;
}

async function session(r: Resolved): Promise<Session> {
  const file = envFile(r.cwd);
  const env = readEnv(file);
  const deploymentId = env[AN_VAULT_ENV.deploymentId];
  const privateKeyB64 = env[AN_VAULT_ENV.deploymentKey];
  if (!deploymentId || !privateKeyB64) {
    throw new Error(
      `No AN Vault deployment in ${path.basename(file)}. Run \`agent-native an-vault connect\`.`,
    );
  }
  const publicKey = publicKeyOf(privateKeyB64);
  const client = new DeploymentClient(
    {
      url: trimSlash(env[AN_VAULT_ENV.url] ?? AN_VAULT_DEFAULT_URL),
      deploymentId,
      privateKeyB64,
    },
    { fetchImpl: r.fetchImpl, now: r.now },
  );
  const state = readState(r.cwd) ?? {};
  const appId = state.appId;
  const current =
    state.deploymentId === deploymentId && state.publicKey === publicKey
      ? (state as TokenState)
      : undefined;

  let tokens: DeploymentTokens;
  if (!current) {
    const code = env[AN_VAULT_ENV.enrollmentCode];
    if (!code) {
      throw new Error(
        `No tokens for this deployment key and no ${AN_VAULT_ENV.enrollmentCode} to enroll with. ` +
          "Run `agent-native an-vault connect --reenroll`.",
      );
    }
    tokens = await client.enroll(code);
    writeState(r.cwd, {
      appId,
      deploymentId,
      publicKey,
      ...pickTokens(tokens),
    });
    writeEnv(file, { [AN_VAULT_ENV.enrollmentCode]: undefined });
  } else if (
    new Date(current.accessTokenExpiresAt).getTime() - REFRESH_MARGIN_MS <=
    r.now().getTime()
  ) {
    tokens = await client.refresh(current.refreshToken);
    writeState(r.cwd, {
      appId,
      deploymentId,
      publicKey,
      ...pickTokens(tokens),
    });
  } else {
    tokens = current;
  }
  return {
    client,
    accessToken: tokens.accessToken,
    deploymentId,
    appId,
    tokens,
  };
}

function pickTokens(tokens: DeploymentTokens): DeploymentTokens {
  return {
    accessToken: tokens.accessToken,
    accessTokenExpiresAt: tokens.accessTokenExpiresAt,
    refreshToken: tokens.refreshToken,
    refreshTokenExpiresAt: tokens.refreshTokenExpiresAt,
  };
}

async function status(r: Resolved): Promise<void> {
  const s = await session(r);
  r.out(
    `  Deployment:      ${s.deploymentId}${s.appId ? ` (${s.appId})` : ""}`,
  );
  r.out(`  Access token:    valid until ${s.tokens.accessTokenExpiresAt}`);
  r.out(`  Refresh token:   valid until ${s.tokens.refreshTokenExpiresAt}`);
}

interface ItemJson {
  key: string;
  version?: number;
  updatedAt?: string;
  value?: string;
}

async function item(
  r: Resolved,
  command: "set" | "get" | "delete" | "list",
  flags: Flags,
): Promise<void> {
  const org = flags.values.get("org") ?? "dev";
  if (!AN_VAULT_ID_PATTERN.test(org))
    throw new UsageError(`Invalid --org "${org}"`);
  const key = flags.positional.at(0) ?? "";
  const inlineValue = flags.positional.at(1);
  if (command !== "list" && !AN_VAULT_ID_PATTERN.test(key)) {
    throw new UsageError(
      `${command} needs a key of letters, digits, ".", "_" or "-"`,
    );
  }
  const s = await session(r);
  if (!s.appId) {
    throw new Error(
      `${STATE_FILE} doesn't name the app. Run \`agent-native an-vault connect --reenroll --app <id>\`.`,
    );
  }
  const call = <T>(method: string, p: string, json?: unknown) =>
    s.client.request<T>(method, p, {
      json,
      accessToken: s.accessToken,
      claims: { org, role: "owner" },
    });
  for (const [kind, externalId] of [
    ["org", org],
    ["app", s.appId],
  ] as const) {
    await call("POST", "/v1/api/principals", { kind, externalId });
  }

  const itemPath = `/v1/api/items/app/${encodeURIComponent(key)}`;
  switch (command) {
    case "set": {
      const value = inlineValue ?? (await r.readStdin());
      const saved = await call<ItemJson>("PUT", itemPath, { value });
      r.out(`  Saved ${saved.key} (version ${saved.version}) for org ${org}.`);
      return;
    }
    case "get": {
      const found = await call<ItemJson>("GET", itemPath);
      if (found.value === undefined) {
        throw new Error("AN Vault returned the item without a value");
      }
      r.out(found.value);
      return;
    }
    case "delete": {
      await call("DELETE", itemPath);
      r.out(`  Deleted ${key} for org ${org}.`);
      return;
    }
    case "list": {
      const { items } = await call<{ items: ItemJson[] }>(
        "GET",
        "/v1/api/items/app",
      );
      if (items.length === 0) r.out(`  No app items for org ${org}.`);
      for (const i of items)
        r.out(`  ${i.key}  (version ${i.version}, ${i.updatedAt})`);
      return;
    }
  }
}
