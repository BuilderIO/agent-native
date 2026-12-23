/**
 * Lets `pnpm action <name>` forward to an already-running local dev server
 * instead of opening the app database itself.
 *
 * The default local dev database is PGlite, which takes an exclusive
 * process-level lock on its data directory (see `db/client.ts`). Every CLI
 * action opens the database on its own, so running one while `pnpm dev` is
 * already holding that lock fails with "already owned by process N" before
 * the action even starts. When a dev server for the same database is
 * running, forward the call to it over loopback instead: the server already
 * holds the connection and the action registry, so the CLI never needs its
 * own.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { defineEventHandler, getHeader, readBody, setResponseStatus } from "h3";
import type { H3Event } from "h3";

import { actionCallEmitsChange } from "../action-call-classification.js";
import {
  actionCallIntent,
  preparedCallArguments,
  preparedCallNeedsApproval,
  recordInvalidActionCall,
} from "../action.js";
import type { ActionRunContext, PreparedActionCall } from "../action.js";
import type { ActionEntry } from "../agent/production-agent.js";
import { getAppConfig } from "../app-config/index.js";
import { runApprovedCliAction } from "../cli/action-approval.js";
import { getRuntimeDatabaseUrl, isPgliteUrl } from "../db/client.js";
import {
  type DevOrgChoice,
  resolveDevOrgScope,
  resolveDevUserEmail,
} from "../scripts/dev-session.js";
import { notifyActionChange } from "./action-change.js";
import { captureCliOutput } from "./cli-capture.js";
import { resolveDeployEnvironment } from "./deploy-environment.js";
import {
  type DevActionDiscovery,
  devActionDiscoveryFilePath,
  LEGACY_DEV_ACTION_DISCOVERY_PATH,
  readDevActionDiscoveryFile,
} from "./dev-action-discovery.js";
import { getH3App } from "./framework-request-handler.js";
import { isLoopbackPeerRequest } from "./loopback.js";
import {
  getRequestOrgId,
  getRequestUserEmail,
  runWithRequestContext,
} from "./request-context.js";
import { getForwardedRequestOrigin } from "./request-origin.js";

export const DEV_ACTION_ROUTE = "/_agent-native/dev/action";
export const DEV_DB_QUERY_ROUTE = "/_agent-native/dev/db-query";
export const DEV_DB_MIGRATE_ROUTE = "/_agent-native/dev/db-migrate";
export const DEV_ACTION_TOKEN_HEADER = "x-agent-native-dev-token";
export const DEV_ACTION_USER_HEADER = "x-agent-native-dev-user";
export const DEV_ACTION_ORG_HEADER = "x-agent-native-dev-org";
/** "personal" when the CLI caller acts in no org; see AGENT_ORG_SCOPE_ENV. */
export const DEV_ACTION_ORG_SCOPE_HEADER = "x-agent-native-dev-org-scope";

// CLI database scripts can run inside the dev server's request context while
// it holds the PGlite lock. One-off env/key migrations stay local and report
// the lock guidance instead of mutating server state.
const DEV_FORWARDED_DB_SCRIPTS: Record<
  string,
  (() => Promise<{ default: (args: string[]) => Promise<void> }>) | undefined
> = {
  "db-check-scoping": () => import("../scripts/db/check-scoping.js"),
  "db-exec": () => import("../scripts/db/exec.js"),
  "db-patch": () => import("../scripts/db/patch.js"),
  "db-reset-dev-owner": () => import("../scripts/db/reset-dev-owner.js"),
  "db-schema": () => import("../scripts/db/schema.js"),
  "db-wipe-leaked-builder-keys": () =>
    import("../scripts/db/wipe-leaked-builder-keys.js"),
};

function forwardedDbScriptArgs(value: unknown): string[] | null {
  if (
    !Array.isArray(value) ||
    !value.every((arg): arg is string => typeof arg === "string") ||
    value.some((arg) => arg === "--db" || arg.startsWith("--db="))
  ) {
    return null;
  }
  return value;
}

interface ForwardedDbScript {
  load: () => Promise<{ default: (args: string[]) => Promise<void> }>;
  args: string[];
}

function resolveForwardedDbScript(
  name: string,
  rawArgs: unknown,
): ForwardedDbScript | null {
  const load = DEV_FORWARDED_DB_SCRIPTS[name];
  const args = forwardedDbScriptArgs(rawArgs);
  if (
    !load ||
    !args ||
    !isPgliteUrl(getRuntimeDatabaseUrl("pglite:./data/pglite"))
  ) {
    return null;
  }
  return { load, args };
}

// check-scoping reports failure through process.exitCode, so forwarded scripts
// run one at a time and restore the server's exit code afterwards.
let forwardedDbScriptQueue: Promise<void> = Promise.resolve();
function queueForwardedDbScript<T>(run: () => Promise<T>): Promise<T> {
  const result = forwardedDbScriptQueue.then(run, run);
  forwardedDbScriptQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export function isForwardedDevDbScript(
  name: string,
  args: readonly string[],
): boolean {
  return (
    Object.hasOwn(DEV_FORWARDED_DB_SCRIPTS, name) &&
    !args.some((arg) => arg === "--db" || arg.startsWith("--db="))
  );
}

export {
  devActionDiscoveryFilePath,
  readDevActionDiscoveryFile,
} from "./dev-action-discovery.js";

function devOrgChoiceFromHeaders(event: H3Event): DevOrgChoice {
  return {
    orgId: getHeader(event, DEV_ACTION_ORG_HEADER) || undefined,
    personal: getHeader(event, DEV_ACTION_ORG_SCOPE_HEADER) === "personal",
  };
}

/**
 * The caller's org scope, or the route's usual error response when the org
 * lookup fails, so the CLI shows the database's message.
 */
async function resolveDevOrgScopeForRoute(
  event: H3Event,
  userEmail: string | undefined,
): Promise<
  { orgId?: string; orgScope?: "personal" } | { ok: false; error: string }
> {
  try {
    return await resolveDevOrgScope(userEmail, devOrgChoiceFromHeaders(event));
  } catch (error) {
    setResponseStatus(event, 500);
    return {
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export function hashDatabaseKey(databaseUrl: string): string {
  return crypto.createHash("sha256").update(databaseUrl).digest("hex");
}

export function isLoopbackDevActionOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      (url.hostname === "127.0.0.1" ||
        url.hostname === "localhost" ||
        url.hostname === "[::1]") &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash
    );
  } catch {
    // coercion-ok: an unparseable origin is simply not a dev server to trust.
    return false;
  }
}

const DEV_ACTION_HANDOFF_KEYS = ["embedStartUrl", "startUrl"] as const;
const DEV_ACTION_HANDOFF_PATH = "/_agent-native/embed/start";

function withoutDevActionHandoffSecrets(
  value: unknown,
  ancestors = new WeakSet<object>(),
): unknown {
  if (!value || typeof value !== "object") return value;
  if (ancestors.has(value)) return "[Circular]";
  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((child) =>
        withoutDevActionHandoffSecrets(child, ancestors),
      );
    }
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(
          ([key]) => !DEV_ACTION_HANDOFF_KEYS.some((name) => name === key),
        )
        .map(([key, child]) => [
          key,
          withoutDevActionHandoffSecrets(child, ancestors),
        ]),
    );
  } finally {
    ancestors.delete(value);
  }
}

function isLoopbackAppUrl(value: string): URL | undefined {
  if (!URL.canParse(value)) return undefined;
  const url = new URL(value);
  const hostname = url.hostname.toLowerCase();
  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    (hostname !== "localhost" &&
      hostname !== "127.0.0.1" &&
      hostname !== "::1" &&
      hostname !== "[::1]")
  ) {
    return undefined;
  }
  return url;
}

export function isValidDevActionHandoffUrl(
  value: unknown,
  loopbackAppUrl = getAppConfig().app.url,
): value is string {
  if (typeof value !== "string") return false;
  if (value.startsWith(`${DEV_ACTION_HANDOFF_PATH}?`)) return true;
  const appUrl = loopbackAppUrl ? isLoopbackAppUrl(loopbackAppUrl) : undefined;
  if (!appUrl) return false;
  if (!URL.canParse(value)) return false;
  const candidate = new URL(value);
  return (
    candidate.origin === appUrl.origin &&
    candidate.pathname === DEV_ACTION_HANDOFF_PATH &&
    candidate.search.length > 1
  );
}

export function devActionHandoffUrl(result: unknown): string | undefined {
  if (!result || typeof result !== "object") return undefined;
  for (const key of DEV_ACTION_HANDOFF_KEYS) {
    const value = (result as Record<string, unknown>)[key];
    if (isValidDevActionHandoffUrl(value)) {
      return value;
    }
  }
  return undefined;
}

// Module-level state must survive independent instances of this module: the
// Vite plugin that writes the token and the Nitro dev route that checks it
// run inside the same process but can load through different module
// realms (same reasoning as `_pgliteProcessLocks` in db/client.ts).
const devBridgeProcess = process as NodeJS.Process & {
  __agentNativeDevActionToken?: string;
};

export function getDevActionToken(): string | undefined {
  return devBridgeProcess.__agentNativeDevActionToken;
}

function resolveExpectedDevActionToken(): string | undefined {
  return (
    getDevActionToken() ?? readDevActionDiscoveryFile(process.cwd())?.token
  );
}

/**
 * Records this dev server for the CLI at `devActionDiscoveryFilePath`, never
 * inside a directory the dev server serves. The CLI forwards only when the
 * file's `databaseKey` matches its own database, and the bearer token is
 * checked against this process's memory with a timing-safe compare.
 */
export function writeDevActionDiscoveryFile(
  appRoot: string,
  origin: string,
  databaseKey: string,
): void {
  const token = crypto.randomBytes(32).toString("hex");
  devBridgeProcess.__agentNativeDevActionToken = token;
  removeLegacyDevActionDiscoveryFile(appRoot);
  const filePath = devActionDiscoveryFilePath(appRoot);
  const discovery: DevActionDiscovery = {
    origin,
    pid: process.pid,
    token,
    databaseKey,
  };
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true, mode: 0o700 });
    fs.writeFileSync(filePath, JSON.stringify(discovery), { mode: 0o600 });
    fs.chmodSync(filePath, 0o600);
  } catch (error) {
    console.warn(
      "[agent-native] could not write dev action discovery file:",
      error,
    );
    try {
      fs.unlinkSync(filePath);
    } catch {
      // coercion-ok: best-effort cleanup of a half-written file; the warn
      // above already reported the failure that matters.
    }
  }
}

function removeLegacyDevActionDiscoveryFile(appRoot: string): void {
  try {
    fs.unlinkSync(path.join(appRoot, LEGACY_DEV_ACTION_DISCOVERY_PATH));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn(
        "[agent-native] could not remove the legacy dev action discovery file:",
        error,
      );
    }
  }
}

export function removeDevActionDiscoveryFile(appRoot: string): void {
  devBridgeProcess.__agentNativeDevActionToken = undefined;
  const current = readDevActionDiscoveryFile(appRoot);
  if (!current || current.pid !== process.pid) return;
  try {
    fs.unlinkSync(devActionDiscoveryFilePath(appRoot));
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
      console.warn(
        "[agent-native] could not remove dev action discovery file:",
        error,
      );
    }
  }
}

function timingSafeTokenEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export interface MountDevActionForwardRouteOptions {
  appId?: string;
}

// How long a refused call waits for its prompted retry.
const REVIEWED_CALL_TTL_MS = 10 * 60_000;

export function mountDevActionForwardRoute(
  nitroApp: any,
  actions: Record<string, ActionEntry>,
  options?: MountDevActionForwardRouteOptions,
): void {
  // The calls each refusal showed, so a prompted retry runs what the person
  // reviewed, defaults included, instead of preparing it again. The hash is
  // taken after defaults, so calls under one key are identical: concurrent
  // refusals of the same call queue there, and each retry takes one.
  const reviewedCalls = new Map<
    string,
    { entry: ActionEntry; prepared: PreparedActionCall; expires: number }[]
  >();
  const reviewedCallKey = (
    name: string,
    ctx: ActionRunContext,
    argumentsHash: string,
  ) => JSON.stringify([name, ctx.userEmail, ctx.orgId ?? null, argumentsHash]);
  const liveReviewedCalls = (key: string, now: number) => {
    const live = (reviewedCalls.get(key) ?? []).filter(
      (reviewed) => reviewed.expires > now,
    );
    if (live.length > 0) reviewedCalls.set(key, live);
    else reviewedCalls.delete(key);
    return live;
  };
  // A reloaded action prepares its call again.
  const takeReviewedCall = (key: string, entry: ActionEntry) => {
    const live = liveReviewedCalls(key, Date.now());
    const reviewed = live.shift();
    if (live.length === 0) reviewedCalls.delete(key);
    return reviewed?.entry === entry ? reviewed.prepared : undefined;
  };
  const rememberReviewedCall = (
    key: string,
    entry: ActionEntry,
    prepared: PreparedActionCall,
  ) => {
    const now = Date.now();
    for (const stale of [...reviewedCalls.keys()]) {
      liveReviewedCalls(stale, now);
    }
    reviewedCalls.set(key, [
      ...(reviewedCalls.get(key) ?? []),
      { entry, prepared, expires: now + REVIEWED_CALL_TTL_MS },
    ]);
  };
  getH3App(nitroApp).use(
    DEV_ACTION_ROUTE,
    defineEventHandler(async (event: H3Event) => {
      // No discovery token is ever generated outside a local dev server, so
      // this also fails closed in practice without the explicit check —
      // it's kept explicit so a production deploy never even compares tokens.
      if (resolveDeployEnvironment() === "production") {
        setResponseStatus(event, 401);
        return { ok: false, error: "Not available outside local development." };
      }
      if (!isLoopbackPeerRequest(event)) {
        setResponseStatus(event, 401);
        return {
          ok: false,
          error: "This endpoint only accepts loopback requests.",
        };
      }
      const expectedToken = resolveExpectedDevActionToken();
      const providedToken = getHeader(event, DEV_ACTION_TOKEN_HEADER);
      if (
        !expectedToken ||
        !providedToken ||
        !timingSafeTokenEqual(providedToken, expectedToken)
      ) {
        setResponseStatus(event, 401);
        return { ok: false, error: "Invalid or missing dev token." };
      }

      // coercion-ok: an unparseable body isn't distinguished from a
      // well-formed one missing `name` — both fail the same explicit
      // "must include an action name" check right below with a 500, so
      // collapsing to `null` here loses no information the caller could
      // otherwise act on.
      const body = (await readBody(event).catch(() => null)) as {
        name?: unknown;
        input?: unknown;
        cliArgs?: unknown;
        approved?: unknown;
        approvalSource?: unknown;
        approvalArgumentsHash?: unknown;
      } | null;
      const name = body?.name;
      if (typeof name !== "string") {
        setResponseStatus(event, 500);
        return {
          ok: false,
          error: "Request body must include an action name.",
        };
      }
      const entry = actions[name] as ActionEntry | undefined;
      const dbScript =
        !entry && Object.hasOwn(DEV_FORWARDED_DB_SCRIPTS, name)
          ? resolveForwardedDbScript(name, body?.cliArgs)
          : null;
      const target:
        | { entry: ActionEntry }
        | { dbScript: ForwardedDbScript }
        | null = entry ? { entry } : dbScript ? { dbScript } : null;
      if (!target || ("entry" in target && target.entry.cliWrapper)) {
        setResponseStatus(event, 404);
        return { ok: false, error: `Action "${name}" not found.` };
      }
      if ("entry" in target && target.entry.uiOnly === true) {
        setResponseStatus(event, 403);
        return {
          ok: false,
          error: "This action can only be called from the signed-in app UI.",
        };
      }
      const params = (body?.input ?? {}) as Record<string, unknown>;
      const userEmail =
        getHeader(event, DEV_ACTION_USER_HEADER) ||
        (await resolveDevUserEmail());
      const orgScope = await resolveDevOrgScopeForRoute(event, userEmail);
      if ("error" in orgScope) return orgScope;

      const context = {
        userEmail,
        ...orgScope,
        requestOrigin: getForwardedRequestOrigin(event),
      };
      return runWithRequestContext(context, async () => {
        try {
          if ("dbScript" in target) {
            const { load, args } = target.dbScript;
            const outcome = await queueForwardedDbScript(async () => {
              const previousExitCode = process.exitCode;
              process.exitCode = undefined;
              try {
                const result = await captureCliOutput(
                  async () => {
                    const mod = await load();
                    await mod.default(args);
                  },
                  { swallowErrors: false },
                );
                const exitCode =
                  typeof process.exitCode === "number" ? process.exitCode : 0;
                return { result, exitCode };
              } finally {
                process.exitCode = previousExitCode;
              }
            });
            return { ok: true, ...outcome };
          }
          const { entry } = target;
          const ctx: ActionRunContext = {
            userEmail: getRequestUserEmail(),
            orgId: getRequestOrgId() ?? null,
            ...(options?.appId ? { appId: options.appId } : {}),
            caller: "cli",
            actionName: name,
          };
          // A yes at the prompt answers one refusal, so it runs the call that
          // refusal showed, once.
          const promptApproval =
            body?.approved === true && body.approvalSource === "prompt";
          const approvalHash = body?.approvalArgumentsHash;
          const reviewed =
            promptApproval && typeof approvalHash === "string"
              ? takeReviewedCall(
                  reviewedCallKey(name, ctx, approvalHash),
                  entry,
                )
              : undefined;
          if (promptApproval && !reviewed) {
            setResponseStatus(event, 409);
            return {
              ok: false,
              errorCode: "approval_expired",
              error: `Action "${name}" has no pending confirmation for this call. A confirmation runs once, and expires after 10 minutes or a dev server restart. Run the command again to review it.`,
            };
          }
          const prepared = reviewed ?? (await actionCallIntent(entry, params));
          if (!prepared.valid) {
            await recordInvalidActionCall(entry, params, ctx, prepared.error);
            throw prepared.error;
          }
          const needsApproval = await preparedCallNeedsApproval(
            entry,
            prepared,
            ctx,
          );
          if (needsApproval && body?.approved !== true) {
            rememberReviewedCall(
              reviewedCallKey(name, ctx, prepared.argumentsHash),
              entry,
              prepared,
            );
            setResponseStatus(event, 409);
            return {
              ok: false,
              errorCode: "approval_required",
              error: `Action "${name}" requires human approval. Ask the person, then rerun with --approved.`,
              arguments: preparedCallArguments(prepared),
              argumentsHash: prepared.argumentsHash,
            };
          }
          const approval = needsApproval
            ? promptApproval
              ? "prompt"
              : "flag"
            : undefined;
          const result = await runApprovedCliAction(
            entry,
            prepared,
            ctx,
            approval,
          );
          if (actionCallEmitsChange(entry, params, false)) {
            await notifyActionChange({ actionName: name }).catch(() => {});
          }
          const devHandoffUrl = devActionHandoffUrl(result);
          return {
            ok: true,
            result: withoutDevActionHandoffSecrets(result),
            ...(devHandoffUrl ? { devHandoffUrl } : {}),
          };
        } catch (error: any) {
          setResponseStatus(event, 500);
          return { ok: false, error: error?.message ?? String(error) };
        }
      });
    }),
  );
}

async function rejectNonDevRequest(
  event: H3Event,
): Promise<{ ok: false; error: string } | null> {
  if (resolveDeployEnvironment() === "production") {
    setResponseStatus(event, 401);
    return { ok: false, error: "Not available outside local development." };
  }
  if (!isLoopbackPeerRequest(event)) {
    setResponseStatus(event, 401);
    return {
      ok: false,
      error: "This endpoint only accepts loopback requests.",
    };
  }
  const expectedToken = resolveExpectedDevActionToken();
  const providedToken = getHeader(event, DEV_ACTION_TOKEN_HEADER);
  if (
    !expectedToken ||
    !providedToken ||
    !timingSafeTokenEqual(providedToken, expectedToken)
  ) {
    setResponseStatus(event, 401);
    return { ok: false, error: "Invalid or missing dev token." };
  }
  return null;
}

export function mountDevDbQueryForwardRoute(nitroApp: any): void {
  getH3App(nitroApp).use(
    DEV_DB_QUERY_ROUTE,
    defineEventHandler(async (event: H3Event) => {
      const rejection = await rejectNonDevRequest(event);
      if (rejection) return rejection;

      // coercion-ok: an unparseable body isn't distinguished from a
      // well-formed one missing `sql` — both fail the same explicit
      // "must include SQL" check right below with a 500.
      const body = (await readBody(event).catch(() => null)) as {
        sql?: unknown;
        params?: unknown;
        limit?: unknown;
      } | null;
      const sql = body?.sql;
      if (typeof sql !== "string") {
        setResponseStatus(event, 500);
        return { ok: false, error: "Request body must include SQL." };
      }
      const sqlArgs = Array.isArray(body?.params) ? body.params : [];
      const limit = typeof body?.limit === "number" ? body.limit : undefined;
      const userEmail =
        getHeader(event, DEV_ACTION_USER_HEADER) ||
        (await resolveDevUserEmail());
      const orgScope = await resolveDevOrgScopeForRoute(event, userEmail);
      if ("error" in orgScope) return orgScope;

      const context = { ...(userEmail ? { userEmail } : {}), ...orgScope };
      return runWithRequestContext(context, async () => {
        try {
          const { runDbQuery } = await import("../scripts/db/query.js");
          const databaseUrl = getRuntimeDatabaseUrl("pglite:./data/pglite");
          const result = await runDbQuery({ sql, sqlArgs, limit, databaseUrl });
          return { ok: true, rows: result.rows, sql: result.sql };
        } catch (error: any) {
          setResponseStatus(event, 500);
          return { ok: false, error: error?.message ?? String(error) };
        }
      });
    }),
  );
}

async function importDevMigrationModule(specifier: string): Promise<any> {
  // Static adapter imports pull the local PGlite runtime into hosted bundles.
  return import(/* @vite-ignore */ specifier);
}

export function mountDevDbMigrateForwardRoute(nitroApp: any): void {
  getH3App(nitroApp).use(
    DEV_DB_MIGRATE_ROUTE,
    defineEventHandler(async (event: H3Event) => {
      const rejection = await rejectNonDevRequest(event);
      if (rejection) return rejection;

      // coercion-ok: an unparseable body isn't distinguished from a
      // well-formed one missing `migrationsFolder` — both fail the same
      // explicit check right below with a 500.
      const body = (await readBody(event).catch(() => null)) as {
        migrationsFolder?: unknown;
        migrationsTable?: unknown;
        migrationsSchema?: unknown;
      } | null;
      if (
        typeof body?.migrationsFolder !== "string" ||
        !body.migrationsFolder
      ) {
        setResponseStatus(event, 500);
        return {
          ok: false,
          error: "Request body must include migrationsFolder.",
        };
      }
      const appRoot = process.cwd();
      const migrationsFolder = path.resolve(appRoot, body.migrationsFolder);
      const relative = path.relative(appRoot, migrationsFolder);
      if (
        relative === ".." ||
        relative.startsWith(".." + path.sep) ||
        path.isAbsolute(relative)
      ) {
        setResponseStatus(event, 500);
        return {
          ok: false,
          error: "migrationsFolder must be inside the app directory.",
        };
      }

      try {
        const databaseUrl = getRuntimeDatabaseUrl("pglite:./data/pglite");
        const { getPgliteClient, isPgliteUrl } =
          await import("../db/client.js");
        if (!isPgliteUrl(databaseUrl)) {
          setResponseStatus(event, 400);
          return {
            ok: false,
            error:
              "The dev server database is not PGlite; run drizzle-kit migrate directly.",
          };
        }
        const { drizzle } =
          await importDevMigrationModule("drizzle-orm/pglite");
        const { migrate } = await importDevMigrationModule(
          "drizzle-orm/pglite/migrator",
        );
        const client = await getPgliteClient(databaseUrl);
        await migrate(drizzle(client), {
          migrationsFolder,
          ...(typeof body.migrationsTable === "string"
            ? { migrationsTable: body.migrationsTable }
            : {}),
          ...(typeof body.migrationsSchema === "string"
            ? { migrationsSchema: body.migrationsSchema }
            : {}),
        });
        return { ok: true };
      } catch (error: any) {
        setResponseStatus(event, 500);
        return { ok: false, error: error?.message ?? String(error) };
      }
    }),
  );
}
