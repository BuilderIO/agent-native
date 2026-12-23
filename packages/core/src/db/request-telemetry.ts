import { getAsyncLocalStorageCtor } from "../shared/optional-node-builtins.js";

export type DatabaseOperationKind = "connect" | "query";

export interface DatabaseRequestTelemetry {
  operationCount: number;
  queryCount: number;
  rowsReturned: number;
  connectCount: number;
  catalogQueryCount: number;
  migrationTableQueryCount: number;
  retryCount: number;
  errorCount: number;
  timeoutCount: number;
  operationTotalMs: number;
  operationWallMs: number;
  queryTotalMs: number;
  connectTotalMs: number;
  slowestOperationMs: number;
  activeOperationCount: number;
  activeWindowStartedAt?: number;
  /** Queries per issuing call site, while `trackDatabaseCallSites` is on. */
  callSites?: Map<string, { count: number; totalMs: number }>;
}

const STORAGE_KEY = Symbol.for(
  "@agent-native/core/db.request-telemetry-storage",
);
const STARTUP_STATE_KEY = Symbol.for(
  "@agent-native/core/db.startup-telemetry-state",
);
const STARTUP_CAPTURE_WINDOW_MS = 120_000;
interface StartupDatabaseTelemetryState {
  captureUntil: number;
  claimed: boolean;
  telemetry: DatabaseRequestTelemetry;
}
interface TelemetryStorage {
  getStore(): DatabaseRequestTelemetry | undefined;
  run<T>(store: DatabaseRequestTelemetry, fn: () => T): T;
  enterWith(store: DatabaseRequestTelemetry): void;
}

type GlobalWithDatabaseTelemetry = typeof globalThis & {
  [STORAGE_KEY]?: TelemetryStorage;
  [STARTUP_STATE_KEY]?: StartupDatabaseTelemetryState;
};

const globalRef = globalThis as GlobalWithDatabaseTelemetry;

const NOOP_STORAGE: TelemetryStorage = {
  getStore: () => undefined,
  run: (_store, fn) => fn(),
  enterWith: () => {},
};

function getStorage(): TelemetryStorage {
  const existing = globalRef[STORAGE_KEY];
  if (existing) return existing;
  const Ctor = getAsyncLocalStorageCtor();
  const created: TelemetryStorage = Ctor
    ? new Ctor<DatabaseRequestTelemetry>()
    : NOOP_STORAGE;
  globalRef[STORAGE_KEY] = created;
  return created;
}

export function createDatabaseRequestTelemetry(): DatabaseRequestTelemetry {
  return {
    operationCount: 0,
    queryCount: 0,
    rowsReturned: 0,
    connectCount: 0,
    catalogQueryCount: 0,
    migrationTableQueryCount: 0,
    retryCount: 0,
    errorCount: 0,
    timeoutCount: 0,
    operationTotalMs: 0,
    operationWallMs: 0,
    queryTotalMs: 0,
    connectTotalMs: 0,
    slowestOperationMs: 0,
    activeOperationCount: 0,
  };
}

const startupState =
  globalRef[STARTUP_STATE_KEY] ??
  (globalRef[STARTUP_STATE_KEY] = {
    captureUntil: Date.now() + STARTUP_CAPTURE_WINDOW_MS,
    claimed: false,
    telemetry: createDatabaseRequestTelemetry(),
  });

function currentDatabaseTelemetry(): DatabaseRequestTelemetry | undefined {
  const requestTelemetry = getStorage().getStore();
  if (requestTelemetry) return requestTelemetry;
  if (!startupState.claimed && Date.now() <= startupState.captureUntil) {
    return startupState.telemetry;
  }
  return undefined;
}

/** The current request's database telemetry, or `undefined` outside a measured request. */
export function readDatabaseRequestTelemetry():
  | Readonly<DatabaseRequestTelemetry>
  | undefined {
  return getStorage().getStore();
}

export function claimStartupDatabaseTelemetry():
  | DatabaseRequestTelemetry
  | undefined {
  if (startupState.claimed) return undefined;
  startupState.claimed = true;
  return startupState.telemetry;
}

export function runWithDatabaseRequestTelemetry<T>(
  telemetry: DatabaseRequestTelemetry,
  fn: () => T,
): T {
  return getStorage().run(telemetry, fn);
}

const storagesWithoutEnterWith = new WeakSet<TelemetryStorage>();

/**
 * Returns false when the runtime cannot scope telemetry to the rest of the
 * request. workerd's AsyncLocalStorage implements `run()` but throws from
 * `enterWith()`, and a throw here escapes the Nitro request hook and skips
 * every hook after it, including the framework route readiness gate.
 */
export function enterDatabaseRequestTelemetry(
  telemetry: DatabaseRequestTelemetry,
): boolean {
  const storage = getStorage();
  if (storage === NOOP_STORAGE || storagesWithoutEnterWith.has(storage)) {
    return false;
  }
  try {
    storage.enterWith(telemetry);
    return true;
  } catch (error) {
    storagesWithoutEnterWith.add(storage);
    console.warn(
      "[db] Per-request database telemetry is unavailable: AsyncLocalStorage.enterWith() failed on this runtime.",
      error,
    );
    return false;
  }
}

export function beginDatabaseOperation(
  operation: DatabaseOperationKind,
): (outcome: "success" | "error" | "timeout") => void {
  const telemetry = currentDatabaseTelemetry();
  if (!telemetry) return () => {};

  const callSite =
    telemetry.callSites && operation === "query"
      ? databaseCallSite(captureStack())
      : undefined;
  const startedAt = Date.now();
  if (telemetry.activeOperationCount === 0) {
    telemetry.activeWindowStartedAt = startedAt;
  }
  telemetry.activeOperationCount += 1;
  let completed = false;

  return (outcome) => {
    if (completed) return;
    completed = true;
    const completedAt = Date.now();
    const duration = Math.max(0, completedAt - startedAt);
    telemetry.operationCount += 1;
    telemetry.operationTotalMs += duration;
    telemetry.slowestOperationMs = Math.max(
      telemetry.slowestOperationMs,
      duration,
    );

    if (operation === "connect") {
      telemetry.connectCount += 1;
      telemetry.connectTotalMs += duration;
    } else {
      telemetry.queryCount += 1;
      telemetry.queryTotalMs += duration;
    }

    if (callSite && telemetry.callSites) {
      const site = telemetry.callSites.get(callSite);
      if (site) {
        site.count += 1;
        site.totalMs += duration;
      } else {
        telemetry.callSites.set(callSite, { count: 1, totalMs: duration });
      }
    }

    if (outcome !== "success") telemetry.errorCount += 1;
    if (outcome === "timeout") telemetry.timeoutCount += 1;

    telemetry.activeOperationCount = Math.max(
      0,
      telemetry.activeOperationCount - 1,
    );
    if (
      telemetry.activeOperationCount === 0 &&
      telemetry.activeWindowStartedAt !== undefined
    ) {
      telemetry.operationWallMs += Math.max(
        0,
        completedAt - telemetry.activeWindowStartedAt,
      );
      telemetry.activeWindowStartedAt = undefined;
    }
  };
}

// Frames to look past: core's database layer (by exact name, so an app
// function like `executeTool` still counts), methods of driver, Drizzle and
// runtime classes, and generic helpers every subsystem reads through, which
// would hide the caller that wanted the data.
const SKIPPED_FRAME = new RegExp(
  [
    "^(?:captureStack|beginDatabaseOperation|withDbTimeout|withTransactionStatementTimeout|execAnnotated|execute|executePglite|runPgliteTransaction|queryNeonClient|queryNeonClientWithStatementTimeout|queryNeonHttp|resilientQuery|runAttempt|wrapUnsafe|retryOnConnectionError|then|inTransactionCallback|withDatabaseErrorProvenance|processTicksAndRejections)$",
    "^(?:Pg\\w*|PGlite\\w*|Pglite\\w*|Neon\\w*|NodePg\\w*|Postgres\\w*|\\w+PreparedQuery|QueryPromise|Query|Pool|BoundPool|Client|Promise|AsyncLocalStorage|AsyncResource|Array|Map|Set|Generator|AsyncGenerator|Function|Reflect|process)\\.",
    "^(?:getSetting|withResourceReadSnapshot)$",
  ].join("|"),
);
// Past the caller and its caller, a query started synchronously shows sync
// frames that the same query's async stack leaves out, splitting one site.
const CALL_SITE_DEPTH = 2;

function captureStack(): string {
  const limit = Error.stackTraceLimit;
  // The database layer alone is several frames deep.
  Error.stackTraceLimit = 40;
  try {
    return new Error().stack ?? "";
  } finally {
    Error.stackTraceLimit = limit;
  }
}

/**
 * Names a query by the two functions above the database layer, innermost
 * first: `readSettingRaw<resolveOwnerEngineApiKey`. Built servers bundle
 * every module into a few files, so only function names survive.
 */
export function databaseCallSite(stack: string): string {
  const names: string[] = [];
  for (const line of stack.split("\n")) {
    const frame = /^\s*at (?:async )?([^\s(]+) \(/.exec(line)?.[1];
    if (!frame) continue;
    const name = frame.replace(/^(?:Object|Module)\./, "");
    if (SKIPPED_FRAME.test(name)) continue;
    if (names[names.length - 1] !== name) names.push(name);
    if (names.length === CALL_SITE_DEPTH) break;
  }
  return names.length > 0 ? names.join("<") : "unknown";
}

/** Record which call sites issue the current request's queries from now on. */
export function trackDatabaseCallSites(): void {
  const telemetry = getStorage().getStore();
  if (telemetry && !telemetry.callSites) telemetry.callSites = new Map();
}

/**
 * Stop recording call sites and return the busiest, by query count:
 * `site=count/ms`. `undefined` when this request was not recording them.
 */
export function takeDatabaseCallSites(limit: number): string[] | undefined {
  const telemetry = getStorage().getStore();
  const callSites = telemetry?.callSites;
  if (!telemetry || !callSites) return undefined;
  delete telemetry.callSites;
  return [...callSites.entries()]
    .sort(([, a], [, b]) => b.count - a.count || b.totalMs - a.totalMs)
    .slice(0, limit)
    .map(([site, { count, totalMs }]) => `${site}=${count}/${totalMs}ms`);
}

export function recordDatabaseRetry(): void {
  const telemetry = currentDatabaseTelemetry();
  if (telemetry) telemetry.retryCount += 1;
}

export function recordDatabaseQueryResult(
  sql: string,
  rowsReturned: number,
): void {
  const telemetry = currentDatabaseTelemetry();
  if (!telemetry) return;

  const source = sql
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/'(?:''|[^'])*'/g, "''");
  if (
    /\b(?:information_schema|pg_catalog|pg_indexes|pg_(?:authid|class|attribute|namespace|proc|type|database|roles|tables|views|indexes|constraints|trigger|extension))\b/i.test(
      source,
    )
  ) {
    telemetry.catalogQueryCount += 1;
  }
  if (
    /\b(?:from|join|update|into|delete\s+from)\s+(?:"?[\w$]+"?\.)?"?_?[\w$]*migrations[\w$]*"?\b/i.test(
      source,
    )
  ) {
    telemetry.migrationTableQueryCount += 1;
  }
  if (Number.isFinite(rowsReturned) && rowsReturned > 0) {
    telemetry.rowsReturned += Math.floor(rowsReturned);
  }
}
