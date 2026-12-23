import { AsyncLocalStorage } from "node:async_hooks";
import path from "path";

import { isConnectionError, isRetryableConnectionError } from "./errors.js";
export { isConnectionError, isTransientDatabaseError } from "./errors.js";

import {
  runOutsideActionInvocation,
  throwIfCurrentActionAborted,
  withoutWriteObservation,
} from "../action-frame.js";
import { getAppConfig } from "../app-config/index.js";
import { getAsyncLocalStorageCtor } from "../shared/optional-node-builtins.js";
import { loadOptionalPeer } from "../shared/optional-peer.js";
import { DEPLOY_SETTINGS_REQUIRED_CODE } from "../shared/runtime-config.js";
import { isEmbeddedRuntimeAuthorized } from "./embedded-runtime.js";
import { releaseOwnedSchemaRuntime } from "./migration-policy.js";
import {
  hasCloudflareRuntime,
  isHostedFunctionInvocationRuntime,
  isMigrationExecutingRuntime,
  isMigrationAuthorizedRuntime,
  isProductionServerlessFunctionRuntime,
} from "./migration-runtime.js";
import { noteSqlStatement } from "./note-sql-statement.js";
import {
  assertPoolConnectionAvailable,
  runHoldingPoolConnection,
} from "./pool-self-deadlock.js";
import {
  getOrCreateRequestDbPool,
  getRequestDbPool,
  replaceRequestDbPool,
} from "./request-pool-context.js";
import { getSqlFragmentParameterOffsets, isSqlFragment } from "./sql.js";
import type { SqlFragment } from "./sql.js";
export {
  isHostedFunctionInvocationRuntime,
  isProductionServerlessFunctionRuntime,
} from "./migration-runtime.js";
import {
  beginDatabaseOperation,
  recordDatabaseQueryResult,
  recordDatabaseRetry,
} from "./request-telemetry.js";
import {
  hasHostedInvocationMarker,
  isDeployedServerRuntime,
} from "./server-runtime.js";

const recyclingPostgresPools = new WeakSet<object>();
const loggedNeonPools = new WeakSet<object>();

export interface DbExecQuery {
  sql: string;
  args?: unknown[];
  timeoutMs?: number;
  maxAttempts?: number;
}

export type DbExecStatement = string | DbExecQuery;
export type DbExecInput = DbExecStatement | SqlFragment;

export interface DbExec {
  execute(sql: DbExecInput): Promise<{
    rows: any[];
    rowsAffected: number;
  }>;
  transaction?<T>(fn: (tx: DbExec) => Promise<T>): Promise<T>;
  atomicBatch?(
    statements: readonly DbExecStatement[],
  ): Promise<Array<{ rows: any[]; rowsAffected: number }>>;
  close?(): Promise<void>;
}

export interface DbExecConfig {
  url?: string;
}

type PgliteTransactionContext = {
  client: any;
  exec: DbExec;
};

type PgliteTransactionContexts = ReadonlyMap<string, PgliteTransactionContext>;

type PgliteTransactionStorage = {
  getStore(): PgliteTransactionContexts | undefined;
  run<T>(store: PgliteTransactionContexts, callback: () => T): T;
};

type DbClientsClosingHooks = Set<() => void>;

const PgliteTransactionStorage = getAsyncLocalStorageCtor();
const pgliteTransactionGlobal = globalThis as typeof globalThis & {
  __agentNativePgliteTransactionStorage?: PgliteTransactionStorage;
};
const pgliteTransactionStorage =
  pgliteTransactionGlobal.__agentNativePgliteTransactionStorage ??
  (PgliteTransactionStorage
    ? (pgliteTransactionGlobal.__agentNativePgliteTransactionStorage =
        new PgliteTransactionStorage<PgliteTransactionContexts>())
    : undefined);

export function getActivePgliteTransactionClient(url: string): any | undefined {
  return pgliteTransactionStorage?.getStore()?.get(pgliteClientKeyFromUrl(url))
    ?.client;
}

function getActivePgliteTransactionExec(url: string): DbExec | undefined {
  return pgliteTransactionStorage?.getStore()?.get(pgliteClientKeyFromUrl(url))
    ?.exec;
}

export function getDatabaseUrl(
  fallback = "",
  options: { explicitOnly?: boolean } = {},
): string {
  if (options.explicitOnly) return envDatabaseValue("DATABASE_URL") || fallback;
  const testUrl = getIsolatedTestDatabaseUrl();
  if (testUrl) return testUrl;
  const appName = getAppEnvPrefix();
  if (appName) {
    const prefixed = process.env[`${appName}_DATABASE_URL`];
    if (prefixed) return prefixed;
  }
  return (
    process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL || fallback
  );
}

function getConfiguredUnpooledDatabaseUrl(): string | undefined {
  return (
    getConfiguredAppDatabaseUrl("DATABASE_URL_UNPOOLED") ||
    getAppConfig().runtime.databaseUrlUnpooled
  );
}

function getConfiguredAppDatabaseUrl(
  suffix: "DATABASE_URL" | "DATABASE_URL_UNPOOLED",
): string | undefined {
  const appName = getAppEnvPrefix();
  return appName ? process.env[`${appName}_${suffix}`] : undefined;
}

function stripNeonPooler(url: string): string {
  return url.replace(/-pooler(\.[a-z0-9.-]+\.neon\.tech)/, "$1");
}

function addNeonPooler(url: string): string {
  if (isPgliteUrl(url)) return url;
  try {
    const parsed = new URL(url);
    const labels = parsed.hostname.split(".");
    if (
      parsed.hostname.endsWith(".neon.tech") &&
      labels[0]?.startsWith("ep-") &&
      !labels[0].endsWith("-pooler")
    ) {
      labels[0] = `${labels[0]}-pooler`;
      parsed.hostname = labels.join(".");
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

interface RuntimeDatabaseResolution {
  url: string;
  source: string;
}

function envDatabaseValue(key: string): string | undefined {
  const value = process.env[key]?.trim();
  return value || undefined;
}

function isUsableRuntimeDatabaseUrl(value: string): boolean {
  if (isPgliteUrl(value)) return true;
  if (!/^postgres(?:ql)?:\/\//i.test(value)) return false;
  return URL.canParse(value) && Boolean(new URL(value).hostname);
}

function usableRuntimeDatabaseValue(key: string): string | undefined {
  const value = envDatabaseValue(key);
  return value && isUsableRuntimeDatabaseUrl(value) ? value : undefined;
}

export function getIsolatedTestDatabaseUrl(): string | undefined {
  const isTestProcess =
    process.env.NODE_ENV === "test" ||
    process.env.VITEST === "true" ||
    process.env.VITEST === "1";
  const url = isTestProcess ? envDatabaseValue("DATABASE_URL") : undefined;
  return url && isPgliteUrl(url) ? url : undefined;
}

function resolveRuntimeDatabase(fallback = ""): RuntimeDatabaseResolution {
  const testUrl = getIsolatedTestDatabaseUrl();
  if (testUrl) return { url: testUrl, source: "DATABASE_URL" };
  const appName = getAppEnvPrefix();
  if (appName) {
    const appUrl = usableRuntimeDatabaseValue(`${appName}_DATABASE_URL`);
    if (appUrl) {
      return {
        url: isServerlessRuntime() ? addNeonPooler(appUrl) : appUrl,
        source: `${appName}_DATABASE_URL`,
      };
    }
  }

  const databaseUrl = usableRuntimeDatabaseValue("DATABASE_URL");
  const netlifyDatabaseUrl = usableRuntimeDatabaseValue("NETLIFY_DATABASE_URL");
  const url = databaseUrl || netlifyDatabaseUrl || fallback;
  return {
    url: isServerlessRuntime() ? addNeonPooler(url) : url,
    source: databaseUrl
      ? "DATABASE_URL"
      : netlifyDatabaseUrl
        ? "NETLIFY_DATABASE_URL"
        : "default",
  };
}

export function getRuntimeDatabaseUrl(fallback = ""): string {
  return resolveRuntimeDatabase(fallback).url;
}

export function getLocalDatabaseUrl(fallback = ""): string {
  if (isServerlessRuntime()) return getRuntimeDatabaseUrl(fallback);

  const configuredUnpooledUrl = getConfiguredUnpooledDatabaseUrl();
  const unpooledUrl =
    (configuredUnpooledUrl && isUsableRuntimeDatabaseUrl(configuredUnpooledUrl)
      ? configuredUnpooledUrl
      : undefined) ||
    usableRuntimeDatabaseValue("NETLIFY_DATABASE_URL_UNPOOLED") ||
    usableRuntimeDatabaseValue("DATABASE_URL_UNPOOLED");
  if (unpooledUrl) return stripNeonPooler(unpooledUrl);

  const testUrl = getIsolatedTestDatabaseUrl();
  return stripNeonPooler(testUrl || getRuntimeDatabaseUrl(fallback));
}

export function getRuntimeDatabaseSource(fallback = ""): string {
  return resolveRuntimeDatabase(fallback).source;
}

function getAppEnvPrefix(): string | undefined {
  const appConfig = getAppConfig().app;
  const appName = appConfig.workspaceId || appConfig.name;
  return appName?.toUpperCase().replace(/-/g, "_") || undefined;
}

export function getMigrationDatabaseUrl(): string {
  const url =
    getIsolatedTestDatabaseUrl() ||
    getConfiguredUnpooledDatabaseUrl() ||
    getDatabaseUrl();
  return stripNeonPooler(url);
}

export function isPgliteUrl(url: string): boolean {
  return url.toLowerCase().startsWith("pglite:");
}

export function pgliteDataDirFromUrl(url: string): string {
  const raw = url.slice("pglite:".length);
  const dataDir = raw.startsWith("//") ? raw.slice(2) : raw;
  if (!dataDir || dataDir === "/") return "./data/pglite";
  if (
    dataDir === "memory" ||
    dataDir === "memory:" ||
    dataDir === "/memory" ||
    dataDir === "/memory:" ||
    dataDir === ":memory:" ||
    dataDir === "/:memory:" ||
    dataDir === "memory://"
  ) {
    return "memory://";
  }
  return dataDir;
}

export function pgliteRuntimeDataDir(dataDir: string): string {
  if (dataDir === "memory://") return dataDir;
  if (!isServerlessRuntime() || path.isAbsolute(dataDir)) return dataDir;

  const safeParts = dataDir
    .split(/[\\/]+/)
    .filter((part) => part && part !== "." && part !== "..");
  const safeRelative =
    safeParts.length > 0
      ? path.join(...safeParts)
      : path.join("data", "pglite");
  return path.join("/tmp", safeRelative);
}

export function pgliteClientKeyFromUrl(url: string): string {
  return pgliteClientKey(pgliteRuntimeDataDir(pgliteDataDirFromUrl(url)));
}

async function preparePgliteDataDir(dataDir: string): Promise<string> {
  const runtimeDataDir = pgliteRuntimeDataDir(dataDir);
  if (runtimeDataDir === "memory://") return runtimeDataDir;

  try {
    const fs = await import("fs");
    fs.mkdirSync(runtimeDataDir, { recursive: true });
  } catch {
    // Edge runtimes may not expose fs. PGlite will surface any real open error.
  }
  return runtimeDataDir;
}

async function importOptionalModule(specifier: string): Promise<any> {
  return import(/* @vite-ignore */ specifier);
}

/**
 * Registers PGlite extensions (for example `pg_textsearch` from
 * `@electric-sql/pglite-pg_textsearch`) that Core passes to `PGlite.create()`.
 * PGlite only accepts extensions at client creation, so call this before the
 * first database access, at module load of a file every entry point imports.
 * Throws once any PGlite client has been created. `CREATE EXTENSION` stays in
 * the app's migrations; remote PostgreSQL connections ignore this.
 */
export function configurePgliteExtensions(
  extensions: Record<string, unknown>,
): void {
  if (pgliteProcess.__agentNativePgliteClientCreated) {
    throw new Error(
      "configurePgliteExtensions: a PGlite client already exists. Register " +
        "extensions before the first database access.",
    );
  }
  pgliteProcess.__agentNativePgliteExtensions = {
    ...pgliteProcess.__agentNativePgliteExtensions,
    ...extensions,
  };
}

export async function loadPglitePackage(): Promise<{ PGlite: any }> {
  const packageName = "@electric-sql/pglite";
  return loadOptionalPeer(packageName, () => importOptionalModule(packageName));
}

export async function loadPgliteDrizzle(): Promise<{
  PGlite: any;
  drizzle: any;
}> {
  const drizzlePackage = "drizzle-orm/pglite";
  const { PGlite } = await loadPglitePackage();
  const drizzleMod = await importOptionalModule(drizzlePackage);
  return {
    PGlite,
    drizzle: drizzleMod.drizzle,
  };
}

type PgliteClientRegistry = Map<string, Promise<any>>;
type PglitePendingClientClose = { client: any };
type PglitePendingClientCloseRegistry = Map<string, PglitePendingClientClose>;
type PgliteProcessLock = {
  fd: number;
  fs: typeof import("fs");
  path: string;
  contents: string;
  token: string;
};
type PgliteProcessLockRegistry = Map<string, PgliteProcessLock>;
type PgliteClientOperationDrain = {
  active: number;
  waiters: Set<() => void>;
};

const pgliteProcess = process as NodeJS.Process & {
  __agentNativePgliteClients?: PgliteClientRegistry;
  __agentNativePgliteClientsPendingClose?: PglitePendingClientCloseRegistry;
  __agentNativePgliteProcessLocks?: PgliteProcessLockRegistry;
  __agentNativePgliteClientOperationDrain?: PgliteClientOperationDrain;
  __agentNativePgliteProcessExitCleanupRegistered?: boolean;
  __agentNativePgliteLockProbeAnswerer?: boolean;
  __agentNativePgliteClientShutdownRequested?: boolean;
  __agentNativePgliteClientGeneration?: number;
  __agentNativePgliteExtensions?: Record<string, unknown>;
  __agentNativePgliteClientCreated?: boolean;
  __agentNativePgliteClientReadyGenerations?: Map<string, number>;
  __agentNativeDbClientsClosingHooks?: DbClientsClosingHooks;
};
const _pgliteClients = (pgliteProcess.__agentNativePgliteClients ??= new Map<
  string,
  Promise<any>
>());
const _pgliteClientsPendingClose =
  (pgliteProcess.__agentNativePgliteClientsPendingClose ??= new Map<
    string,
    PglitePendingClientClose
  >());
const _pgliteClientReadyGenerations =
  (pgliteProcess.__agentNativePgliteClientReadyGenerations ??= new Map<
    string,
    number
  >());
const _pgliteProcessLocks = (pgliteProcess.__agentNativePgliteProcessLocks ??=
  new Map<string, PgliteProcessLock>());
const _pgliteClientOperationDrain =
  (pgliteProcess.__agentNativePgliteClientOperationDrain ??= {
    active: 0,
    waiters: new Set(),
  });
const _dbClientsClosingHooks =
  (pgliteProcess.__agentNativeDbClientsClosingHooks ??= new Set<() => void>());

export function onDbClientsClosing(hook: () => void): void {
  _dbClientsClosingHooks.add(hook);
}

export function beginPgliteClientShutdown(): void {
  if (!pgliteProcess.__agentNativePgliteClientShutdownRequested) {
    pgliteProcess.__agentNativePgliteClientGeneration =
      (pgliteProcess.__agentNativePgliteClientGeneration ?? 0) + 1;
  }
  pgliteProcess.__agentNativePgliteClientShutdownRequested = true;
}

export function resumePgliteClientAccess(): void {
  pgliteProcess.__agentNativePgliteClientShutdownRequested = false;
}

function pgliteServiceUnavailableError(
  message: string,
  cause?: unknown,
): Error & { statusCode: number; statusMessage: string } {
  const error = new Error(
    message,
    cause === undefined ? undefined : { cause },
  ) as Error & { statusCode: number; statusMessage: string };
  error.statusCode = 503;
  error.statusMessage = "Service Unavailable";
  return error;
}

function assertPgliteClientAccessOpen(): void {
  if (!pgliteProcess.__agentNativePgliteClientShutdownRequested) return;
  throw pgliteServiceUnavailableError(
    "PGlite access is paused while the development server restarts.",
  );
}

function assertPgliteClientGeneration(generation: number): void {
  assertPgliteClientAccessOpen();
  if ((pgliteProcess.__agentNativePgliteClientGeneration ?? 0) === generation) {
    return;
  }
  throw pgliteServiceUnavailableError(
    "PGlite initialization was interrupted while the development server restarted.",
  );
}

export function waitForPgliteClientOperations(): Promise<void> {
  if (_pgliteClientOperationDrain.active === 0) return Promise.resolve();
  return new Promise((resolve) =>
    _pgliteClientOperationDrain.waiters.add(resolve),
  );
}

function finishPgliteClientOperation(): void {
  _pgliteClientOperationDrain.active--;
  if (_pgliteClientOperationDrain.active !== 0) return;
  for (const resolve of _pgliteClientOperationDrain.waiters) resolve();
  _pgliteClientOperationDrain.waiters.clear();
}

const PGLITE_PROTOCOL_METHODS = new Set([
  "execProtocol",
  "execProtocolRaw",
  "execProtocolRawStream",
]);

/**
 * Counts a statement PGlite is about to run, from its text. The wire-protocol
 * methods carry none, so they count as writes. `transaction` hands its callback
 * a handle that is observed the same way.
 */
function observePgliteCall(
  method: string | symbol,
  args: unknown[],
): unknown[] {
  if (method === "query" || method === "exec") {
    noteSqlStatement(args[0]);
  } else if (method === "sql") {
    noteSqlStatement(Array.isArray(args[0]) ? args[0].join("$1") : undefined);
  } else if (
    typeof method === "string" &&
    PGLITE_PROTOCOL_METHODS.has(method)
  ) {
    noteSqlStatement(undefined);
  } else if (method === "transaction" && typeof args[0] === "function") {
    const callback = args[0] as (tx: unknown) => unknown;
    return [
      (tx: object) => callback(observePgliteTransaction(tx)),
      ...args.slice(1),
    ];
  }
  return args;
}

function observePgliteTransaction<T extends object>(tx: T): T {
  return new Proxy(tx, {
    get(target, property) {
      const member = Reflect.get(target, property, target);
      if (typeof member !== "function") return member;
      return (...args: unknown[]) => {
        throwIfCurrentActionAborted();
        return Reflect.apply(member, target, observePgliteCall(property, args));
      };
    },
  });
}

function guardPgliteClientAccess(client: any): any {
  return new Proxy(client, {
    get(target, property) {
      const method = Reflect.get(target, property, target);
      if (typeof method !== "function") return method;
      if (property === "close") return method.bind(target);
      return (...args: unknown[]) => {
        throwIfCurrentActionAborted();
        assertPgliteClientAccessOpen();
        const observed = observePgliteCall(property, args);
        _pgliteClientOperationDrain.active++;
        try {
          const result: unknown = Reflect.apply(method, target, observed);
          if (
            result !== null &&
            (typeof result === "object" || typeof result === "function") &&
            typeof (result as { then?: unknown }).then === "function"
          ) {
            return Promise.resolve(result).finally(finishPgliteClientOperation);
          }
          finishPgliteClientOperation();
          return result;
        } catch (error) {
          finishPgliteClientOperation();
          throw error;
        }
      };
    },
  });
}

function notifyDbClientsClosing(): void {
  const hooks = [..._dbClientsClosingHooks];
  _dbClientsClosingHooks.clear();
  for (const hook of hooks) {
    try {
      hook();
    } catch (error) {
      console.warn("[db] client cache cleanup failed:", error);
    }
  }
}

function pgliteClientKey(dataDir: string): string {
  return dataDir === "memory://" ? dataDir : path.resolve(dataDir);
}

export function pgliteProcessLockPath(dataDir: string): string {
  return `${pgliteClientKey(dataDir)}.agent-native-pglite.lock`;
}

export function isProcessAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException | undefined)?.code === "EPERM";
  }
}

export function readPgliteProcessLockOwner(
  fs: typeof import("fs"),
  lockPath: string,
  dataDir: string,
): { pid: number; token: string } {
  let raw: string;
  try {
    raw = fs.readFileSync(lockPath, "utf8");
  } catch (error) {
    throw new Error(
      `PGlite database directory "${dataDir}" has an unreadable process lock at "${lockPath}". ` +
        "Confirm no local process owns it before removing the lock.",
      { cause: error },
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new Error(
      `PGlite database directory "${dataDir}" has an invalid process lock at "${lockPath}". ` +
        "Confirm no local process owns it before removing the lock.",
      { cause: error },
    );
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    !Number.isInteger((parsed as { pid?: unknown }).pid) ||
    typeof (parsed as { token?: unknown }).token !== "string"
  ) {
    throw new Error(
      `PGlite database directory "${dataDir}" has an invalid process lock at "${lockPath}". ` +
        "Confirm no local process owns it before removing the lock.",
    );
  }
  return parsed as { pid: number; token: string };
}

function releasePgliteProcessLock(lock: PgliteProcessLock): void {
  try {
    lock.fs.closeSync(lock.fd);
  } catch (error) {
    if ((error as NodeJS.ErrnoException | undefined)?.code !== "EBADF") {
      console.warn(
        "[db/pglite] process lock descriptor cleanup failed:",
        error,
      );
    }
  }
  try {
    if (lock.fs.readFileSync(lock.path, "utf8") === lock.contents) {
      lock.fs.unlinkSync(lock.path);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException | undefined)?.code !== "ENOENT") {
      console.warn("[db/pglite] process lock cleanup failed:", error);
    }
  }
}

function registerPgliteProcessExitCleanup(): void {
  if (pgliteProcess.__agentNativePgliteProcessExitCleanupRegistered) return;
  pgliteProcess.__agentNativePgliteProcessExitCleanupRegistered = true;
  process.once("exit", () => {
    for (const lock of _pgliteProcessLocks.values()) {
      releasePgliteProcessLock(lock);
    }
    _pgliteProcessLocks.clear();
  });
}

const PGLITE_LOCK_PROBE_CHANNEL = "agent-native-pglite-process-locks";
const PGLITE_LOCK_PROBE_TIMEOUT_MS = 1_000;

async function answerPgliteLockProbes(): Promise<void> {
  if (pgliteProcess.__agentNativePgliteLockProbeAnswerer) return;
  pgliteProcess.__agentNativePgliteLockProbeAnswerer = true;
  const { BroadcastChannel } = await import("node:worker_threads");
  const channel = new BroadcastChannel(PGLITE_LOCK_PROBE_CHANNEL);
  channel.unref();
  channel.onmessage = (event) => {
    const probe = (event as { data?: { probe?: unknown } }).data?.probe;
    for (const lock of _pgliteProcessLocks.values()) {
      if (lock.token === probe) channel.postMessage({ held: probe });
    }
  };
}

async function isPgliteLockHeldByLiveThread(token: string): Promise<boolean> {
  const { BroadcastChannel } = await import("node:worker_threads");
  const channel = new BroadcastChannel(PGLITE_LOCK_PROBE_CHANNEL);
  try {
    return await new Promise<boolean>((resolve) => {
      const timer = setTimeout(
        () => resolve(false),
        PGLITE_LOCK_PROBE_TIMEOUT_MS,
      );
      channel.onmessage = (event) => {
        if ((event as { data?: { held?: unknown } }).data?.held !== token) {
          return;
        }
        clearTimeout(timer);
        resolve(true);
      };
      channel.postMessage({ probe: token });
    });
  } finally {
    channel.close();
  }
}

async function acquirePgliteProcessLock(
  dataDir: string,
): Promise<PgliteProcessLock | undefined> {
  if (dataDir === "memory://") return undefined;

  let fs: typeof import("fs");
  try {
    fs = await import("fs");
  } catch (error) {
    throw new Error(
      "PGlite persistent database access requires filesystem support.",
      { cause: error },
    );
  }

  const clientKey = pgliteClientKey(dataDir);
  const existing = _pgliteProcessLocks.get(clientKey);
  if (existing) return existing;

  const lockPath = pgliteProcessLockPath(dataDir);
  const token = `${process.pid}:${Date.now()}:${Math.random()}`;
  const contents = JSON.stringify({ pid: process.pid, token });

  await answerPgliteLockProbes();
  for (let attempt = 0; attempt < 2; attempt++) {
    let fd: number | undefined;
    try {
      fd = fs.openSync(lockPath, "wx", 0o600);
      fs.writeFileSync(fd, contents, "utf8");
      const lock = { fd, fs, path: lockPath, contents, token };
      _pgliteProcessLocks.set(clientKey, lock);
      registerPgliteProcessExitCleanup();
      return lock;
    } catch (error) {
      if (fd !== undefined) {
        try {
          fs.closeSync(fd);
        } catch (cleanupError) {
          console.warn(
            "[db/pglite] process lock descriptor cleanup failed:",
            cleanupError,
          );
        }
        try {
          fs.unlinkSync(lockPath);
        } catch (cleanupError) {
          console.warn(
            "[db/pglite] process lock file cleanup failed:",
            cleanupError,
          );
        }
      }

      if ((error as NodeJS.ErrnoException | undefined)?.code !== "EEXIST") {
        throw error;
      }

      const owner = readPgliteProcessLockOwner(fs, lockPath, dataDir);
      if (
        owner.pid === process.pid
          ? await isPgliteLockHeldByLiveThread(owner.token)
          : isProcessAlive(owner.pid)
      ) {
        throw new Error(
          `PGlite database directory "${dataDir}" is already owned by process ${owner.pid}. ` +
            `Close \`pnpm dev\` first if it is running; otherwise stop process ${owner.pid} before opening this directory from another process.`,
        );
      }
      if (owner.pid === process.pid) {
        try {
          if (
            readPgliteProcessLockOwner(fs, lockPath, dataDir).token !==
            owner.token
          ) {
            continue;
          }
        } catch (error) {
          if (!fs.existsSync(lockPath)) continue;
          throw error;
        }
      }
      fs.unlinkSync(lockPath);
    }
  }

  throw new Error(
    `Could not acquire the PGlite process lock for database directory "${dataDir}".`,
  );
}

export async function getPgliteClient(url: string): Promise<any> {
  assertPgliteClientAccessOpen();
  if (_dbExecClosePromise) await _dbExecClosePromise;
  const generation = pgliteProcess.__agentNativePgliteClientGeneration ?? 0;
  assertPgliteClientGeneration(generation);
  const dataDir = await preparePgliteDataDir(pgliteDataDirFromUrl(url));
  assertPgliteClientGeneration(generation);
  const clientKey = pgliteClientKey(dataDir);
  if (_pgliteClientsPendingClose.has(clientKey)) {
    throw pgliteServiceUnavailableError(
      `PGlite client for "${dataDir}" could not close during the previous database lifecycle. Retry database cleanup before reopening it.`,
    );
  }
  let ready = _pgliteClients.get(clientKey);
  if (ready && _pgliteClientReadyGenerations.get(clientKey) !== generation) {
    throw pgliteServiceUnavailableError(
      `PGlite client initialization for "${dataDir}" belongs to an earlier database lifecycle.`,
    );
  }
  if (!ready) {
    ready = (async () => {
      const lock = await acquirePgliteProcessLock(dataDir);
      let retainLockForPendingClose = false;
      try {
        assertPgliteClientGeneration(generation);
        const { PGlite } = await loadPglitePackage();
        assertPgliteClientGeneration(generation);
        const extensions = pgliteProcess.__agentNativePgliteExtensions;
        pgliteProcess.__agentNativePgliteClientCreated = true;
        const client = extensions
          ? await PGlite.create(clientKey, { extensions })
          : await PGlite.create(clientKey);
        try {
          assertPgliteClientGeneration(generation);
        } catch (error) {
          try {
            await client.close();
          } catch (closeError) {
            _pgliteClientsPendingClose.set(clientKey, { client });
            retainLockForPendingClose = true;
            const aggregateError = new AggregateError(
              [error, closeError],
              `PGlite client for "${dataDir}" could not close after its initialization was interrupted.`,
            );
            throw pgliteServiceUnavailableError(
              aggregateError.message,
              aggregateError,
            );
          }
          throw error;
        }
        return guardPgliteClientAccess(client);
      } catch (error) {
        if (lock && !retainLockForPendingClose) {
          _pgliteProcessLocks.delete(clientKey);
          releasePgliteProcessLock(lock);
        }
        throw error;
      }
    })();
    _pgliteClients.set(clientKey, ready);
    _pgliteClientReadyGenerations.set(clientKey, generation);
    ready.catch(() => {
      if (_pgliteClients.get(clientKey) === ready) {
        _pgliteClients.delete(clientKey);
        _pgliteClientReadyGenerations.delete(clientKey);
      }
    });
  }
  assertPgliteClientGeneration(generation);
  return ready;
}

export async function closePgliteClients(): Promise<void> {
  const clients = [..._pgliteClients.entries()];
  _pgliteClients.clear();
  _pgliteClientReadyGenerations.clear();
  for (const [clientKey, pending] of _pgliteClientsPendingClose) {
    if (!clients.some(([key]) => key === clientKey)) {
      clients.push([clientKey, Promise.resolve(pending.client)]);
    }
  }
  const results = await Promise.allSettled(
    clients.map(async ([clientKey, ready]) => {
      let client: any;
      try {
        client = await ready;
      } catch (error) {
        const pending = _pgliteClientsPendingClose.get(clientKey);
        if (!pending) return;
        client = pending.client;
      }
      try {
        await client.close();
      } catch (error) {
        _pgliteClientsPendingClose.set(clientKey, { client });
        throw error;
      }
      _pgliteClientsPendingClose.delete(clientKey);
      const lock = _pgliteProcessLocks.get(clientKey);
      if (lock) {
        _pgliteProcessLocks.delete(clientKey);
        releasePgliteProcessLock(lock);
      }
    }),
  );
  const failures = results.flatMap((result) =>
    result.status === "rejected" ? [result.reason] : [],
  );
  if (failures.length > 0) {
    throw new AggregateError(
      failures,
      "One or more PGlite clients could not close; their process locks remain held.",
    );
  }
}

// ---------------------------------------------------------------------------
// Safe JSON column parsing
// ---------------------------------------------------------------------------

/**
 * Parse a JSON-serialized column value defensively. A malformed row — from a
 * hand-edit, dirty migration, or a misbehaving agent that wrote raw SQL —
 * must not break an entire list endpoint. Callers supply a fallback for the
 * malformed path; null/undefined values also fall back.
 */
export function safeJsonParse<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  try {
    return JSON.parse(String(value)) as T;
  } catch {
    return fallback;
  }
}

export { retryOnDdlRace } from "./runtime-facts.js";

/**
 * Whether a write failed on a unique or primary key constraint. Drizzle wraps
 * a failed query in `DrizzleQueryError` with the driver's error as `cause`, so
 * a few levels of `cause` are checked too.
 */
export function isUniqueViolation(e: any): boolean {
  for (let depth = 0; depth < 4 && e; depth += 1, e = e?.cause) {
    if (e?.code === "23505") return true;
    const msg = String(e?.message ?? "").toLowerCase();
    if (
      msg.includes("unique constraint") ||
      msg.includes("primary key constraint") ||
      msg.includes("duplicate key")
    ) {
      return true;
    }
  }
  return false;
}

export function isLocalDatabase(): boolean {
  return isPgliteUrl(getRuntimeDatabaseUrl("pglite:./data/pglite"));
}

export function toPostgresParams(
  sql: string,
  parameterOffsets?: readonly number[],
): string {
  const expectedMarkers =
    parameterOffsets === undefined ? undefined : new Set<number>();
  for (const offset of parameterOffsets ?? []) {
    if (
      !Number.isInteger(offset) ||
      offset < 0 ||
      offset >= sql.length ||
      sql[offset] !== "?" ||
      expectedMarkers?.has(offset)
    ) {
      throw new TypeError(
        "SQL fragment has invalid parameter marker metadata.",
      );
    }
    expectedMarkers?.add(offset);
  }

  let out = "";
  let param = 0;
  let i = 0;
  const convertedMarkers = new Set<number>();
  let mode:
    | "normal"
    | "single"
    | "escape-single"
    | "double"
    | "line-comment"
    | "block-comment"
    | "dollar" = "normal";
  let dollarTag = "";

  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];

    if (mode === "line-comment") {
      out += ch;
      i++;
      if (ch === "\n") mode = "normal";
      continue;
    }

    if (mode === "block-comment") {
      out += ch;
      if (ch === "*" && next === "/") {
        out += next;
        i += 2;
        mode = "normal";
        continue;
      }
      i++;
      continue;
    }

    if (mode === "single" || mode === "escape-single") {
      out += ch;
      if (mode === "escape-single" && ch === "\\" && i + 1 < sql.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'" && next === "'") {
        out += next;
        i += 2;
        continue;
      }
      if (ch === "'") mode = "normal";
      i++;
      continue;
    }

    if (mode === "double") {
      out += ch;
      if (ch === '"' && next === '"') {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') mode = "normal";
      i++;
      continue;
    }

    if (mode === "dollar") {
      if (dollarTag && sql.startsWith(dollarTag, i)) {
        out += dollarTag;
        i += dollarTag.length;
        mode = "normal";
        dollarTag = "";
        continue;
      }
      out += ch;
      i++;
      continue;
    }

    if (ch === "-" && next === "-") {
      out += ch + next;
      i += 2;
      mode = "line-comment";
      continue;
    }
    if (ch === "/" && next === "*") {
      out += ch + next;
      i += 2;
      mode = "block-comment";
      continue;
    }
    if (ch === "'") {
      out += ch;
      i++;
      const prefix = sql[i - 2];
      const previous = sql.charAt(i - 3);
      mode =
        (prefix === "E" || prefix === "e") && !/[A-Za-z0-9_$]/.test(previous)
          ? "escape-single"
          : "single";
      continue;
    }
    if (ch === '"') {
      out += ch;
      i++;
      mode = "double";
      continue;
    }
    if (ch === "$") {
      const match = /^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/.exec(sql.slice(i));
      const previous = sql.charAt(i - 1);
      if (match && !/[A-Za-z0-9_$]/.test(previous)) {
        dollarTag = match[0];
        out += dollarTag;
        i += dollarTag.length;
        mode = "dollar";
        continue;
      }
    }
    if (
      ch === "?" &&
      (expectedMarkers === undefined || expectedMarkers.has(i))
    ) {
      out += `$${++param}`;
      convertedMarkers.add(i);
      i++;
      continue;
    }

    out += ch;
    i++;
  }

  if (
    expectedMarkers !== undefined &&
    convertedMarkers.size !== expectedMarkers.size
  ) {
    throw new TypeError(
      "SQL fragment bind marker appears inside a SQL literal.",
    );
  }

  return out;
}

// raw-sql-ok: unwrap fragments at the database adapter boundary.
function sqlAndArgs(sql: DbExecInput): {
  rawSql: string;
  args: unknown[];
} {
  return typeof sql === "string"
    ? { rawSql: sql, args: [] }
    : { rawSql: sql.sql, args: [...(sql.args ?? [])] }; // raw-sql-ok: preserve the legacy execute shape while unwrapping a typed fragment.
}

function postgresSqlForStatement(
  statement: DbExecInput,
  rawSql: string,
): string {
  return isSqlFragment(statement)
    ? toPostgresParams(rawSql, getSqlFragmentParameterOffsets(statement))
    : toPostgresParams(rawSql);
}

const POSTGRES_STATEMENT_TIMEOUT_HEADROOM_MS = 250;
const POSTGRES_STATEMENT_TIMEOUT_RESET_MS = 5_000;
const POSTGRES_MAX_INT = 2_147_483_647;

export function hasExplicitDbTimeout(statement: DbExecInput): boolean {
  if (typeof statement === "string" || !("timeoutMs" in statement)) {
    return false;
  }
  const timeoutMs = Number(statement.timeoutMs);
  return Number.isFinite(timeoutMs) && timeoutMs > 0;
}

export function postgresStatementTimeoutMs(clientTimeoutMs: number): number {
  const safeTimeoutMs = Math.max(
    1,
    Math.min(POSTGRES_MAX_INT, Math.floor(clientTimeoutMs)),
  );
  const headroomMs = Math.min(
    POSTGRES_STATEMENT_TIMEOUT_HEADROOM_MS,
    Math.max(1, Math.floor(safeTimeoutMs * 0.1)),
  );
  return Math.max(1, safeTimeoutMs - headroomMs);
}

// The CTE is materialized so the previous value is read before set_config
// replaces it; inlined, both calls share one projection with no order. A
// stricter cap the transaction already holds is kept; 0 means none.
const BOUND_STATEMENT_TIMEOUT_SQL = `WITH previous AS MATERIALIZED (
    SELECT current_setting('statement_timeout') AS value,
           setting::bigint AS ms
    FROM pg_settings
    WHERE name = 'statement_timeout'
  )
  SELECT value AS previous, ms AS previous_ms,
         set_config(
           'statement_timeout',
           CASE WHEN ms > 0 AND ms <= CAST(? AS BIGINT) THEN value ELSE ? END,
           true
         )
  FROM previous
  LIMIT 1`;
const SET_STATEMENT_TIMEOUT_SQL =
  "SELECT set_config('statement_timeout', ?, true)";

/**
 * Runs one budgeted statement inside a transaction under a server-side
 * timeout. A client-side timeout only abandons the promise, so without it the
 * statement keeps its row locks and its connection. The transaction's previous
 * setting must also be restored after a local timeout. The server may have
 * applied SET even if the driver has yet to acknowledge it.
 */
async function withTransactionStatementTimeout<T>(
  runSetting: (
    setting: DbExecQuery,
    timeoutMs: number,
  ) => Promise<readonly unknown[]>,
  timeoutMs: number,
  statement: (remainingMs: number) => Promise<T>,
  invalidate: (error: unknown) => void,
): Promise<T> {
  const startedAt = Date.now();
  const remainingMs = () => timeoutMs - (Date.now() - startedAt);
  const applied = postgresStatementTimeoutMs(timeoutMs);
  const bound = await runSetting(
    { sql: BOUND_STATEMENT_TIMEOUT_SQL, args: [applied, `${applied}ms`] },
    Math.max(1, remainingMs()),
  ).catch((error: unknown) => {
    // The first SET may have applied, but its previous value is unknown.
    invalidate(error);
    throw error;
  });
  const row = bound[0] as
    | { previous?: unknown; previous_ms?: unknown }
    | undefined;
  const previous = row?.previous;
  const previousMs = Number(row?.previous_ms);
  if (typeof previous !== "string" || !Number.isFinite(previousMs)) {
    const error = new Error(
      "Could not read the transaction's statement_timeout before bounding a statement",
    );
    invalidate(error);
    throw error;
  }
  let installed =
    previousMs > 0 && previousMs <= applied ? previousMs : applied;
  const restoreTimeout = () =>
    runOutsideActionInvocation(() =>
      runSetting(
        { sql: SET_STATEMENT_TIMEOUT_SQL, args: [previous] },
        POSTGRES_STATEMENT_TIMEOUT_RESET_MS,
      ),
    );
  let outcome: { result: T } | { error: unknown };
  let statementStarted = false;
  try {
    const firstSetupElapsedMs = Date.now() - startedAt;
    const afterFirstSetupMs = timeoutMs - firstSetupElapsedMs;
    if (
      afterFirstSetupMs > 1 &&
      installed > postgresStatementTimeoutMs(afterFirstSetupMs)
    ) {
      const serverCap = postgresStatementTimeoutMs(afterFirstSetupMs);
      installed = Math.min(
        installed,
        serverCap,
        Math.max(
          Math.floor(afterFirstSetupMs / 2),
          serverCap - Math.max(50, Math.ceil(firstSetupElapsedMs * 1.25)),
        ),
      );
      await runSetting(
        { sql: SET_STATEMENT_TIMEOUT_SQL, args: [`${installed}ms`] },
        afterFirstSetupMs,
      );
    }
    const remaining = remainingMs();
    if (
      remaining <= 1 ||
      installed <= 0 ||
      installed > postgresStatementTimeoutMs(remaining)
    ) {
      throw Object.assign(
        new Error(
          `The ${timeoutMs}ms statement budget ran out while setting its server timeout`,
        ),
        { code: "STATEMENT_BUDGET_EXHAUSTED" },
      );
    }
    statementStarted = true;
    outcome = { result: await statement(remaining) };
  } catch (error) {
    let aborted = false;
    try {
      throwIfCurrentActionAborted();
    } catch (abortError) {
      aborted = abortError === error;
    }
    // PostgreSQL errors abort the transaction. Local timeouts and action
    // cancellation can leave it live, as can a failure during setup.
    if (statementStarted && !aborted && !(error instanceof DbTimeoutError))
      throw error;
    outcome = { error };
  }
  // Both drivers queue this on the same transaction connection. Wait for
  // its acknowledgement before letting a caller catch and reuse the handle.
  try {
    await restoreTimeout();
  } catch (error) {
    invalidate(error);
    if ("result" in outcome) throw error;
  }
  if ("error" in outcome) throw outcome.error;
  return outcome.result;
}

function transactionExec(
  query: (sql: DbExecInput, timeoutMs: number) => ReturnType<DbExec["execute"]>,
) {
  let invalid: { error: unknown } | undefined;
  const assertUsable = () => {
    if (invalid) throw invalid.error;
  };
  return {
    assertUsable,
    async execute(sql: DbExecInput) {
      assertUsable();
      const { timeoutMs } = dbExecQueryBudget(sql);
      if (!hasExplicitDbTimeout(sql)) return query(sql, timeoutMs);
      return withTransactionStatementTimeout(
        async (setting, ms) => (await query(setting, ms)).rows,
        timeoutMs,
        (remainingMs) => query(sql, remainingMs),
        (error) => {
          invalid = { error };
        },
      );
    },
  };
}

type PostgresJsRows = ArrayLike<unknown> & { count?: number };

function postgresJsTransactionExec(txSql: {
  unsafe(query: string, args?: unknown[]): Promise<PostgresJsRows>;
}) {
  return transactionExec(async (sql, timeoutMs) => {
    // raw-sql-ok: forwards a statement its caller already built and bound.
    const { rawSql, args } = sqlAndArgs(sql);
    const pgSql = postgresSqlForStatement(sql, rawSql);
    const result = await withDbTimeout<PostgresJsRows>(
      "query",
      () => txSql.unsafe(pgSql, args),
      timeoutMs,
      undefined,
      { sql: rawSql },
    );
    return { rows: Array.from(result), rowsAffected: result.count ?? 0 };
  });
}

export function dbExecQueryBudget(statement: DbExecInput): {
  timeoutMs: number;
  maxAttempts: number;
} {
  if (typeof statement === "string") {
    return { timeoutMs: dbOpTimeoutMs(), maxAttempts: 3 };
  }
  const timeoutMs =
    "timeoutMs" in statement ? Number(statement.timeoutMs) : Number.NaN;
  const maxAttempts =
    "maxAttempts" in statement ? Number(statement.maxAttempts) : Number.NaN;
  return {
    timeoutMs:
      Number.isFinite(timeoutMs) && timeoutMs > 0
        ? Math.floor(timeoutMs)
        : dbOpTimeoutMs(),
    maxAttempts:
      Number.isFinite(maxAttempts) && maxAttempts > 0
        ? Math.floor(maxAttempts)
        : 3,
  };
}

function explicitTransaction(
  execute: DbExec["execute"],
  begin = "BEGIN",
): NonNullable<DbExec["transaction"]> {
  return async (fn) => {
    await execute(begin);
    try {
      throwIfCurrentActionAborted();
      const result = await fn({ execute });
      throwIfCurrentActionAborted();
      await execute("COMMIT");
      return result;
    } catch (err) {
      await runOutsideActionInvocation(() => execute("ROLLBACK")).catch(
        () => {},
      );
      throw err;
    }
  };
}

// A serverless gateway gives up near 30s, so a retry loop there must stop while
// the caller can still be handed a database error instead of a 504. Other
// runtimes have no such gateway and keep their full retry count.
const DB_RETRY_BUDGET_MS = 20_000;

export function hasRetryBudgetFor(startedAt: number): boolean {
  if (!isServerlessRuntime()) return true;
  const attemptMs = dbOpTimeoutMs();
  return (
    Date.now() - startedAt + attemptMs <=
    Math.max(DB_RETRY_BUDGET_MS, attemptMs)
  );
}

export async function retryOnConnectionError<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  const startedAt = Date.now();
  let last: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      if (
        !isRetryableConnectionError(e) ||
        attempt === maxAttempts - 1 ||
        !hasRetryBudgetFor(startedAt)
      ) {
        throw e;
      }
      recordDatabaseRetry();
      await new Promise((r) => setTimeout(r, 100 * (attempt + 1)));
    }
  }
  throw last;
}

export function dbOpTimeoutMs(): number {
  const raw = Number(process.env.DB_OP_TIMEOUT_MS);
  if (Number.isFinite(raw) && raw > 0) return raw;
  return isServerlessRuntime() ? 8_000 : 30_000;
}

/**
 * When the database last timed out a query, so background work can stand down for a
 * moment instead of retrying into a slow database. 11/5 evening: with the pool no
 * longer exhausted, ~6 query timeouts a minute remained, each one a sweep handler
 * failing against a database that had just timed out another one.
 */
let lastDbTimeoutAt = 0;

export function dbRecentTimeoutMs(): number {
  return lastDbTimeoutAt ? Date.now() - lastDbTimeoutAt : Infinity;
}

class DbTimeoutError extends Error {
  code = "CONNECT_TIMEOUT";
  constructor(op: string, ms: number) {
    super(`DB ${op} timed out after ${ms}ms (connection terminated)`);
    this.name = "DbTimeoutError";
  }
}

export async function withDbTimeout<T>(
  op: string,
  run: () => Promise<T>,
  ms = dbOpTimeoutMs(),
  onTimeout?: () => void | Promise<void>,
  query?: { sql: string; noteStatement?: boolean },
): Promise<T> {
  // Every statement a driver runs passes here with its text, so a query with
  // none is counted as a write. Counted before it is sent, so a statement
  // still in flight when its failure arrives is already seen.
  throwIfCurrentActionAborted();
  if (op === "query" && query?.noteStatement !== false)
    noteSqlStatement(query?.sql);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let settled = false;
  const finishTelemetry = beginDatabaseOperation(
    op === "connect" ? "connect" : "query",
  );
  let queryResultRecorded = false;
  const recordQueryResult = (value?: unknown) => {
    if (op === "connect" || !query || queryResultRecorded) return;
    queryResultRecorded = true;
    const result = value as
      | { rows?: unknown[]; length?: number }
      | unknown[]
      | null
      | undefined;
    const rowsReturned = Array.isArray(result)
      ? result.length
      : Array.isArray(result?.rows)
        ? result.rows.length
        : 0;
    recordDatabaseQueryResult(query.sql, rowsReturned);
  };

  const runCleanup = async () => {
    if (!onTimeout) return;
    try {
      await onTimeout();
    } catch (err) {
      console.warn(
        `[db] timeout cleanup for ${op} failed:`,
        err instanceof Error ? err.message : err,
      );
    }
  };

  return await new Promise<T>((resolve, reject) => {
    const finish = (
      complete: (value: T | PromiseLike<T>) => void,
      value: T | PromiseLike<T>,
    ) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      recordQueryResult(value);
      finishTelemetry("success");
      complete(value);
    };
    const fail = (err: unknown) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      recordQueryResult();
      finishTelemetry("error");
      reject(err);
    };

    timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      void (async () => {
        await runCleanup();
        recordQueryResult();
        finishTelemetry("timeout");
        lastDbTimeoutAt = Date.now();
        reject(new DbTimeoutError(op, ms));
      })();
    }, ms);

    let promise: Promise<T>;
    try {
      promise = run();
    } catch (err) {
      fail(err);
      return;
    }
    promise.then((value) => finish(resolve, value), fail);
  });
}

export function isServerlessRuntime(): boolean {
  return (
    !!process.env.NETLIFY ||
    !!process.env.NETLIFY_FUNCTION_NAME ||
    !!process.env.VERCEL ||
    !!process.env.AWS_LAMBDA_FUNCTION_NAME ||
    !!process.env.LAMBDA_TASK_ROOT ||
    !!process.env.CF_PAGES ||
    hasCloudflareRuntime()
  );
}

export { isDeployedServerRuntime } from "./server-runtime.js";

export class HostedRuntimeLocalDatabaseError extends Error {
  readonly code = DEPLOY_SETTINGS_REQUIRED_CODE;

  constructor(source: string) {
    super(
      `This deployed server has no hosted database: it resolved to local PGlite (source: ${source}). ` +
        "Set DATABASE_URL to a hosted Postgres URL in the host's environment, then redeploy. " +
        "NETLIFY_DATABASE_URL and <APP_NAME>_DATABASE_URL also work; an _UNPOOLED URL alone does not, " +
        "because requests use the pooled URL. For local development, use `pnpm dev`, which runs on PGlite.",
    );
    this.name = "HostedRuntimeLocalDatabaseError";
  }
}

/**
 * The one decision behind the refusal: the database source this process must
 * refuse (the env key that resolved to local PGlite, or `"default"` when none
 * is set), or null when local PGlite is allowed. `assertHostedRuntimeDatabase()`
 * throws on it, and the setup page that replaces sign-in and the
 * `/_agent-native/ping?configuration=1` probe report it, so none of them can
 * disagree with the refusal. Do not give any caller its own copy of these
 * rules.
 *
 * The order is load-bearing:
 *
 * - `isMigrationAuthorizedRuntime()` comes first: release scripts and durable
 *   background workers can be a real hosted invocation (a Netlify background
 *   function still gets `NETLIFY_FUNCTION_NAME`) and may touch PGlite under
 *   `withMigrationRuntime()`, which `assertReleaseMigrationTargetsRemoteDatabase()`
 *   guards separately.
 * - A hosted function invocation refuses before `isEmbeddedRuntimeAuthorized()`
 *   is consulted: Netlify/Vercel/Lambda/Cloudflare are never a legitimate
 *   home for an intentionally embedded desktop app, so an embedded host that
 *   ends up running as one hits the same per-instance failure either way.
 * - The embedded exemption covers only the bare Node/Docker rule below:
 *   `createAgentNativeEmbeddedPlugin()` hosts (packaged/desktop installs)
 *   deliberately pass a `pglite:` `databaseUrl`, and
 *   `configureAgentNativeEmbeddedEnvironment()` claims the duty when they do.
 * - Bare Node/Docker has no platform marker, so it refuses when a production
 *   server bundle is actually serving. Never gate this on `NODE_ENV`: build
 *   steps set `NODE_ENV=production` and `node .output/server/index.mjs` runs
 *   without it (see db/server-runtime.ts).
 */
export function getRefusedLocalDatabaseSource(): string | null {
  if (isMigrationAuthorizedRuntime()) return null;
  if (!isLocalDatabase()) return null;
  if (hasHostedInvocationMarker()) return getRuntimeDatabaseSource();
  if (isEmbeddedRuntimeAuthorized()) return null;
  return isDeployedServerRuntime() ? getRuntimeDatabaseSource() : null;
}

export function assertHostedRuntimeDatabase(): void {
  const source = getRefusedLocalDatabaseSource();
  if (source !== null) throw new HostedRuntimeLocalDatabaseError(source);
}

const SCHEMA_MUTATION_STATEMENT =
  /^\s*(?:CREATE|ALTER|DROP|TRUNCATE|COMMENT|REINDEX|GRANT|REVOKE)\b/i;

function rawSql(statement: DbExecInput): string {
  return typeof statement === "string" ? statement : statement.sql;
}

export function isSchemaMutationStatement(statement: DbExecInput): boolean {
  return SCHEMA_MUTATION_STATEMENT.test(rawSql(statement));
}

/**
 * Request functions, and long-running servers whose schema the release step
 * owns, must never be able to prepare or mutate schema. Throwing here makes an
 * unconverted ensureTable path fail loudly instead of silently reporting
 * success against a missing table. The release migration wrapper is the only
 * supported production opt-in.
 */
export function assertSchemaMutationAllowed(statement: DbExecInput): void {
  if (!isSchemaMutationStatement(statement)) return;
  const migrationRuntimeCanMutate =
    isMigrationExecutingRuntime() ||
    (isMigrationAuthorizedRuntime() && !isHostedFunctionInvocationRuntime());
  if (migrationRuntimeCanMutate) return;
  if (isProductionServerlessFunctionRuntime()) {
    throw new Error(
      "Schema mutation attempted in a production serverless request. Run migrations in the release job instead.",
    );
  }
  if (releaseOwnedSchemaRuntime() === "server") {
    throw new Error(
      "Schema mutation attempted on a server whose schema the release step owns (AGENT_NATIVE_RELEASE_MIGRATIONS). Run migrations in the release job instead.",
    );
  }
}

function poolApplicationName(): string {
  const site =
    process.env.SITE_NAME ??
    process.env.NETLIFY_SITE_NAME ??
    process.env.AGENT_NATIVE_APP_NAME ??
    "app";
  return `agent-native:${site}`.slice(0, 63);
}

export function pgPoolOptions(url: string): Record<string, unknown> {
  const serverless = isServerlessRuntime();
  const max = databasePoolMax();
  return {
    onnotice: () => {},
    connection: { application_name: poolApplicationName() },
    max,
    idle_timeout: serverless ? 20 : 240,
    max_lifetime: 60 * 30,
    connect_timeout: 10,
    ...(serverless
      ? {
          connection: {
            application_name: poolApplicationName(),
            idle_in_transaction_session_timeout: 30_000,
          },
        }
      : {}),
    ...(url.includes("supabase") ? { prepare: false } : {}),
  };
}

export function neonPoolOptions(): {
  max: number;
  idle_in_transaction_session_timeout?: number;
  idleTimeoutMillis?: number;
  maxLifetimeSeconds?: number;
} {
  return {
    max: neonPoolMax(),
    ...(isServerlessRuntime()
      ? { idle_in_transaction_session_timeout: 30_000 }
      : { idleTimeoutMillis: 240_000, maxLifetimeSeconds: 60 * 30 }),
  };
}

export function neonPoolMax(): number {
  return databasePoolMax();
}

function databasePoolMax(): number {
  const configured = getAppConfig().runtime.databasePoolMax;
  return isServerlessRuntime() ? 1 : (configured ?? 20);
}

export function isBackgroundFunctionPoolContext(): boolean {
  if (
    (globalThis as Record<string, unknown>)
      .__AGENT_NATIVE_BACKGROUND_RUNTIME__ === true
  ) {
    return true;
  }
  const lambdaName = process.env.AWS_LAMBDA_FUNCTION_NAME;
  if (
    typeof lambdaName === "string" &&
    lambdaName.toLowerCase().endsWith("-background")
  ) {
    return true;
  }
  const forced = process.env.AGENT_CHAT_FORCE_BACKGROUND_RUNTIME;
  if (forced != null) {
    const v = forced.trim().toLowerCase();
    return v === "1" || v === "true" || v === "yes" || v === "on";
  }
  return false;
}

export function describeDbError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (err && typeof err === "object") {
    const evt = err as {
      message?: unknown;
      error?: { message?: unknown };
      type?: unknown;
    };
    const msg = evt.message ?? evt.error?.message;
    if (typeof msg === "string" && msg) return msg;
    if (evt.type === "error") {
      return "WebSocket ErrorEvent (connection failed; no message attached)";
    }
  }
  return String(err);
}

function connectCooldownMs(): number {
  const raw = Number(process.env.DB_CONNECT_COOLDOWN_MS);
  const base = Number.isFinite(raw) && raw > 0 ? raw : 2_000;
  return Math.round(base * (0.5 + Math.random()));
}

export class DbConnectCooldownError extends Error {
  code = "DB_CONNECT_COOLDOWN";
  constructor(remainingMs: number, refusedBy: string) {
    super(
      `Database is refusing connection attempts; not attempting again for ${remainingMs}ms. Last failure: ${refusedBy}`,
    );
    this.name = "DbConnectCooldownError";
  }
}

/**
 * How long the process must still wait before it will attempt a database connect,
 * or 0 when connects are allowed. Exposed so background work can stand down while a
 * saturated database is in cooldown instead of piling on: the hosted database pooler
 * answered "Too many connections" to hundreds of requests a minute, and every sweep
 * handler retried it independently.
 */
export function dbConnectGateRemainingMs(): number {
  let remaining = 0;
  const now = Date.now();
  for (const gate of connectCooldowns.values()) {
    if (gate.until > now) remaining = Math.max(remaining, gate.until - now);
  }
  return remaining;
}

const connectCooldowns = new Map<
  string,
  { until: number; refusedBy: string }
>();

function gateNeonConnect(
  pool: Record<string, any>,
  url: string,
  label: string,
): void {
  const connect = pool.connect;
  if (typeof connect !== "function") return;
  const gated = function gatedConnect(this: unknown, ...args: unknown[]) {
    const idle = typeof pool.idleCount === "number" ? pool.idleCount : 0;
    const gate = connectCooldowns.get(url);
    if (idle === 0 && gate && Date.now() < gate.until) {
      return Promise.reject(
        new DbConnectCooldownError(gate.until - Date.now(), gate.refusedBy),
      );
    }
    return Promise.resolve(connect.apply(this, args)).then(
      (client: unknown) => {
        connectCooldowns.delete(url);
        return client;
      },
      (err: unknown) => {
        const refusedBy = describeDbError(err);
        const ms = connectCooldownMs();
        if (!gate || Date.now() >= gate.until) {
          console.warn(
            `[${label}] connection attempt refused; pausing attempts ${ms}ms:`,
            refusedBy,
          );
        }
        connectCooldowns.set(url, { until: Date.now() + ms, refusedBy });
        throw err;
      },
    );
  };
  Object.assign(gated, connect);
  pool.connect = gated;
}

export function guardNeonPool(
  pool: unknown,
  url: string,
  label = "db/neon",
): void {
  if (!pool || typeof pool !== "object" || isRequestScopedPoolFacade(pool)) {
    return;
  }
  const targetPool = pool;
  if (loggedNeonPools.has(targetPool)) return;
  const withEvents = targetPool as {
    on?: (event: string, listener: (...args: unknown[]) => void) => unknown;
  };
  if (typeof withEvents.on !== "function") return;

  loggedNeonPools.add(targetPool);
  gateNeonConnect(targetPool as Record<string, any>, url, label);
  withEvents.on("error", (err: unknown) => {
    console.warn(
      `[${label}] pool error (will reconnect on next query):`,
      describeDbError(err),
    );
  });

  withEvents.on("connect", (client: unknown) => {
    if (!client || typeof client !== "object") return;
    const clientEvents = client as {
      on?: (event: string, listener: (...args: unknown[]) => void) => unknown;
    };
    if (typeof clientEvents.on !== "function") return;
    clientEvents.on("error", (err: unknown) => {
      console.warn(
        `[${label}] client connection error (connection discarded, next query reconnects):`,
        describeDbError(err),
      );
    });
  });
}

interface ClosablePool {
  end(): Promise<unknown>;
}

const _sharedDbPools = new Map<string, ClosablePool>();
const _sharedDbPoolCloseHooks = new Set<() => void>();
const _sharedDbPoolReplacementHooks = new Map<string, Set<() => void>>();
interface RequestScopedPoolFacade {
  key: string;
  create: () => ClosablePool;
}
const requestScopedPoolFacades = new WeakMap<object, RequestScopedPoolFacade>();

function requestScopedPoolKey(driver: string, url: string): string {
  return `${driver}\u0000${url}`;
}

function createRequestScopedPoolFacade<T extends ClosablePool>(
  driver: string,
  url: string,
  create: () => T,
): T {
  const key = requestScopedPoolKey(driver, url);
  const createForRequest = () => {
    const pool = create();
    if (driver === "neon") guardNeonPool(pool, url);
    return pool;
  };
  const getPool = () => getOrCreateRequestDbPool(key, createForRequest);
  const target =
    driver === "postgres-js" ? function requestScopedPostgresClient() {} : {};
  const facade = new Proxy(target, {
    get(_target, prop) {
      const pool = getPool();
      const value = Reflect.get(pool, prop, pool);
      return typeof value === "function" ? value.bind(pool) : value;
    },
    set(_target, prop, value) {
      const pool = getPool();
      return Reflect.set(pool, prop, value, pool);
    },
    has(_target, prop) {
      return prop in getPool();
    },
    getPrototypeOf() {
      return Object.getPrototypeOf(getPool());
    },
    apply(_target, thisArg, args) {
      const pool = getPool();
      if (typeof pool !== "function") {
        throw new TypeError("This request database pool is not callable.");
      }
      return Reflect.apply(
        pool as unknown as (...values: unknown[]) => unknown,
        thisArg,
        args,
      );
    },
    construct(_target, args) {
      const pool = getPool();
      if (typeof pool !== "function") {
        throw new TypeError("This request database pool is not constructable.");
      }
      return Reflect.construct(
        pool as unknown as new (...values: unknown[]) => object,
        args,
      );
    },
  });
  requestScopedPoolFacades.set(facade, { key, create: createForRequest });
  return facade as T;
}

function isRequestScopedPoolFacade(value: unknown): boolean {
  return Boolean(
    value &&
    (typeof value === "object" || typeof value === "function") &&
    requestScopedPoolFacades.has(value as object),
  );
}

export function resolveSharedDbPool<T extends ClosablePool>(
  driver: string,
  url: string,
  pool: T,
): T {
  const facade = requestScopedPoolFacades.get(pool);
  if (!facade) return pool;
  if (facade.key !== requestScopedPoolKey(driver, url)) {
    throw new Error(
      "A shared database pool facade was resolved for the wrong key.",
    );
  }
  return getOrCreateRequestDbPool(facade.key, facade.create) as T;
}

/**
 * One connection pool per (driver, URL) on long-lived runtimes. Cloudflare
 * gets a stable facade that routes operations to a pool owned by each request.
 *
 * Opening a connection to a remote database costs a full TCP + TLS + auth
 * round-trip chain (~300-800ms measured against Neon in-region), and it used
 * to be paid once per CONSUMER: the `getDbExec` singleton, Better Auth, and one
 * more for every `createGetDb()` schema module (four in core alone, plus each
 * app's). Their `max` values also multiplied against the provider's connection
 * cap, which forced each pool down to a size too small to run a request's reads
 * concurrently.
 *
 * TRAP: only consumers that live as long as the process may share on
 * long-lived runtimes. Anything handed a `close()` — `createDbExec()`, the
 * migration exec on the direct endpoint — must keep a private pool, or closing
 * it takes the whole process's database access down with it.
 */
export function sharedDbPool<T extends ClosablePool>(
  driver: string,
  url: string,
  create: () => T,
): T {
  const key = requestScopedPoolKey(driver, url);
  const existing = _sharedDbPools.get(key);
  if (existing) return existing as T;
  if (hasCloudflareRuntime()) {
    const facade = createRequestScopedPoolFacade(driver, url, create);
    _sharedDbPools.set(key, facade);
    return facade;
  }
  const created = create();
  _sharedDbPools.set(key, created);
  return created;
}

export function replaceSharedDbPool<T extends ClosablePool>(
  driver: string,
  url: string,
  previous: T,
  next: T,
): void {
  const key = requestScopedPoolKey(driver, url);
  const facade = _sharedDbPools.get(key);
  if (isRequestScopedPoolFacade(facade)) {
    const currentPool = getRequestDbPool(key);
    if (!currentPool) return;
    const expected = previous === facade ? currentPool : previous;
    if (currentPool !== expected) return;
    replaceRequestDbPool(key, currentPool, next);
    return;
  }
  if (_sharedDbPools.get(key) !== previous) return;
  _sharedDbPools.set(key, next);
  for (const hook of _sharedDbPoolReplacementHooks.get(key) ?? []) {
    try {
      hook();
    } catch {
      // A consumer's reset must not block the replacement from being used.
    }
  }
}

export function onSharedDbPoolReplaced(
  driver: string,
  url: string,
  hook: () => void,
): void {
  const key = `${driver}${String.fromCharCode(0)}${url}`;
  const hooks = _sharedDbPoolReplacementHooks.get(key) ?? new Set();
  hooks.add(hook);
  _sharedDbPoolReplacementHooks.set(key, hooks);
}

export function onSharedDbPoolsClosed(hook: () => void): void {
  _sharedDbPoolCloseHooks.add(hook);
}

export async function closeSharedDbPools(): Promise<void> {
  const pools = [..._sharedDbPools.values()].filter(
    (pool) => !isRequestScopedPoolFacade(pool),
  );
  _sharedDbPools.clear();
  for (const hook of _sharedDbPoolCloseHooks) {
    try {
      hook();
    } catch {
      // A consumer's reset must not block the rest from being released.
    }
  }
  await Promise.all(
    pools.map((pool) =>
      Promise.resolve(pool.end()).catch(() => {
        // Already closed (process exiting, provider hung up) — nothing to do.
      }),
    ),
  );
}

function disposePostgresPoolEventually(
  pool: { end: () => Promise<unknown> },
  label: string,
): void {
  if (!pool || (typeof pool !== "object" && typeof pool !== "function")) {
    return;
  }
  if (recyclingPostgresPools.has(pool)) return;
  recyclingPostgresPools.add(pool);
  void pool.end().catch((err: unknown) => {
    console.warn(
      `[db/postgres] ${label} cleanup failed:`,
      err instanceof Error ? err.message : err,
    );
  });
}

let _exec: DbExec | undefined;
let _proxy: DbExec | undefined;
let _initPromise: Promise<void> | undefined;
let _dbExecGeneration = 0;
let _dbExecClosePromise: Promise<void> | undefined;

async function executePglite(
  client: {
    query: (
      sql: string,
      args?: any[],
    ) => Promise<{ rows?: any[]; affectedRows?: number; rowCount?: number }>;
  },
  sql: Parameters<DbExec["execute"]>[0],
): ReturnType<DbExec["execute"]> {
  const { rawSql, args } = sqlAndArgs(sql);
  const pgSql = postgresSqlForStatement(sql, rawSql);
  const result = await withDbTimeout(
    "query",
    () => client.query(pgSql, args as any[]),
    dbOpTimeoutMs(),
    undefined,
    { sql: rawSql },
  );
  return {
    rows: Array.from(result.rows ?? []),
    rowsAffected: result.affectedRows ?? result.rowCount ?? 0,
  };
}

async function runPgliteTransaction<T>(
  url: string,
  client: any,
  fn: (tx: any, transactionExec: DbExec) => Promise<T>,
): Promise<T> {
  if (getActivePgliteTransactionExec(url)) {
    throw new Error(
      "Nested PGlite transactions are not supported; reuse the active transaction handle.",
    );
  }
  if (!pgliteTransactionStorage) {
    throw new Error(
      "PGlite transactions require AsyncLocalStorage so database access stays on the active transaction handle.",
    );
  }
  const clientKey = pgliteClientKeyFromUrl(url);
  throwIfCurrentActionAborted();
  return client.transaction((tx: any) => {
    throwIfCurrentActionAborted();
    const transactionExec: DbExec = {
      execute: (sql) => executePglite(tx, sql),
    };
    const activeTransactions = new Map(pgliteTransactionStorage.getStore());
    activeTransactions.set(clientKey, {
      client: tx,
      exec: transactionExec,
    });
    return pgliteTransactionStorage.run(activeTransactions, async () => {
      const result = await fn(tx, transactionExec);
      throwIfCurrentActionAborted();
      return result;
    });
  });
}

export function pgliteDrizzleClient(url: string, client: any): any {
  return new Proxy(client, {
    get(target, prop) {
      if (prop === "transaction") {
        return (fn: (tx: any) => Promise<unknown>) =>
          runPgliteTransaction(url, target, (tx) => fn(tx));
      }
      const v = Reflect.get(target, prop, target);
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
}

async function createDbExecInternal(
  config: DbExecConfig = {},
  trackSingletonResources = false,
): Promise<DbExec> {
  const url = config.url || "pglite:./data/pglite";
  if (!isPgliteUrl(url) && !/^postgres(?:ql)?:\/\//i.test(url)) {
    throw new Error("DATABASE_URL must be a PostgreSQL URL or a pglite: URL.");
  }

  if (isPgliteUrl(url)) {
    const client = await getPgliteClient(url);
    return {
      execute: (sql) =>
        executePglite(getActivePgliteTransactionClient(url) ?? client, sql),
      transaction: (fn) =>
        runPgliteTransaction(url, client, (_tx, transactionExec) =>
          fn(transactionExec),
        ),
    };
  }

  const { isNeonUrl } = await import("./create-get-db.js");

  if (isNeonUrl(url)) {
    const { Pool, neon } = await import("@neondatabase/serverless");
    const bgHttp = isBackgroundFunctionPoolContext();
    const makePool = () =>
      new Pool({ connectionString: url, ...neonPoolOptions() });
    const pool = trackSingletonResources
      ? sharedDbPool("neon", url, makePool)
      : makePool();
    const getPool = () => resolveSharedDbPool("neon", url, pool);
    guardNeonPool(pool, url);
    const httpSql = bgHttp ? neon(url, { fullResults: true }) : null;
    async function queryNeonClient(
      client: any,
      sql: Parameters<DbExec["execute"]>[0],
      timeoutOverrideMs?: number,
    ) {
      const { rawSql, args } = sqlAndArgs(sql);
      const { timeoutMs } = dbExecQueryBudget(sql);
      const pgSql = postgresSqlForStatement(sql, rawSql);
      const runQuery = () =>
        args.length === 0 && rawSql.includes(";")
          ? client.query(pgSql)
          : client.query(pgSql, args as any[]);
      const result = await withDbTimeout(
        "query",
        () => runQuery() as Promise<{ rows: unknown[]; rowCount?: number }>,
        timeoutOverrideMs ?? timeoutMs,
        undefined,
        { sql: rawSql },
      );
      return {
        rows: result.rows,
        rowsAffected: result.rowCount ?? 0,
      };
    }
    async function queryNeonClientWithStatementTimeout(
      client: any,
      sql: Parameters<DbExec["execute"]>[0],
      remainingMs: () => number,
      markClientForDiscard: () => void,
    ) {
      const statementTimeoutMs = postgresStatementTimeoutMs(remainingMs());
      await queryNeonClient(
        client,
        `SET statement_timeout = ${statementTimeoutMs}`,
        remainingMs(),
      );
      try {
        return await queryNeonClient(client, sql, remainingMs());
      } finally {
        try {
          await runOutsideActionInvocation(() =>
            queryNeonClient(
              client,
              "RESET statement_timeout",
              Math.max(remainingMs(), POSTGRES_STATEMENT_TIMEOUT_RESET_MS),
            ),
          );
        } catch (err) {
          markClientForDiscard();
          console.warn(
            "[db/neon] statement timeout reset failed; discarding connection:",
            err instanceof Error ? err.message : err,
          );
        }
      }
    }
    async function queryNeonHttp(sql: Parameters<DbExec["execute"]>[0]) {
      if (!httpSql) {
        throw new Error("Neon HTTP query used outside a background function");
      }
      const { rawSql, args } = sqlAndArgs(sql);
      const { timeoutMs } = dbExecQueryBudget(sql);
      const pgSql = postgresSqlForStatement(sql, rawSql);
      const controller = new AbortController();
      const run = async () => {
        if (!hasExplicitDbTimeout(sql)) {
          return httpSql.query(pgSql, args as any[], {
            fetchOptions: { signal: controller.signal },
          });
        }
        const statementDeadlineMs =
          Date.now() + postgresStatementTimeoutMs(timeoutMs);
        const results = await httpSql.transaction(
          [
            httpSql.query(
              `SELECT set_config(
                  'statement_timeout',
                  GREATEST(
                    1,
                    $1::bigint -
                      FLOOR(EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint
                  )::text,
                  true
                )`,
              [statementDeadlineMs],
            ),
            httpSql.query(pgSql, args as any[]),
          ],
          { fetchOptions: { signal: controller.signal } },
        );
        return results[1];
      };
      // The statement was counted by its text before this runs; the POST that
      // carries a read is the driver's transport, not a write.
      const result = await withDbTimeout(
        "query",
        () => withoutWriteObservation(run),
        timeoutMs,
        () => controller.abort(),
        { sql: rawSql },
      );
      return {
        rows: result.rows,
        rowsAffected: result.rowCount ?? 0,
      };
    }
    return {
      async execute(sql) {
        const { timeoutMs, maxAttempts } = dbExecQueryBudget(sql);
        if (bgHttp) {
          return retryOnConnectionError<{
            rows: unknown[];
            rowsAffected: number;
          }>(() => queryNeonHttp(sql), maxAttempts);
        }
        const result = await retryOnConnectionError<{
          rows: unknown[];
          rowsAffected: number;
        }>(async () => {
          const attemptStartedAt = Date.now();
          const remainingAttemptMs = () =>
            Math.max(1, timeoutMs - (Date.now() - attemptStartedAt));
          const activePool = getPool();
          assertPoolConnectionAvailable(activePool, "getDbExec().execute()");
          let acquireTimedOut = false;
          const client = await withDbTimeout(
            "connect",
            () =>
              activePool.connect().then((c) => {
                if (acquireTimedOut) c.release();
                return c;
              }),
            remainingAttemptMs(),
            () => {
              acquireTimedOut = true;
            },
          );
          let released = false;
          const releaseClient = (err?: Error | boolean) => {
            if (released) return;
            released = true;
            client.release(err);
          };
          let discardClient = false;

          try {
            const result = hasExplicitDbTimeout(sql)
              ? await queryNeonClientWithStatementTimeout(
                  client,
                  sql,
                  remainingAttemptMs,
                  () => {
                    discardClient = true;
                  },
                )
              : await queryNeonClient(client, sql, remainingAttemptMs());
            releaseClient(discardClient ? true : undefined);
            return result;
          } catch (err) {
            releaseClient(
              discardClient || isConnectionError(err) ? true : undefined,
            );
            throw err;
          }
        }, maxAttempts);
        return {
          rows: result.rows,
          rowsAffected: result.rowsAffected,
        };
      },
      async transaction<T>(fn: (tx: DbExec) => Promise<T>): Promise<T> {
        return retryOnConnectionError(async () => {
          const activePool = getPool();
          assertPoolConnectionAvailable(
            activePool,
            "getDbExec().transaction()",
          );
          let acquireTimedOut = false;
          const client = await withDbTimeout(
            "connect",
            () =>
              activePool.connect().then((c) => {
                if (acquireTimedOut) c.release();
                return c;
              }),
            dbOpTimeoutMs(),
            () => {
              acquireTimedOut = true;
            },
          );
          let released = false;
          const releaseClient = (err?: Error | boolean) => {
            if (released) return;
            released = true;
            client.release(err);
          };
          const tx = transactionExec((sql, ms) =>
            queryNeonClient(client, sql, ms),
          );
          try {
            await queryNeonClient(
              client,
              "BEGIN; SET LOCAL idle_in_transaction_session_timeout = 30000",
            );
            throwIfCurrentActionAborted();
            const result = await runHoldingPoolConnection(activePool, () =>
              fn(tx),
            );
            throwIfCurrentActionAborted();
            tx.assertUsable();
            await queryNeonClient(client, "COMMIT");
            releaseClient();
            return result;
          } catch (err) {
            let rollbackFailed = false;
            try {
              await runOutsideActionInvocation(() =>
                queryNeonClient(client, "ROLLBACK"),
              );
            } catch {
              rollbackFailed = true;
            }
            releaseClient(
              isConnectionError(err) || rollbackFailed ? true : undefined,
            );
            throw err;
          }
        }, 1);
      },
      async close() {
        if (trackSingletonResources) return closeSharedDbPools();
        await pool.end();
      },
    };
  }

  const { default: postgres } = await import("postgres");
  const isWorkers =
    "__cf_env" in globalThis ||
    (typeof navigator !== "undefined" &&
      navigator.userAgent === "Cloudflare-Workers");

  if (isWorkers) {
    return {
      async execute(sql) {
        const conn = postgres(url, {
          max: 1,
          idle_timeout: 0,
          onnotice: () => {},
        });
        let timedOut = false;
        try {
          const rawSql = typeof sql === "string" ? sql : sql.sql;
          const args = typeof sql === "string" ? [] : sql.args || [];
          const { timeoutMs } = dbExecQueryBudget(sql);
          const pgSql = postgresSqlForStatement(sql, rawSql);
          const result = await withDbTimeout<
            ArrayLike<unknown> & { count?: number }
          >(
            "query",
            () =>
              conn.unsafe(pgSql, args as any[]) as Promise<
                ArrayLike<unknown> & { count?: number }
              >,
            timeoutMs,
            () => {
              timedOut = true;
              disposePostgresPoolEventually(conn, "timed-out worker query");
            },
            { sql: rawSql },
          );
          return {
            rows: Array.from(result),
            rowsAffected: result.count ?? 0,
          };
        } finally {
          if (!timedOut) {
            await conn.end().catch((err: unknown) => {
              console.warn(
                "[db/postgres] worker query cleanup failed:",
                err instanceof Error ? err.message : err,
              );
            });
          }
        }
      },
      async transaction<T>(fn: (tx: DbExec) => Promise<T>): Promise<T> {
        throwIfCurrentActionAborted();
        const conn = postgres(url, {
          max: 1,
          idle_timeout: 0,
          onnotice: () => {},
        });
        try {
          const result = await conn.begin(async (txSql: any) => {
            throwIfCurrentActionAborted();
            const tx = postgresJsTransactionExec(txSql);
            const result = await fn(tx);
            throwIfCurrentActionAborted();
            tx.assertUsable();
            return result;
          });
          return result as T;
        } finally {
          await conn.end().catch((err: unknown) => {
            console.warn(
              "[db/postgres] worker transaction cleanup failed:",
              err instanceof Error ? err.message : err,
            );
          });
        }
      },
    };
  } else {
    const createPool = () => postgres(url, pgPoolOptions(url));
    type PostgresPool = ReturnType<typeof createPool>;
    let pool = trackSingletonResources
      ? sharedDbPool("postgres-js", url, createPool)
      : createPool();
    const getPool = () => resolveSharedDbPool("postgres-js", url, pool);
    const recyclePool = (timedOutPool: PostgresPool) => {
      if (getPool() === timedOutPool) {
        const replacement = createPool();
        if (isRequestScopedPoolFacade(pool)) {
          replaceSharedDbPool("postgres-js", url, timedOutPool, replacement);
        } else {
          pool = replacement;
          if (trackSingletonResources) {
            replaceSharedDbPool("postgres-js", url, timedOutPool, replacement);
          }
        }
      }
      disposePostgresPoolEventually(timedOutPool, "timed-out pooled query");
    };

    return {
      async execute(sql) {
        const { rawSql, args } = sqlAndArgs(sql);
        const { timeoutMs, maxAttempts } = dbExecQueryBudget(sql);
        const pgSql = postgresSqlForStatement(sql, rawSql);
        const result = await retryOnConnectionError<
          ArrayLike<unknown> & { count?: number }
        >(() => {
          const queryPool = getPool();
          throwIfCurrentActionAborted();
          assertPoolConnectionAvailable(queryPool, "getDbExec().execute()");
          const query = queryPool.unsafe(pgSql, args as any[]);
          return withDbTimeout(
            "query",
            () => query,
            timeoutMs,
            () => recyclePool(queryPool),
            { sql: rawSql },
          );
        }, maxAttempts);
        return {
          rows: Array.from(result),
          rowsAffected: result.count ?? 0,
        };
      },
      async transaction<T>(fn: (tx: DbExec) => Promise<T>): Promise<T> {
        const activePool = getPool();
        throwIfCurrentActionAborted();
        const result = await activePool.begin(async (txSql: any) => {
          throwIfCurrentActionAborted();
          const tx = postgresJsTransactionExec(txSql);
          const result = await runHoldingPoolConnection(activePool, () =>
            fn(tx),
          );
          throwIfCurrentActionAborted();
          tx.assertUsable();
          return result;
        });
        return result as T;
      },
      async close() {
        if (trackSingletonResources) return closeSharedDbPools();
        await getPool().end();
      },
    };
  }
}

export async function createDbExec(config: DbExecConfig = {}): Promise<DbExec> {
  const exec = await createDbExecInternal(config, false);
  return guardSchemaMutations(exec);
}

function guardSchemaMutations(exec: DbExec): DbExec {
  const guarded: DbExec = {
    async execute(statement) {
      assertSchemaMutationAllowed(statement);
      return exec.execute(statement);
    },
  };
  if (exec.atomicBatch) {
    guarded.atomicBatch = async (statements) => {
      for (const statement of statements) {
        assertSchemaMutationAllowed(statement);
      }
      return exec.atomicBatch!(statements);
    };
  }
  if (exec.transaction) {
    guarded.transaction = (fn) =>
      exec.transaction!((tx) =>
        fn({
          ...tx,
          execute: async (statement) => {
            assertSchemaMutationAllowed(statement);
            return tx.execute(statement);
          },
        }),
      );
  }
  if (exec.close) guarded.close = () => exec.close!();
  return guarded;
}

async function initClient(): Promise<void> {
  if (_exec) return;
  if (_dbExecClosePromise) await _dbExecClosePromise;
  const generation = _dbExecGeneration;

  assertHostedRuntimeDatabase();

  const url = getRuntimeDatabaseUrl("pglite:./data/pglite");
  const exec = await createDbExecInternal({ url }, true);
  if (generation !== _dbExecGeneration) {
    await exec.close?.();
    throw pgliteServiceUnavailableError(
      "Database client initialization was interrupted while database clients were closing.",
    );
  }
  _exec = exec;
}

function getCurrentDbExec(): DbExec {
  assertPgliteClientAccessOpen();
  if (_exec) return _exec;
  throw pgliteServiceUnavailableError(
    "Database client is unavailable while database clients are closing.",
  );
}

function getInitializedDbExec(generation: number): DbExec {
  assertPgliteClientGeneration(generation);
  return getCurrentDbExec();
}

export function annotateMissingTable(err: unknown, sql: unknown): unknown {
  if (!(err instanceof Error)) return err;
  const match = /relation\s+["'`]?([\w.]+)["'`]?\s+does not exist/i.exec(
    err.message,
  );
  if (!match) return err;
  if (err.message.includes("server/plugins/db.ts")) return err;
  const statement =
    typeof sql === "string" ? sql : (sql as { sql?: string })?.sql;
  err.message =
    `${err.message}\n` +
    `  [agent-native] Table "${match[1]}" does not exist. App tables are created by migrations in ` +
    `server/plugins/db.ts — check that the plugin exists and declares a migration for this table, ` +
    `then restart the dev server so it runs.` +
    (statement ? `\n  Statement: ${statement.slice(0, 200)}` : "");
  return err;
}

const scopedDbExec = new AsyncLocalStorage<DbExec>();
const transactionCallbacks = new AsyncLocalStorage<{
  active: boolean;
  executors: WeakSet<DbExec>;
}>();

// The handles `createGetDb` gives `db.transaction()` callbacks. `withDbExec`
// also scopes executors that aren't in a transaction.
const drizzleTransactionExecs = new WeakSet<DbExec>();

/** Marks the handle of a Drizzle transaction, which `withDbExec` then scopes. */
export function markDrizzleTransactionExec(exec: DbExec): DbExec {
  drizzleTransactionExecs.add(exec);
  return exec;
}

export function withDbExec<T>(exec: DbExec, run: () => T): T {
  const guarded = guardSchemaMutations(exec);
  const callback = transactionCallbacks.getStore();
  if (callback?.active && callback.executors.has(exec)) {
    callback.executors.add(guarded);
  }
  if (drizzleTransactionExecs.has(exec)) drizzleTransactionExecs.add(guarded);
  return scopedDbExec.run(guarded, run);
}

export function getScopedDbExec(): DbExec | undefined {
  return scopedDbExec.getStore();
}

export function getScopedTransactionDbExec(): DbExec | undefined {
  const scoped = getScopedDbExec();
  const callback = transactionCallbacks.getStore();
  return scoped && callback?.active && callback.executors.has(scoped)
    ? scoped
    : undefined;
}

/** Whether an executor is the live handle supplied to the active transaction callback. */
export function isActiveTransactionExec(exec: DbExec): boolean {
  const callback = transactionCallbacks.getStore();
  return callback?.active === true && callback.executors.has(exec);
}

/**
 * True while a `getDbExec().transaction()` callback runs. That callback leaves
 * `getScopedDbExec()` unset, so code that must not run inside a caller's
 * transaction asks this as well.
 */
export function insideDbTransactionCallback(): boolean {
  return transactionCallbacks.getStore()?.active === true;
}

/**
 * The executor that writes in the transaction this code runs in, or undefined
 * outside one: a transaction's handle that `withDbExec` scoped, as a Drizzle
 * `db.transaction()` does, or inside a PGlite transaction `getDbExec()`, which
 * joins it. An executor scoped outside a transaction doesn't count. For code
 * that should join the caller's transaction rather than open its own, since
 * PGlite can't nest one. A `getDbExec().transaction()` callback that hasn't
 * scoped its handle with `withDbExec` keeps it to itself, so this throws there
 * rather than return an executor that writes outside it. Legacy callers that
 * intentionally operate independently of an unscoped transaction may opt out.
 */
export function getEnclosingTransactionDbExec(options?: {
  allowUnscoped?: boolean;
}): DbExec | undefined {
  const scoped = getScopedDbExec();
  if (scoped && drizzleTransactionExecs.has(scoped)) return scoped;
  const callbackScoped = getScopedTransactionDbExec();
  if (callbackScoped) return callbackScoped;
  if ((pgliteTransactionStorage?.getStore()?.size ?? 0) > 0) {
    return getActivePgliteTransactionExec(
      getRuntimeDatabaseUrl("pglite:./data/pglite"),
    );
  }
  if (insideDbTransactionCallback() && !options?.allowUnscoped) {
    throw new Error(
      "Scope this transaction's handle with withDbExec(tx, …) so the code it calls writes in it.",
    );
  }
  return undefined;
}

async function inTransactionCallback<T>(
  exec: DbExec,
  run: () => Promise<T>,
): Promise<T> {
  const callback = { active: true, executors: new WeakSet([exec]) };
  try {
    return await transactionCallbacks.run(callback, run);
  } finally {
    // Work the callback started and left running inherits this store; once
    // the callback settles, that work is no longer inside the transaction.
    callback.active = false;
  }
}

export function getDbExec(): DbExec {
  const scoped = scopedDbExec.getStore();
  if (scoped) return scoped;
  // Never hand out the raw `_exec`: it bypasses the schema-mutation guard.
  if (_proxy) return _proxy;

  function sanitize(sql: DbExecStatement): DbExecStatement;
  function sanitize(sql: DbExecInput): DbExecInput;
  function sanitize(
    sql: DbExecInput, // raw-sql-ok: this wrapper forwards typed fragments and legacy statements unchanged.
  ): DbExecInput {
    if (isSqlFragment(sql)) return sql;
    if (typeof sql === "object" && sql.args !== undefined) {
      return { ...sql, args: sql.args.map((a) => a ?? null) };
    }
    return sql;
  }

  async function execAnnotated(s: DbExecInput): ReturnType<DbExec["execute"]> {
    assertSchemaMutationAllowed(s);
    try {
      return await getCurrentDbExec().execute(sanitize(s));
    } catch (err) {
      throw annotateMissingTable(err, s);
    }
  }

  async function initializeProxy(): Promise<DbExec> {
    const generation = pgliteProcess.__agentNativePgliteClientGeneration ?? 0;
    const initPromise = (_initPromise ??= initClient());
    try {
      await initPromise;
    } catch (err) {
      if (_initPromise === initPromise) {
        _initPromise = undefined;
        _exec = undefined;
      }
      throw err;
    }
    return getInitializedDbExec(generation);
  }

  function createInitializedProxy(exec: DbExec): DbExec {
    return {
      execute: (s) => execAnnotated(s),
      atomicBatch: exec.atomicBatch
        ? async (statements) => {
            for (const statement of statements) {
              assertSchemaMutationAllowed(statement);
            }
            const currentExec = getCurrentDbExec();
            if (!currentExec.atomicBatch) {
              throw new Error("This database does not support atomic batches.");
            }
            return currentExec.atomicBatch(
              statements.map((statement) => sanitize(statement)),
            );
          }
        : undefined,
      transaction: exec.transaction
        ? (fn) => {
            const currentExec = getCurrentDbExec();
            if (!currentExec.transaction) {
              throw new Error("This database does not support transactions.");
            }
            return currentExec.transaction((tx) =>
              runTransactionCallback(tx, fn),
            );
          }
        : undefined,
    };
  }

  function runTransactionCallback<T>(
    tx: DbExec,
    fn: (tx: DbExec) => Promise<T>,
  ): Promise<T> {
    const exec: DbExec = {
      execute: (s) => {
        throwIfCurrentActionAborted();
        assertSchemaMutationAllowed(s);
        return tx.execute(sanitize(s));
      },
      transaction: tx.transaction?.bind(tx),
    };
    return inTransactionCallback(exec, async () => {
      const result = await fn(exec);
      throwIfCurrentActionAborted();
      return result;
    });
  }

  const proxy: DbExec = {
    async execute(sql) {
      throwIfCurrentActionAborted();
      assertSchemaMutationAllowed(sql);
      const exec = await initializeProxy();
      Object.assign(proxy, createInitializedProxy(exec));
      return execAnnotated(sql);
    },
    async transaction(fn) {
      throwIfCurrentActionAborted();
      const exec = await initializeProxy();
      Object.assign(proxy, createInitializedProxy(exec));
      if (exec.transaction) {
        return exec.transaction((tx) => runTransactionCallback(tx, fn));
      }
      if (exec.atomicBatch) {
        throw new Error(
          "This database supports atomic batches, not interactive transactions.",
        );
      }
      const wrapper = createInitializedProxy(exec);
      return explicitTransaction(wrapper.execute.bind(wrapper))((tx) =>
        inTransactionCallback(tx, () => fn(tx)),
      );
    },
    async atomicBatch(statements) {
      throwIfCurrentActionAborted();
      for (const statement of statements) {
        assertSchemaMutationAllowed(statement);
      }
      const exec = await initializeProxy();
      if (!exec.atomicBatch) {
        // The proxy is shared: record the missing capability so later feature
        // detection takes the caller's fallback instead of this throw.
        Object.assign(proxy, createInitializedProxy(exec));
        throw new Error("This database does not support atomic batches.");
      }
      const batch = async (items: typeof statements) => {
        for (const item of items) {
          assertSchemaMutationAllowed(item);
        }
        const currentExec = getCurrentDbExec();
        if (!currentExec.atomicBatch) {
          throw new Error("This database does not support atomic batches.");
        }
        return currentExec.atomicBatch(items.map((item) => sanitize(item)));
      };
      Object.assign(proxy, { atomicBatch: batch });
      return batch(statements);
    },
  };
  _proxy = proxy;
  return proxy;
}

export async function closeDbExec(): Promise<void> {
  if (_dbExecClosePromise) return _dbExecClosePromise;
  _dbExecGeneration++;
  pgliteProcess.__agentNativePgliteClientGeneration =
    (pgliteProcess.__agentNativePgliteClientGeneration ?? 0) + 1;
  notifyDbClientsClosing();
  _exec = undefined;
  _initPromise = undefined;
  _proxy = undefined;
  const closePromise = (async () => {
    await closeSharedDbPools();
    await closePgliteClients();
  })();
  _dbExecClosePromise = closePromise;
  try {
    await closePromise;
  } finally {
    if (_dbExecClosePromise === closePromise) _dbExecClosePromise = undefined;
  }
}
