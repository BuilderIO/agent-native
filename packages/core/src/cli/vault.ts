import fs from "node:fs";
import path from "node:path";

import dotenv from "dotenv";

import {
  AN_VAULT_DEFAULT_URL,
  AN_VAULT_ID_PATTERN,
  AnVaultError,
  AppClient,
  generateAppKey,
  publicKeyFingerprint,
  publicKeyOf,
  readVaultResponse,
  type AppTokens,
} from "../an-vault/client.js";
import { AN_VAULT_ENV, anVaultStaticEnvNames } from "../an-vault/env.js";
import { resolveWorkspaceAppPaths } from "../deploy/workspace-app-paths.js";
import { findWorkspaceRoot } from "../mcp/workspace-resolve.js";
import {
  withFileLock,
  writeJsonFileAtomically,
  writeTextFileAtomically,
} from "./atomic-json-file.js";
import { openUrlInBrowser } from "./open-url.js";

const STATE_FILE = path.join(".agent-native", "an-vault.json");
const REFRESH_MARGIN_MS = 60_000;
/**
 * Held from reading the tokens to saving the result: two commands that enroll
 * or refresh at once would redeem the same code or token, which locks the app.
 * A holder's network call can take its full 30 s timeout.
 */
const STATE_LOCK = { lockWaitMs: 60_000 };

const REENROLL = "`agent-native vault connect --reenroll`";
/** What to do when AN Vault stops taking this app's key or tokens. */
const LOCKOUT_HINTS: Record<string, string> = {
  app_unavailable: `The app isn't active. If it's waiting for approval, another owner can approve it under Pending changes in the AN Vault console. If it was revoked or needs re-enrollment, run ${REENROLL}.`,
  invalid_signature: `AN Vault doesn't know this app's key. If the app was connected again from another copy, the key here stopped working: run ${REENROLL} to give this copy a new key, which stops the other copy's.`,
  refresh_token_reused: `AN Vault locked the app and alerted its owners. Once you know why, run ${REENROLL}.`,
  enrollment_code_reused: `AN Vault locked the app and alerted its owners. Once you know why, run ${REENROLL}.`,
};

export interface VaultDeps {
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

const VALUE_FLAGS = new Set(["app", "workspace", "url", "org"]);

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

const HELP = `Usage: agent-native vault <command>

Connects this app to AN Vault, the hosted secrets service, and tries it out.

Commands:
  connect      Request this app in AN Vault and approve it in the browser. Run it
               from the app's folder (apps/<app-id> by default), not the
               workspace root. If the workspace already has the app, approving
               replaces the app's key.
               Writes ${AN_VAULT_ENV.workspaceId}__<APP>,
               ${AN_VAULT_ENV.appId}__<APP> and ${AN_VAULT_ENV.appKey}__<APP>
               to the env file, plus ${AN_VAULT_ENV.url} for a --url other than
               the default. <APP> is the app's folder name in a workspace, else
               the env file's AGENT_NATIVE_WORKSPACE_APP_ID or
               AGENT_NATIVE_APP_ID, else the package name, in capitals with "_"
               for other characters (MY_APP for my-app). Names an older connect
               wrote without __<APP> are still read, and renamed on the next write.
    --app <id>          App id (default: package.json name)
    --workspace <name>  Workspace name in the vault (default: workspace folder name)
    --reenroll          Give the connected app a new key instead
    --url <url>         AN Vault URL (default: ${AN_VAULT_DEFAULT_URL})
    --no-open           Print the approval link without opening a browser
  status       Enroll if needed, refresh the tokens and show the app.
  set <key> [value]    Write an app item (value from stdin when omitted).
  get <key>            Print an app item's value.
  list                 List app item keys.
  delete <key>         Delete an app item.
    --org <id>          Org the app items belong to (default: "default")

The private key never leaves this machine. Tokens are kept in ${STATE_FILE}.
For a self-signed test certificate, point NODE_EXTRA_CA_CERTS at it.`;

export async function runVault(
  argv: string[],
  deps: VaultDeps = {},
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
        throw new UsageError(`Unknown vault command: ${command}`);
    }
  } catch (error) {
    if (error instanceof UsageError) {
      r.err(`${error.message}\n\n${HELP}`);
    } else if (error instanceof AnVaultError) {
      r.err(`AN Vault refused: ${error.message} (${error.code})`);
      const hint =
        command === "connect" ? undefined : LOCKOUT_HINTS[error.code];
      if (hint) r.err(hint);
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

const CONNECTION_FIELDS = [
  "workspaceId",
  "appId",
  "appKey",
  "enrollmentCode",
] as const;
type Connection = Partial<
  Record<(typeof CONNECTION_FIELDS)[number], string | undefined>
>;
type ConnectionNames = Record<(typeof CONNECTION_FIELDS)[number], string>;

interface AppEnv {
  /** .env with .env.local over it, as the app reads them. */
  values: Partial<Record<string, string>>;
  /** The names this app's runtime reads, suffixed with its id. */
  names: ConnectionNames;
  /** Read from `names`, else from the unsuffixed names an older connect wrote. */
  connection: Connection;
  /** Where the connection is written: the file that holds it, else .env.local if there is one, else .env. */
  file: string;
}

function envFiles(cwd: string): [string, string] {
  return [path.join(cwd, ".env"), path.join(cwd, ".env.local")];
}

/** The id the app's runtime keys its credential vars by: its folder in a workspace, else its configured app id. */
function frameworkAppId(
  cwd: string,
  values: Partial<Record<string, string>>,
): string {
  if (findWorkspaceRoot(cwd)) return path.basename(cwd);
  const configured = [
    "AGENT_NATIVE_WORKSPACE_APP_ID",
    "VITE_AGENT_NATIVE_WORKSPACE_APP_ID",
    "AGENT_NATIVE_APP_ID",
    "APP_ID",
    "AGENT_APP",
  ]
    .map((name) => values[name]?.trim())
    .find(Boolean);
  return configured ?? defaultAppId(cwd) ?? path.basename(cwd);
}

/** An older connect wrote the connection under the unsuffixed names. */
function holdsLegacyConnection(values: Partial<Record<string, string>>) {
  return (
    values[AN_VAULT_ENV.appId] !== undefined ||
    values[AN_VAULT_ENV.appKey] !== undefined
  );
}

function readAppEnv(cwd: string): AppEnv {
  const [base, local] = envFiles(cwd);
  const baseValues = readEnv(base);
  const localValues = readEnv(local);
  const values = { ...baseValues, ...localValues };
  const names = anVaultStaticEnvNames(frameworkAppId(cwd, values));
  const holds = (file: Partial<Record<string, string>>) =>
    file[names.appId] !== undefined || file[names.appKey] !== undefined;
  const read = holds(values) ? names : AN_VAULT_ENV;
  const connection: Connection = {};
  for (const field of CONNECTION_FIELDS)
    connection[field] = values[read[field]];
  const holdsHere = read === names ? holds : holdsLegacyConnection;
  const file = holdsHere(localValues)
    ? local
    : holdsHere(baseValues)
      ? base
      : fs.existsSync(local)
        ? local
        : base;
  return { values, names, connection, file };
}

/**
 * Writes the connection to its file under the suffixed names and takes it out
 * of the other file, so a spent or replaced value can't come back from there.
 * The unsuffixed names an older connect wrote go too, only after their values
 * are saved under the new names.
 */
function writeConnection(
  cwd: string,
  appEnv: AppEnv,
  connection: Connection,
  extra: Record<string, string | undefined> = {},
): void {
  const others = envFiles(cwd).filter((file) => file !== appEnv.file);
  for (const file of [appEnv.file, ...others]) {
    const values = readEnv(file);
    const changes: Record<string, string | undefined> = {};
    if (holdsLegacyConnection(values)) {
      for (const field of CONNECTION_FIELDS) {
        changes[AN_VAULT_ENV[field]] = undefined;
      }
    }
    for (const field of CONNECTION_FIELDS) {
      const name = appEnv.names[field];
      if (file === appEnv.file) changes[name] = connection[field];
      else if (values[name] !== undefined) changes[name] = undefined;
    }
    if (file === appEnv.file) Object.assign(changes, extra);
    const touches = Object.entries(changes).some(
      ([name, value]) => value !== undefined || values[name] !== undefined,
    );
    if (touches) writeEnv(file, changes);
  }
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

interface TokenState extends AppTokens {
  workspaceId: string;
  appId: string;
  publicKey: string;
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
      `${file} isn't valid JSON. Delete it and run \`agent-native vault connect --reenroll\`.`,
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
  | { status: "exhausted"; workspaceId: string; appId: string }
  | {
      status: "approved";
      workspaceId: string;
      appId: string;
      activatesAt: string;
      enrollmentCode: string;
      enrollmentCodeExpiresAt: string;
    };

const POLL_INTERVAL_MS = 3_000;

async function assertWorkspaceApp(root: string, cwd: string): Promise<void> {
  const { appsDir, includes } = await resolveWorkspaceAppPaths(root);
  if (path.dirname(cwd) === appsDir && includes(path.basename(cwd))) return;
  throw new Error(
    `${root === cwd ? "This folder is the agent-native workspace root" : "This folder isn't one of the workspace's apps"}. Run \`agent-native vault connect\` from the app's folder, ${path.join(path.relative(root, appsDir), "<app-id>")}.`,
  );
}

async function connect(r: Resolved, flags: Flags): Promise<void> {
  const workspaceRoot = findWorkspaceRoot(r.cwd);
  if (workspaceRoot) await assertWorkspaceApp(workspaceRoot, r.cwd);
  const appEnv = readAppEnv(r.cwd);
  const { values: env, names, file } = appEnv;
  const reenroll = flags.switches.has("reenroll");
  const connectedWorkspaceId = appEnv.connection.workspaceId;
  const connectedAppId = appEnv.connection.appId;
  const connected =
    connectedWorkspaceId && connectedAppId
      ? { workspaceId: connectedWorkspaceId, appId: connectedAppId }
      : undefined;
  if (reenroll && !connected) {
    throw new UsageError(
      `--reenroll needs ${names.workspaceId} and ${names.appId} in ${path.basename(file)}; run connect without it first.`,
    );
  }
  if (!reenroll && connected) {
    throw new UsageError(
      `This app is already connected as ${connected.appId} in ${connected.workspaceId}. Use --reenroll to give it a new key.`,
    );
  }
  const flagAppId = flags.values.get("app");
  if (connected && flagAppId !== undefined && flagAppId !== connected.appId) {
    throw new UsageError(
      `--reenroll keeps the connected app id ${connected.appId}; drop --app ${flagAppId}.`,
    );
  }
  const appId = connected?.appId ?? flagAppId ?? defaultAppId(r.cwd);
  if (!appId || !AN_VAULT_ID_PATTERN.test(appId)) {
    throw new UsageError(
      `Pass --app with letters, digits, ".", "_" or "-"${appId ? `; "${appId}" won't do` : ""}.`,
    );
  }
  const workspace = (
    flags.values.get("workspace") ?? path.basename(workspaceRoot ?? r.cwd)
  ).trim();
  const url = trimSlash(
    flags.values.get("url") ?? env[AN_VAULT_ENV.url] ?? AN_VAULT_DEFAULT_URL,
  );
  const key = generateAppKey();
  const start = await postJson<RequestStart>(r, `${url}/v1/app-requests`, {
    appId,
    workspace,
    publicKey: key.publicKeyB64,
    ...(connected ? { workspaceId: connected.workspaceId } : {}),
  });
  const fingerprint = publicKeyFingerprint(key.publicKeyB64);
  if (start.fingerprint !== fingerprint) {
    throw new Error(
      "AN Vault echoed a different key fingerprint than the key sent. Nothing was written.",
    );
  }
  const link =
    start.verificationUri ??
    `${url}/#/approve?code=${encodeURIComponent(start.userCode)}`;
  r.out("");
  if (connected) {
    r.out(`  Re-enrolling ${appId} in workspace ${workspace}`);
  } else {
    r.out(`  Connecting ${appId} in workspace ${workspace} to AN Vault`);
    r.out(
      `  If ${workspace} already has ${appId}, approving replaces its key and the old key stops working.`,
    );
  }
  r.out("");
  r.out(`  Code:         ${start.userCode}`);
  r.out(`  Fingerprint:  ${fingerprint}`);
  r.out(`  Approve at:   ${link}`);
  r.out("");
  r.out("  Check that the page shows this code and fingerprint, then approve.");
  if (!flags.switches.has("no-open")) r.openBrowser(link);

  const result = await pollUntilDecided(r, url, start);
  if (result.status !== "approved") {
    throw new Error(pollFailure(result));
  }
  if (
    result.appId !== appId ||
    (connected && result.workspaceId !== connected.workspaceId)
  ) {
    throw new Error(
      `AN Vault approved ${result.appId} in ${result.workspaceId}, not ${appId}${connected ? ` in ${connected.workspaceId}` : ""}. Nothing was written.`,
    );
  }

  await withFileLock(
    stateFile(r.cwd),
    async () => {
      writeConnection(
        r.cwd,
        appEnv,
        {
          workspaceId: result.workspaceId,
          appId: result.appId,
          appKey: key.privateKeyB64,
          enrollmentCode: result.enrollmentCode,
        },
        { [AN_VAULT_ENV.url]: url === AN_VAULT_DEFAULT_URL ? undefined : url },
      );
      writeState(r.cwd, {});
    },
    STATE_LOCK,
  );
  r.out("");
  r.out(
    `  Approved. Wrote ${result.appId}'s ids, key and an enrollment code to ${path.basename(file)}.`,
  );

  if (new Date(result.activatesAt) > r.now()) {
    r.out(
      `  It activates ${result.activatesAt}, unless an owner approves it sooner under Pending changes.`,
    );
    r.out(
      `  Run \`agent-native vault status\` after that to enroll; the code expires ${result.enrollmentCodeExpiresAt}.`,
    );
    return;
  }
  await session(r);
  r.out("  Enrolled. Try `agent-native vault set HELLO world`.");
}

function pollFailure(
  result: Exclude<PollResult, { status: "approved" }>,
): string {
  switch (result.status) {
    case "denied":
      return "The request was denied, or its app was blocked or revoked. Nothing was written.";
    case "expired":
      return "The request expired before it was approved. Run connect again.";
    case "delivered":
      return "This request's code was already redeemed. Run connect again.";
    case "exhausted":
      return `This request handed out all its codes; re-enroll ${result.appId} with \`agent-native vault connect --reenroll\`.`;
    case "pending":
      return "The request is still pending.";
  }
}

async function pollUntilDecided(
  r: Resolved,
  url: string,
  start: RequestStart,
): Promise<PollResult> {
  const deadline = new Date(start.expiresAt).getTime();
  let interval = POLL_INTERVAL_MS;
  for (;;) {
    await r.sleep(interval);
    let result: PollResult;
    try {
      result = await postJson<PollResult>(r, `${url}/v1/app-requests/poll`, {
        requestId: start.requestId,
        pollSecret: start.pollSecret,
      });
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
  client: AppClient;
  accessToken: string;
  workspaceId: string;
  appId: string;
  tokens: AppTokens;
}

function session(r: Resolved): Promise<Session> {
  return withFileLock(stateFile(r.cwd), () => openSession(r), STATE_LOCK);
}

async function openSession(r: Resolved): Promise<Session> {
  const appEnv = readAppEnv(r.cwd);
  const { values: env, names, connection, file } = appEnv;
  const { workspaceId, appId, appKey: privateKeyB64 } = connection;
  if (!workspaceId || !appId || !privateKeyB64) {
    throw new Error(
      `No AN Vault app in ${path.basename(file)}. Run \`agent-native vault connect\`.`,
    );
  }
  const publicKey = publicKeyOf(privateKeyB64);
  const client = new AppClient(
    {
      url: trimSlash(env[AN_VAULT_ENV.url] ?? AN_VAULT_DEFAULT_URL),
      workspaceId,
      appId,
      privateKeyB64,
    },
    { fetchImpl: r.fetchImpl, now: r.now },
  );
  const state = readState(r.cwd) ?? {};
  const current =
    state.workspaceId === workspaceId &&
    state.appId === appId &&
    state.publicKey === publicKey
      ? (state as TokenState)
      : undefined;

  let tokens: AppTokens;
  if (!current) {
    const code = connection.enrollmentCode;
    if (!code) {
      throw new Error(
        `No tokens for this app key and no ${names.enrollmentCode} to enroll with. ` +
          "Run `agent-native vault connect --reenroll`.",
      );
    }
    tokens = await client.enroll(code);
    writeState(r.cwd, { workspaceId, appId, publicKey, ...pickTokens(tokens) });
    writeConnection(r.cwd, appEnv, {
      ...connection,
      enrollmentCode: undefined,
    });
  } else if (
    new Date(current.accessTokenExpiresAt).getTime() - REFRESH_MARGIN_MS <=
    r.now().getTime()
  ) {
    tokens = await client.refresh(current.refreshToken);
    writeState(r.cwd, { workspaceId, appId, publicKey, ...pickTokens(tokens) });
  } else {
    tokens = current;
  }
  return {
    client,
    accessToken: tokens.accessToken,
    workspaceId,
    appId,
    tokens,
  };
}

function pickTokens(tokens: AppTokens): AppTokens {
  return {
    accessToken: tokens.accessToken,
    accessTokenExpiresAt: tokens.accessTokenExpiresAt,
    refreshToken: tokens.refreshToken,
    refreshTokenExpiresAt: tokens.refreshTokenExpiresAt,
  };
}

async function status(r: Resolved): Promise<void> {
  const s = await session(r);
  r.out(`  App:             ${s.appId}`);
  r.out(`  Workspace:       ${s.workspaceId}`);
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
  const org = flags.values.get("org") ?? "default";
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
