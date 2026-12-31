import { AsyncLocalStorage } from "node:async_hooks";

import { is, sql, Subquery, WithSubquery } from "drizzle-orm";
import {
  getTableConfig,
  isPgEnum,
  PgDatabase,
  PgDialect,
  PgTable,
  QueryBuilder,
} from "drizzle-orm/pg-core";
import type { PgQueryResultHKT } from "drizzle-orm/pg-core";

import { throwIfCurrentActionAborted } from "../action-frame.js";
import { getAppConfig } from "../app-config/index.js";
import {
  annotateMissingTable,
  dbExecQueryBudget,
  getActivePgliteTransactionClient,
  getRuntimeDatabaseUrl,
  hasExplicitDbTimeout,
  isPgliteUrl,
  isConnectionError,
  getPgliteClient,
  loadPgliteDrizzle,
  markDrizzleTransactionExec,
  pgliteDrizzleClient,
  pgPoolOptions,
  neonPoolOptions,
  guardNeonPool,
  withDbTimeout,
  retryOnConnectionError,
  hasRetryBudgetFor,
  dbOpTimeoutMs,
  sharedDbPool,
  resolveSharedDbPool,
  toPostgresParams,
  withDbExec,
  onSharedDbPoolsClosed,
  onSharedDbPoolReplaced,
  onDbClientsClosing,
  postgresStatementTimeoutMs,
  assertHostedRuntimeDatabase,
} from "./client.js";
import type { DbExec, DbExecInput } from "./client.js";
import { noteSqlStatement } from "./note-sql-statement.js";
import {
  assertPoolConnectionAvailable,
  runHoldingPoolConnection,
} from "./pool-self-deadlock.js";
import { getDbDependencies } from "./readiness.js";
import { DEFAULT_DB_SCHEMA } from "./schema-name.js";
import { isAppDbSchema, type AppDbSchema } from "./schema.js";
import { getSqlFragmentParameterOffsets, isSqlFragment } from "./sql.js";

let _pgDrizzle: Promise<{ drizzle: any; postgres: any }> | undefined;
function getPgDrizzle() {
  if (!_pgDrizzle) {
    _pgDrizzle = Promise.all([
      import("drizzle-orm/postgres-js"),
      import("postgres"),
    ]).then(([drizzleMod, pgMod]) => ({
      drizzle: drizzleMod.drizzle,
      postgres: pgMod.default,
    }));
  }
  return _pgDrizzle;
}

let _neonServerlessDrizzle: Promise<{ drizzle: any; Pool: any }> | undefined;
function getNeonServerlessDrizzle() {
  if (!_neonServerlessDrizzle) {
    _neonServerlessDrizzle = Promise.all([
      import("drizzle-orm/neon-serverless"),
      import("@neondatabase/serverless"),
    ]).then(([drizzleMod, neonMod]) => ({
      drizzle: drizzleMod.drizzle,
      Pool: neonMod.Pool,
    }));
  }
  return _neonServerlessDrizzle;
}

function drizzleRawQuery(text: string, params: unknown[] = []) {
  const query = sql.raw(text);
  query.toQuery = () => ({ sql: text, params });
  return query;
}

function terminateNeonTransactionConnection(transaction: any): void {
  const client = transaction.session?.client;
  const stream = client?.connection?.stream;
  if (
    typeof client?.release === "function" &&
    typeof stream?.destroy === "function"
  ) {
    stream.destroy();
  }
}

async function withTransactionStatementTimeout<T>(
  transaction: any,
  run: () => T | Promise<T>,
): Promise<T> {
  const timeoutMs = dbOpTimeoutMs();
  const statementTimeoutMs = postgresStatementTimeoutMs(timeoutMs);
  const timeoutSql = `SELECT set_config('statement_timeout', CASE WHEN current_setting('statement_timeout')::interval <= interval '0' OR current_setting('statement_timeout')::interval > interval '${statementTimeoutMs}ms' THEN '${statementTimeoutMs}ms' ELSE current_setting('statement_timeout') END, true)`;
  let timedOut = false;
  let setupQuery: Promise<unknown> | undefined;
  try {
    await withDbTimeout(
      "query",
      () =>
        (setupQuery = Promise.resolve(
          transaction.execute(drizzleRawQuery(timeoutSql)),
        )),
      timeoutMs,
      () => {
        timedOut = true;
        terminateNeonTransactionConnection(transaction);
      },
      { sql: timeoutSql },
    );
  } catch (err) {
    if (timedOut && setupQuery) await setupQuery.catch(() => {});
    throw err;
  }
  throwIfCurrentActionAborted();
  return await run();
}

type DrizzleTransactionQueryQueue = {
  pending: Promise<void>;
  parent?: DrizzleTransactionQueryQueue;
  active: boolean;
  nestedTransactionActive: boolean;
};
type ActiveDrizzleTransactionScope = {
  queue: DrizzleTransactionQueryQueue;
  transaction: any;
  parent?: ActiveDrizzleTransactionScope;
};
const activeDrizzleTransactionScope =
  new AsyncLocalStorage<ActiveDrizzleTransactionScope>();

function createDrizzleTransactionQueryQueue(
  parent?: DrizzleTransactionQueryQueue,
): DrizzleTransactionQueryQueue {
  return {
    pending: Promise.resolve(),
    parent,
    active: true,
    nestedTransactionActive: false,
  };
}

function assertDrizzleTransactionQueryQueueActive(
  queue: DrizzleTransactionQueryQueue,
): void {
  for (
    let current: DrizzleTransactionQueryQueue | undefined = queue;
    current;
    current = current.parent
  ) {
    if (!current.active) {
      throw new Error(
        "Cannot use a database handle after its transaction has completed",
      );
    }
  }
}

async function closeDrizzleTransactionQueryQueue(
  queue: DrizzleTransactionQueryQueue,
): Promise<void> {
  queue.active = false;
  await queue.pending;
}

function activeDrizzleTransactionScopeForQueue(
  queue?: DrizzleTransactionQueryQueue,
): ActiveDrizzleTransactionScope | undefined {
  const activeScope = activeDrizzleTransactionScope.getStore();
  if (!queue) {
    if (activeScope)
      assertDrizzleTransactionQueryQueueActive(activeScope.queue);
    return activeScope;
  }
  assertDrizzleTransactionQueryQueueActive(queue);
  for (let scope = activeScope; scope; scope = scope.parent) {
    assertDrizzleTransactionQueryQueueActive(scope.queue);
    for (
      let current: DrizzleTransactionQueryQueue | undefined = scope.queue;
      current;
      current = current.parent
    ) {
      if (current !== queue) continue;
      if (scope !== activeScope) {
        throw new Error(
          "Cannot use a database handle from an enclosing transaction while an independent transaction is active",
        );
      }
      return scope;
    }
  }
  return undefined;
}

function runInActiveDrizzleTransactionScope<T>(
  scope: Omit<ActiveDrizzleTransactionScope, "parent">,
  run: () => T,
): T {
  return activeDrizzleTransactionScope.run(
    { ...scope, parent: activeDrizzleTransactionScope.getStore() },
    run,
  );
}

function acquireDrizzleTransactionQuery(
  queue: DrizzleTransactionQueryQueue,
): Promise<() => void> {
  const previous = queue.pending;
  let release!: () => void;
  queue.pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  return previous.then(() => release);
}

async function withDrizzleTransactionQuery<T>(
  queue: DrizzleTransactionQueryQueue | undefined,
  run: () => Promise<T>,
): Promise<T> {
  throwIfCurrentActionAborted();
  const activeScope = activeDrizzleTransactionScopeForQueue(queue);
  const activeQueue = activeScope?.queue ?? queue;
  if (!activeQueue) return await run();
  if (activeQueue.nestedTransactionActive) {
    throw new Error(
      "Cannot use a transaction handle while its nested transaction is active",
    );
  }
  const release = await acquireDrizzleTransactionQuery(activeQueue);
  try {
    const currentQueue =
      activeDrizzleTransactionScopeForQueue(queue)?.queue ?? queue;
    throwIfCurrentActionAborted();
    if (currentQueue?.nestedTransactionActive) {
      throw new Error(
        "Cannot use a transaction handle while its nested transaction is active",
      );
    }
    return await run();
  } finally {
    release();
  }
}

function scopeDrizzlePreparedQuery(
  prepared: any,
  queue: DrizzleTransactionQueryQueue | undefined,
  sourceSession: any,
  prepareArgs: unknown[],
) {
  let hasToken = false;
  let token: unknown;
  const resolvePrepared = (target: any) => {
    const activeScope = activeDrizzleTransactionScopeForQueue(queue);
    const session = activeScope?.transaction.session;
    if (!session || session === sourceSession) return target;
    const rebound = session.prepareQuery(...prepareArgs);
    if (hasToken) rebound.setToken?.(token);
    return rebound;
  };

  const scoped = new Proxy(prepared, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      if (prop === "setToken" && typeof value === "function") {
        return (nextToken: unknown) => {
          hasToken = true;
          token = nextToken;
          value.call(target, nextToken);
          return scoped;
        };
      }
      if (
        (prop === "execute" || prop === "all" || prop === "values") &&
        typeof value === "function"
      ) {
        return (...args: unknown[]) =>
          withDrizzleTransactionQuery(queue, () => {
            noteSqlStatement(
              (prepareArgs[0] as { sql?: unknown } | undefined)?.sql,
            );
            const current = resolvePrepared(target);
            return current[prop].apply(current, args);
          });
      }
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  return scoped;
}

function scopeDrizzleSessionQueries(
  session: any,
  queue: DrizzleTransactionQueryQueue | undefined,
) {
  return new Proxy(session, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, target);
      if (prop === "prepareQuery" && typeof value === "function") {
        return (...args: unknown[]) => {
          const activeScope = activeDrizzleTransactionScopeForQueue(queue);
          const queryQueue = queue ?? activeScope?.queue;
          const querySession = activeScope?.transaction.session ?? target;
          const prepared = querySession.prepareQuery(...args);
          return scopeDrizzlePreparedQuery(
            prepared,
            queryQueue,
            querySession,
            args,
          );
        };
      }
      if (
        (prop === "query" || prop === "queryObjects") &&
        typeof value === "function"
      ) {
        return (...args: unknown[]) =>
          withDrizzleTransactionQuery(queue, () => {
            noteSqlStatement(args[0]);
            const activeScope = activeDrizzleTransactionScopeForQueue(queue);
            const querySession = activeScope?.transaction.session ?? target;
            return querySession[prop].apply(querySession, args);
          });
      }
      return typeof value === "function" ? value.bind(receiver) : value;
    },
  });
}

function scopeDrizzleRelationalPreparedQuery(
  prepared: any,
  getQuery: () => any,
  queue: DrizzleTransactionQueryQueue | undefined,
  prepareArgs: unknown[],
  initialToken?: { value: unknown },
) {
  let hasToken = initialToken !== undefined;
  let token = initialToken?.value;
  const scoped = new Proxy(prepared, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      if (prop === "setToken" && typeof value === "function") {
        return (nextToken: unknown) => {
          hasToken = true;
          token = nextToken;
          value.call(target, nextToken);
          return scoped;
        };
      }
      if (
        (prop === "execute" || prop === "all" || prop === "values") &&
        typeof value === "function"
      ) {
        return (...args: unknown[]) =>
          withDrizzleTransactionQuery(queue, () => {
            const current = getQuery().prepare(...prepareArgs);
            if (hasToken) current.setToken?.(token);
            return current[prop].apply(current, args);
          });
      }
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  return scoped;
}

function scopeDrizzleRelationalQuery(
  query: any,
  getQuery: () => any,
  queue: DrizzleTransactionQueryQueue | undefined,
  transactionSession?: any,
) {
  let hasToken = false;
  let token: unknown;
  const getScopedQuery = () => {
    const current = getQuery();
    const activeScope = activeDrizzleTransactionScopeForQueue(queue);
    if (transactionSession || activeScope) {
      current.session =
        activeScope?.transaction.session ??
        transactionSession ??
        current.session;
    }
    return current;
  };
  const execute = (...args: unknown[]) =>
    withDrizzleTransactionQuery(queue, () => {
      const current = getScopedQuery();
      if (hasToken) current.setToken?.(token);
      return current.execute(...args);
    });
  const scoped = new Proxy(query, {
    get(target, prop) {
      const value = Reflect.get(target, prop, target);
      if (prop === "setToken" && typeof value === "function") {
        return (nextToken: unknown) => {
          hasToken = true;
          token = nextToken;
          value.call(target, nextToken);
          return scoped;
        };
      }
      if (prop === "execute" && typeof value === "function") return execute;
      if (prop === "then" && typeof value === "function") {
        return (onFulfilled: unknown, onRejected: unknown) =>
          execute().then(onFulfilled as any, onRejected as any);
      }
      if (prop === "catch" && typeof value === "function") {
        return (onRejected: unknown) => execute().catch(onRejected as any);
      }
      if (prop === "finally" && typeof value === "function") {
        return (onFinally: unknown) => execute().finally(onFinally as any);
      }
      if (prop === "prepare" && typeof value === "function") {
        return (...args: unknown[]) => {
          const current = getScopedQuery();
          return scopeDrizzleRelationalPreparedQuery(
            current.prepare(...args),
            getScopedQuery,
            queue,
            args,
            hasToken ? { value: token } : undefined,
          );
        };
      }
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
  return scoped;
}

function scopeDrizzleRelationalQueries(
  queries: any,
  transaction: any,
  queue: DrizzleTransactionQueryQueue,
) {
  return new Proxy(queries, {
    get(target, tableName) {
      const builder = Reflect.get(target, tableName, target);
      if (!builder || typeof builder !== "object") return builder;
      return new Proxy(builder, {
        get(builderTarget, method) {
          const value = Reflect.get(builderTarget, method, builderTarget);
          if (
            (method !== "findFirst" && method !== "findMany") ||
            typeof value !== "function"
          ) {
            return typeof value === "function"
              ? value.bind(builderTarget)
              : value;
          }
          return (...args: unknown[]) => {
            const getQuery = () => {
              const activeScope = activeDrizzleTransactionScopeForQueue(queue);
              const activeTransaction = activeScope?.transaction ?? transaction;
              return activeTransaction.query[tableName][method](...args);
            };
            return scopeDrizzleRelationalQuery(getQuery(), getQuery, queue);
          };
        },
      });
    },
  });
}

function scopeDrizzleRootRelationalQueries(
  queries: any,
  queue?: DrizzleTransactionQueryQueue,
  transactionSession?: any,
) {
  return new Proxy(queries, {
    get(target, tableName) {
      const builder = Reflect.get(target, tableName, target);
      if (!builder || typeof builder !== "object") return builder;
      return new Proxy(builder, {
        get(builderTarget, method) {
          const value = Reflect.get(builderTarget, method, builderTarget);
          if (
            (method !== "findFirst" && method !== "findMany") ||
            typeof value !== "function"
          ) {
            return typeof value === "function"
              ? value.bind(builderTarget)
              : value;
          }
          return (...args: unknown[]) => {
            const activeScope = activeDrizzleTransactionScopeForQueue(queue);
            const queryQueue = queue ?? activeScope?.queue;
            const querySession =
              activeScope?.transaction.session ?? transactionSession;
            const getQuery = () => value.apply(builderTarget, args);
            return scopeDrizzleRelationalQuery(
              getQuery(),
              getQuery,
              queryQueue,
              querySession,
            );
          };
        },
      });
    },
  });
}

async function withNestedDrizzleTransaction<T>(
  transaction: any,
  queue: DrizzleTransactionQueryQueue,
  run: (
    nested: any,
    nestedQueue: DrizzleTransactionQueryQueue,
  ) => T | Promise<T>,
): Promise<T> {
  const activeScope = activeDrizzleTransactionScopeForQueue(queue);
  const activeQueue = activeScope?.queue ?? queue;
  const activeTransaction = activeScope?.transaction ?? transaction;
  return await withDrizzleTransactionQuery(activeQueue, async () => {
    activeQueue.nestedTransactionActive = true;
    try {
      return await activeTransaction.transaction(async (nested: any) => {
        const nestedQueue = createDrizzleTransactionQueryQueue(activeQueue);
        try {
          await withTransactionStatementTimeout(nested, () => undefined);
          throwIfCurrentActionAborted();
          const result = await runInActiveDrizzleTransactionScope(
            { queue: nestedQueue, transaction: nested },
            () => run(nested, nestedQueue),
          );
          throwIfCurrentActionAborted();
          return result;
        } finally {
          await closeDrizzleTransactionQueryQueue(nestedQueue);
        }
      });
    } finally {
      activeQueue.nestedTransactionActive = false;
    }
  });
}

function drizzleTransactionExec(
  transaction: any,
  queryQueue = createDrizzleTransactionQueryQueue(),
): DbExec {
  // raw-sql-ok: bind fragment values before adapter execution.
  const executeStatement = async (
    statement: DbExecInput,
    remainingMs: () => number,
    timedOut: () => boolean,
  ) => {
    const query =
      typeof statement === "string" ? { sql: statement, args: [] } : statement;
    const postgresSql = isSqlFragment(statement)
      ? toPostgresParams(query.sql, getSqlFragmentParameterOffsets(statement))
      : toPostgresParams(query.sql);
    const args = (query.args ?? []).map((arg) => arg ?? null);
    const prepared = drizzleRawQuery(postgresSql, args);

    if (!hasExplicitDbTimeout(statement)) {
      return await transaction.execute(prepared);
    }

    const currentTimeout = await transaction.execute(
      drizzleRawQuery(
        "SELECT current_setting('statement_timeout') AS statement_timeout",
      ),
    );
    const currentRows = Array.isArray(currentTimeout)
      ? currentTimeout
      : currentTimeout?.rows;
    const previousTimeout = currentRows?.[0]?.statement_timeout;
    if (typeof previousTimeout !== "string") {
      throw new Error("Could not read the active statement timeout");
    }
    throwIfCurrentActionAborted();
    if (timedOut()) return undefined;

    await transaction.execute(
      drizzleRawQuery(
        `SET LOCAL statement_timeout = ${postgresStatementTimeoutMs(remainingMs())}`,
      ),
    );
    const restoreTimeout = () =>
      transaction.execute(
        drizzleRawQuery("SELECT set_config('statement_timeout', $1, true)", [
          previousTimeout,
        ]),
      );
    if (timedOut()) {
      // Keep the transaction open until this reset finishes or rollback releases the local setting.
      await restoreTimeout().catch(() => {});
      return undefined;
    }
    try {
      throwIfCurrentActionAborted();
    } catch (err) {
      await restoreTimeout().catch(() => {});
      throw err;
    }

    let queryResult: any;
    let queryError: unknown;
    let queryFailed = false;
    try {
      throwIfCurrentActionAborted();
      queryResult = await transaction.execute(prepared);
    } catch (err) {
      queryFailed = true;
      queryError = err;
    }
    try {
      await restoreTimeout();
    } catch (err) {
      if (!queryFailed) throw err;
    }
    if (queryFailed) throw queryError;
    return queryResult;
  };

  // raw-sql-ok: this is the typed-fragment execution boundary.
  const execute = async (statement: DbExecInput) => {
    const query = typeof statement === "string" ? statement : statement.sql;
    const { timeoutMs } = dbExecQueryBudget(statement);
    const startedAt = Date.now();
    const remainingMs = () => Math.max(1, timeoutMs - (Date.now() - startedAt));
    let timedOut = false;
    let started = false;
    let inFlight: Promise<any> | undefined;
    let result: any;
    try {
      // raw-sql-ok: forwards a Drizzle-prepared query to the database observer.
      result = await withDbTimeout(
        "query",
        () => {
          inFlight = withDrizzleTransactionQuery(queryQueue, () => {
            if (timedOut) return Promise.resolve(undefined);
            throwIfCurrentActionAborted();
            noteSqlStatement(query);
            started = true;
            return executeStatement(statement, remainingMs, () => timedOut);
          });
          return inFlight;
        },
        timeoutMs,
        () => {
          timedOut = true;
          if (started) terminateNeonTransactionConnection(transaction);
        },
        { sql: query, noteStatement: false },
      );
    } catch (err) {
      // A caller can catch the timeout and continue, so drain any query already sent.
      if (timedOut && started && inFlight) await inFlight.catch(() => {});
      throw annotateMissingTable(err, statement);
    }

    const rows = Array.isArray(result) ? result : result?.rows;
    if (!Array.isArray(rows)) {
      throw new Error("Drizzle transaction query returned no row array");
    }
    return {
      rows,
      rowsAffected:
        result.rowCount ?? result.count ?? result.affectedRows ?? rows.length,
    };
  };
  const exec: DbExec = {
    execute,
  };

  exec.atomicBatch = async (statements) => {
    const results = [];
    for (const statement of statements)
      results.push(await exec.execute(statement));
    return results;
  };

  if (typeof transaction.transaction === "function") {
    exec.transaction = (run) =>
      withNestedDrizzleTransaction(transaction, queryQueue, (nested, queue) => {
        const nestedExec = drizzleTransactionExec(nested, queue);
        return withDbExec(nestedExec, () => run(nestedExec));
      });
  }

  return markDrizzleTransactionExec(exec);
}

function scopeDbExecToDrizzleTransactions<T extends object>(
  db: T,
  queryQueue?: DrizzleTransactionQueryQueue,
  pool?: object,
  getActivePool?: () => object,
): T {
  return new Proxy(db, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, target);
      if (prop === "transaction" && typeof value === "function") {
        return (run: unknown, ...args: unknown[]) => {
          if (typeof run !== "function") {
            return value.apply(target, [run, ...args]);
          }
          throwIfCurrentActionAborted();
          if (!queryQueue) {
            if (activeDrizzleTransactionScopeForQueue()) {
              throw new Error(
                "Cannot start a root transaction while another transaction is active; use the transaction handle to create a savepoint",
              );
            }
            const transactionQueue = createDrizzleTransactionQueryQueue();
            return value.apply(target, [
              async (transaction: any) => {
                try {
                  return await withTransactionStatementTimeout(
                    transaction,
                    async () => {
                      const result = await runHoldingPoolConnection(
                        getActivePool?.() ?? pool,
                        () =>
                          withDbExec(
                            drizzleTransactionExec(
                              transaction,
                              transactionQueue,
                            ),
                            () =>
                              runInActiveDrizzleTransactionScope(
                                { queue: transactionQueue, transaction },
                                () =>
                                  (run as (transaction: unknown) => unknown)(
                                    scopeDbExecToDrizzleTransactions(
                                      transaction,
                                      transactionQueue,
                                    ),
                                  ),
                              ),
                          ),
                      );
                      throwIfCurrentActionAborted();
                      return result;
                    },
                  );
                } finally {
                  await closeDrizzleTransactionQueryQueue(transactionQueue);
                }
              },
              ...args,
            ]);
          }

          return withNestedDrizzleTransaction(
            target,
            queryQueue,
            (transaction, nestedQueue) =>
              withDbExec(drizzleTransactionExec(transaction, nestedQueue), () =>
                (run as (transaction: unknown) => unknown)(
                  scopeDbExecToDrizzleTransactions(transaction, nestedQueue),
                ),
              ),
          );
        };
      }
      if (prop === "session" && value) {
        const activeScope = activeDrizzleTransactionScopeForQueue(queryQueue);
        return scopeDrizzleSessionQueries(
          value,
          queryQueue ?? activeScope?.queue,
        );
      }
      if (prop === "query" && queryQueue && value) {
        return scopeDrizzleRelationalQueries(value, target, queryQueue);
      }
      if (prop === "query" && value) {
        const activeScope = activeDrizzleTransactionScopeForQueue();
        return scopeDrizzleRootRelationalQueries(
          value,
          activeScope?.queue,
          activeScope?.transaction.session,
        );
      }
      return typeof value === "function" ? value.bind(receiver) : value;
    },
  });
}

/**
 * Routes `getDb()` and `getDbExec()` calls made inside a root transaction of
 * `db` onto that transaction, and marks the transaction as holding `pool`'s
 * connection. `pool` is the shared pool `db` was built over.
 *
 * TRAP: every Drizzle instance built over a shared pool needs this. One that
 * does not leaves a callback inside its transaction asking the same pool for a
 * second connection, which on a one-connection pool never arrives.
 */
export function scopeDbToPoolTransactions<T extends object>(
  db: T,
  pool: object,
  getActivePool?: () => object,
): T {
  return scopeDbExecToDrizzleTransactions(db, undefined, pool, getActivePool);
}

/**
 * Returns true when a SQL string starts with a SELECT-class verb.
 * Used by the Neon resilience wrapper to decide retry safety:
 *   - reads (SELECT) → retryable on any connection-class error
 *   - writes (INSERT/UPDATE/DELETE/…) → only retryable on errors that
 *     provably occurred BEFORE the statement was sent (e.g. an acquire /
 *     connect timeout). Post-send write failures must propagate to the caller
 *     to avoid double-execution.
 */
export function isSqlRead(sql: string): boolean {
  return /^\s*(SELECT|WITH\s)/i.test(sql);
}

const NEON_IDLE_IN_TRANSACTION_TIMEOUT_SQL =
  "SET LOCAL idle_in_transaction_session_timeout = 30000";

function queryText(sql: unknown): string {
  if (typeof sql === "string") return sql;
  if (sql && typeof sql === "object" && "text" in sql) {
    const text = (sql as { text?: unknown }).text;
    return typeof text === "string" ? text : "";
  }
  return "";
}

function isBeginQuery(sql: unknown): boolean {
  return /^\s*BEGIN(?:\s|$)/i.test(queryText(sql));
}

function guardNeonTransactionClient<
  T extends { query: (...args: any[]) => any },
>(client: T): T {
  return new Proxy(client, {
    get(target, prop) {
      if (prop !== "query") {
        const value = (target as any)[prop];
        return typeof value === "function" ? value.bind(target) : value;
      }

      return (...args: any[]) => {
        const sql = args[0];
        if (!isBeginQuery(sql)) return target.query(...args);

        const text = queryText(sql).replace(/;\s*$/, "");
        return target.query(`${text}; ${NEON_IDLE_IN_TRANSACTION_TIMEOUT_SQL}`);
      };
    },
  });
}

export function buildResilientNeonPool<
  T extends {
    connect(): Promise<any>;
    query(...args: any[]): Promise<any>;
    end(): Promise<void>;
    on(event: string, listener: (...args: any[]) => void): unknown;
  },
>(pool: T, getActivePool: () => object = () => pool): T {
  const resilientQuery = async (
    sql: string | { text?: unknown },
    args?: any[],
  ): Promise<{ rows: unknown[]; rowCount?: number }> => {
    const sqlText =
      typeof sql === "string"
        ? sql
        : typeof sql?.text === "string"
          ? sql.text
          : "";
    const isRead = isSqlRead(sqlText);
    const startedAt = Date.now();

    const runAttempt = async (): Promise<{
      rows: unknown[];
      rowCount?: number;
    }> => {
      assertPoolConnectionAvailable(getActivePool(), "A database query");
      let acquireTimedOut = false;
      const client = await withDbTimeout(
        "connect",
        () =>
          pool.connect().then((c: any) => {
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

      try {
        const result = await withDbTimeout(
          "query",
          () =>
            (args === undefined
              ? client.query(sql)
              : client.query(sql, args)) as Promise<{
              rows: unknown[];
              rowCount?: number;
            }>,
          dbOpTimeoutMs(),
          () => releaseClient(true),
          { sql: sqlText },
        );
        releaseClient();
        return result;
      } catch (err) {
        releaseClient(isConnectionError(err) ? true : undefined);
        throw err;
      }
    };

    if (isRead) {
      return retryOnConnectionError(runAttempt);
    }

    try {
      return await runAttempt();
    } catch (err) {
      if (
        isConnectionError(err) &&
        (err as any)?.code === "CONNECT_TIMEOUT" &&
        hasRetryBudgetFor(startedAt)
      ) {
        return runAttempt();
      }
      throw err;
    }
  };

  return new Proxy(pool, {
    get(target, prop) {
      if (prop === "query") return resilientQuery;
      if (prop === "connect") {
        return (...args: any[]) =>
          retryOnConnectionError(async () => {
            assertPoolConnectionAvailable(
              getActivePool(),
              "A database connection",
            );
            let acquireTimedOut = false;
            const client = await withDbTimeout<any>(
              "connect",
              () =>
                (target as any).connect(...args).then((client: any) => {
                  if (acquireTimedOut) client.release();
                  return client;
                }),
              dbOpTimeoutMs(),
              () => {
                acquireTimedOut = true;
              },
            );
            return guardNeonTransactionClient(client);
          });
      }
      const val = (target as any)[prop];
      return typeof val === "function" ? val.bind(target) : val;
    },
  }) as T;
}

export function buildResilientPostgresJsClient<
  T extends {
    unsafe(query: string, params?: any[], options?: any): any;
  },
>(client: T, getActivePool: () => object = () => client): T {
  const wrapUnsafe = (query: string, params?: any[], options?: any) => {
    const isRead = isSqlRead(query);

    const runAttempt = (mode: "rows" | "values") => async (): Promise<any> => {
      throwIfCurrentActionAborted();
      assertPoolConnectionAvailable(getActivePool(), "A database query");
      const pending = client.unsafe(query, params, options);
      return withDbTimeout(
        "query",
        async () => (mode === "values" ? pending.values() : pending),
        dbOpTimeoutMs(),
        () => {
          try {
            pending.cancel?.();
          } catch {
            // ignore — cancellation is advisory
          }
        },
        { sql: query },
      );
    };

    const execute = async (mode: "rows" | "values"): Promise<any> => {
      if (isRead) return retryOnConnectionError(runAttempt(mode));
      const startedAt = Date.now();
      try {
        return await runAttempt(mode)();
      } catch (err) {
        if (
          isConnectionError(err) &&
          (err as any)?.code === "CONNECT_TIMEOUT" &&
          hasRetryBudgetFor(startedAt)
        ) {
          return runAttempt(mode)();
        }
        throw err;
      }
    };

    return {
      then: (onFulfilled?: any, onRejected?: any) =>
        execute("rows").then(onFulfilled, onRejected),
      catch: (onRejected?: any) => execute("rows").catch(onRejected),
      finally: (onFinally?: any) => execute("rows").finally(onFinally),
      values: () => execute("values"),
    };
  };

  return new Proxy(client as any, {
    get(target, prop) {
      if (prop === "unsafe") return wrapUnsafe;
      const val = target[prop];
      return typeof val === "function" ? val.bind(target) : val;
    },
  }) as T;
}

export function isNeonUrl(url: string): boolean {
  return /\.neon\.tech([:/?]|$)/.test(url);
}

const lazyQueryChains = new WeakMap<
  object,
  Array<{ prop: string | symbol; args?: unknown[] }>
>();
// Chain steps are shared by derived proxies and by offline and connected replay.
const callbackResults = new WeakMap<object, Map<number, { value: unknown }>>();

function assertAppSchemaConsistency(schemaObj: Record<string, unknown>): void {
  let firstDeclared: AppDbSchema | undefined;
  const uniqueNames = new Set<string>();
  for (const value of Object.values(schemaObj)) {
    if (!isAppDbSchema(value)) continue;
    firstDeclared ??= value;
    uniqueNames.add(value.schemaName);
  }
  const configured = getAppConfig().database.schema;
  if (!firstDeclared) {
    for (const [key, value] of Object.entries(schemaObj)) {
      if (is(value, PgTable)) {
        const config = getTableConfig(value);
        const tableSchema = config.schema ?? DEFAULT_DB_SCHEMA;
        if (tableSchema !== configured) {
          throw new Error(
            configured === DEFAULT_DB_SCHEMA
              ? `App PostgreSQL schema mismatch: defineAppConfig({ database: { schema } }) defaults to "${DEFAULT_DB_SCHEMA}", but table "${key}" (${config.name}) targets PostgreSQL schema "${tableSchema}". Configure defineAppConfig({ database: { schema: "${tableSchema}" } }) or define the table in "${DEFAULT_DB_SCHEMA}".`
              : `App PostgreSQL schema mismatch: defineAppConfig({ database: { schema: "${configured}" } }) is configured, but table "${key}" (${config.name}) targets PostgreSQL schema "${tableSchema}". Define app tables with defineAppSchema("${configured}").table(...).`,
          );
        }
      } else if (isPgEnum(value)) {
        const enumSchema = value.schema ?? DEFAULT_DB_SCHEMA;
        if (enumSchema !== configured) {
          throw new Error(
            configured === DEFAULT_DB_SCHEMA
              ? `App PostgreSQL schema mismatch: defineAppConfig({ database: { schema } }) defaults to "${DEFAULT_DB_SCHEMA}", but enum "${key}" (${value.enumName}) targets PostgreSQL schema "${enumSchema}". Configure defineAppConfig({ database: { schema: "${enumSchema}" } }) or define the enum in "${DEFAULT_DB_SCHEMA}".`
              : `App PostgreSQL schema mismatch: defineAppConfig({ database: { schema: "${configured}" } }) is configured, but enum "${key}" (${value.enumName}) targets PostgreSQL schema "${enumSchema}". Define app enums with defineAppSchema("${configured}").enum(...).`,
          );
        }
      }
    }
    return;
  }

  if (uniqueNames.size > 1) {
    throw new Error(
      `Multiple distinct app PostgreSQL schemas declared in one database schema module: ${[...uniqueNames].sort().join(", ")}. Export exactly one defineAppSchema(...) per app.`,
    );
  }

  const expected = firstDeclared.schemaName;
  for (const [key, value] of Object.entries(schemaObj)) {
    if (is(value, PgTable)) {
      const config = getTableConfig(value);
      const tableSchema = config.schema ?? DEFAULT_DB_SCHEMA;
      if (tableSchema !== expected) {
        throw new Error(
          `Table "${key}" (${config.name}) targets PostgreSQL schema "${tableSchema}", expected "${expected}". Define app tables with appSchema.table(...) or appSchema.createSharesTable(...) so all app tables stay in one schema.`,
        );
      }
    } else if (isPgEnum(value)) {
      const enumSchema = value.schema ?? DEFAULT_DB_SCHEMA;
      if (enumSchema !== expected) {
        throw new Error(
          `Enum "${key}" (${value.enumName}) targets PostgreSQL schema "${enumSchema}", expected "${expected}". Define app enums with appSchema.enum(...) so all app types stay in one schema.`,
        );
      }
    }
  }

  if (configured !== expected) {
    throw new Error(
      `App PostgreSQL schema mismatch: defineAppConfig({ database: { schema: "${configured}" } }) does not match defineAppSchema("${expected}").`,
    );
  }
}

export function createGetDb<T extends Record<string, unknown>>(
  schema: T,
  options?: { frameworkStore?: boolean },
) {
  let _db: any;
  let _dbReady: Promise<any> | undefined;
  let _dbGeneration = 0;
  let dependenciesReady = 0;
  let dependenciesPending: Promise<void> | undefined;

  // The Drizzle instance is bound to a shared pool, so a `closeDbExec()` (test
  // teardown, script cleanup) must invalidate it rather than leave this store
  // issuing queries on a closed pool. Registered lazily from the pooled
  // branches only — `createGetDb` is called at module scope by every store, and
  // core's specs widely mock `db/client.js`.
  let _closeHookRegistered = false;
  let _dbExecCloseHookRegistered = false;
  const resetDbHandle = () => {
    _dbGeneration += 1;
    _db = undefined;
    _dbReady = undefined;
    dependenciesReady = 0;
    dependenciesPending = undefined;
  };
  function resetOnPoolClose(driver?: string, url?: string): void {
    if (_closeHookRegistered) return;
    _closeHookRegistered = true;
    onSharedDbPoolsClosed(resetDbHandle);
    if (driver && url) {
      onSharedDbPoolReplaced(driver, url, resetDbHandle);
    }
  }
  function resetOnDbExecClose(): void {
    if (_dbExecCloseHookRegistered) return;
    _dbExecCloseHookRegistered = true;
    // Nitro can close this worker's PGlite client before the process exits.
    onDbClientsClosing(() => {
      resetDbHandle();
      _dbExecCloseHookRegistered = false;
    });
  }

  function trackInit(
    initialize: (isCurrent: () => boolean) => Promise<any>,
  ): Promise<any> {
    const generation = _dbGeneration;
    let ready!: Promise<any>;
    const isCurrent = () => generation === _dbGeneration && _dbReady === ready;
    ready = Promise.resolve()
      .then(() => initialize(isCurrent))
      .then((db) => {
        if (!isCurrent()) {
          throw new Error("Database initialization was invalidated by reset");
        }
        _db = db;
        return db;
      })
      .catch((err) => {
        if (isCurrent()) _dbReady = undefined;
        throw err;
      });
    _dbReady = ready;
    ready.catch(() => {});
    return ready;
  }

  function startInit(): Promise<any> {
    if (_dbReady) return _dbReady;

    try {
      assertHostedRuntimeDatabase();
      if (!options?.frameworkStore) {
        assertAppSchemaConsistency(schema);
      }
    } catch (err) {
      return trackInit(() => Promise.reject(err));
    }

    const url = getRuntimeDatabaseUrl("pglite:./data/pglite");

    if (isPgliteUrl(url)) {
      resetOnDbExecClose();
      return trackInit(async (isCurrent) => {
        const { drizzle } = await loadPgliteDrizzle();
        if (!isCurrent()) {
          throw new Error("Database initialization was invalidated by reset");
        }
        const client = await getPgliteClient(url);
        if (!isCurrent()) {
          throw new Error("Database initialization was invalidated by reset");
        }
        return drizzle({ client: pgliteDrizzleClient(url, client), schema });
      });
    }

    if (isNeonUrl(url)) {
      resetOnPoolClose("neon", url);
      return trackInit(async (isCurrent) => {
        const { drizzle, Pool } = await getNeonServerlessDrizzle();
        if (!isCurrent()) {
          throw new Error("Database initialization was invalidated by reset");
        }
        const rawPool = sharedDbPool(
          "neon",
          url,
          () => new Pool({ connectionString: url, ...neonPoolOptions() }),
        );
        const getActivePool = () => resolveSharedDbPool("neon", url, rawPool);
        guardNeonPool(rawPool, url);
        const pool = buildResilientNeonPool(rawPool, getActivePool);
        return scopeDbToPoolTransactions(
          drizzle(pool, { schema }),
          rawPool,
          getActivePool,
        );
      });
    }

    resetOnPoolClose("postgres-js", url);
    return trackInit(async (isCurrent) => {
      const { drizzle, postgres } = await getPgDrizzle();
      if (!isCurrent()) {
        throw new Error("Database initialization was invalidated by reset");
      }
      const client = sharedDbPool("postgres-js", url, () =>
        postgres(url, pgPoolOptions(url)),
      );
      const getActivePool = () =>
        resolveSharedDbPool("postgres-js", url, client);
      return scopeDbToPoolTransactions(
        drizzle(buildResilientPostgresJsClient(client, getActivePool), {
          schema,
        }),
        client,
        getActivePool,
      );
    });
  }

  function isSelectChain(
    chain: Array<{ prop: string | symbol; args?: unknown[] }>,
  ): boolean {
    const first = chain[0]?.prop;
    const select = first === "with" ? chain[1]?.prop : first;
    return (
      select === "select" ||
      select === "selectDistinct" ||
      select === "selectDistinctOn"
    );
  }

  function resolveOfflineQuery(query: unknown): unknown {
    const lazyChain =
      (typeof query === "function" || (typeof query === "object" && query)) &&
      lazyQueryChains.get(query);
    if (!lazyChain) return query;
    const replayed = replayChainOffline(lazyChain);
    if (replayed) return replayed;
    throw new Error(
      "getDb(): accessed an unresolved query chain synchronously. " +
        "Only select-style query chains can be embedded as a subquery " +
        "before the database is ready; await the database handle " +
        "(await getDb()) before constructing the query.",
    );
  }

  function resolveChainArgs(
    chain: Array<{ prop: string | symbol; args?: unknown[] }>,
    step: { prop: string | symbol; args?: unknown[] },
  ): unknown[] {
    const args = step.args ?? [];
    const select = isSelectChain(chain);
    const cte = chain[0]?.prop === "$with" && step.prop === "as";
    const setOperator =
      select &&
      (step.prop === "union" ||
        step.prop === "unionAll" ||
        step.prop === "intersect" ||
        step.prop === "intersectAll" ||
        step.prop === "except" ||
        step.prop === "exceptAll");
    const callbackIndex =
      cte ||
      setOperator ||
      (select &&
        (step.prop === "where" ||
          step.prop === "having" ||
          step.prop === "groupBy" ||
          step.prop === "orderBy"))
        ? 0
        : select &&
            typeof step.prop === "string" &&
            /^(?:left|right|inner|full)Join(?:Lateral)?$/.test(step.prop)
          ? 1
          : -1;
    return args.map((argument, index) => {
      if (index !== callbackIndex) return argument;
      const queryArgument = cte || setOperator;
      const resolved = queryArgument ? resolveOfflineQuery(argument) : argument;
      if (typeof resolved !== "function") return resolved;
      return (...callbackArgs: unknown[]) => {
        let results = callbackResults.get(step);
        if (!results) {
          results = new Map();
          callbackResults.set(step, results);
        }
        const cached = results.get(index);
        if (cached) return cached.value;
        const value = resolved(...callbackArgs);
        const result = queryArgument ? resolveOfflineQuery(value) : value;
        results.set(index, { value: result });
        return result;
      };
    });
  }

  // A select chain embedded as a subquery only needs its SQL, which a
  // connection-less QueryBuilder of the same dialect can build. Anything else
  // (inserts, relational queries, ...) cannot be answered offline.
  function replayChainOffline(
    chain: Array<{ prop: string | symbol; args?: unknown[] }>,
  ): Record<string | symbol, unknown> | undefined {
    const first = chain[0]?.prop;
    if (
      !isSelectChain(chain) &&
      !(first === "$with" && chain.length === 2 && chain[1]?.prop === "as")
    ) {
      return undefined;
    }
    // QueryBuilder.with() drops the WITH list for distinct selects; PgDatabase's
    // builders preserve it and remain connection-less until execution.
    let result: unknown =
      first === "with"
        ? new PgDatabase(new PgDialect(), undefined as never, undefined)
        : new QueryBuilder();
    for (const step of chain) {
      if (step.prop === "execute") return undefined;
      if (result == null || !(step.prop in Object(result))) return undefined;
      const target = result as Record<string | symbol, unknown>;
      const val = target[step.prop];
      const args = resolveChainArgs(chain, step);
      result = typeof val === "function" ? val.apply(target, args) : val;
    }
    return result as Record<string | symbol, unknown> | undefined;
  }

  function createLazyProxy(
    ready: Promise<any>,
    chain: Array<{ prop: string | symbol; args?: unknown[] }>,
  ): any {
    const proxy = new Proxy(function () {}, {
      get(_target, prop) {
        if (prop === "then" || prop === "catch" || prop === "finally") {
          const promise = ready.then((readyDb) => {
            let result: any = readyDb;
            for (const step of chain) {
              const val = result[step.prop];
              result =
                typeof val === "function"
                  ? val.apply(result, resolveChainArgs(chain, step))
                  : val;
            }
            return result;
          });
          promise.catch(() => {});
          return (promise as any)[prop].bind(promise);
        }
        if (
          prop === "getSQL" ||
          prop === "getSelectedFields" ||
          prop === "shouldOmitSQLParens"
        ) {
          const replayed = replayChainOffline(chain);
          const member = replayed?.[prop];
          if (typeof member === "function") return member.bind(replayed);
          // Drizzle calls shouldOmitSQLParens optionally; absent on selects.
          if (replayed && prop === "shouldOmitSQLParens") return undefined;
          throw new Error(
            "getDb(): accessed an unresolved query chain synchronously " +
              `(reading '${String(prop)}'). Only select-style query chains ` +
              "can be embedded as a subquery before the database is ready; " +
              "await the database handle (await getDb()) before constructing the query.",
          );
        }
        return createLazyProxy(ready, [...chain, { prop }]);
      },
      apply(_target, _thisArg, args) {
        const last = chain.at(-1);
        if (last === undefined) return createLazyProxy(ready, []);
        const newChain = chain.slice(0, -1);
        newChain.push({ prop: last.prop, args });
        if (last.prop === "as") {
          const replayed = replayChainOffline(newChain);
          if (is(replayed, Subquery) || is(replayed, WithSubquery)) {
            return replayed;
          }
        }
        return createLazyProxy(ready, newChain);
      },
    });
    lazyQueryChains.set(proxy, chain);
    return proxy;
  }

  function getDb(): PgDatabase<PgQueryResultHKT, T> {
    const dependencies = getDbDependencies(getDb);
    if (dependencies && dependenciesReady !== dependencies.size) {
      if (!dependenciesPending) {
        const count = dependencies.size;
        const generation = _dbGeneration;
        dependenciesPending = Promise.all(
          [...dependencies].map((ready) => ready()),
        )
          .then(() => {
            if (generation === _dbGeneration) dependenciesReady = count;
          })
          .finally(() => {
            if (generation === _dbGeneration) dependenciesPending = undefined;
          });
        dependenciesPending.catch(() => {});
      }
      return createLazyProxy(
        dependenciesPending.then(() => getDb()),
        [],
      ) as PgDatabase<PgQueryResultHKT, T>;
    }
    const url = getRuntimeDatabaseUrl("pglite:./data/pglite");
    const activePgliteClient = isPgliteUrl(url)
      ? getActivePgliteTransactionClient(url)
      : undefined;
    if (activePgliteClient) {
      const transactionDb = loadPgliteDrizzle().then(({ drizzle }) =>
        drizzle({ client: activePgliteClient, schema }),
      );
      return createLazyProxy(transactionDb, []) as PgDatabase<
        PgQueryResultHKT,
        T
      >;
    }
    if (_db) return _db;
    void startInit();
    if (_db) return _db;

    return createLazyProxy(_dbReady!, []) as PgDatabase<PgQueryResultHKT, T>;
  }

  return getDb;
}
