import {
  ensureAdditiveColumns,
  getDbExec,
  runMigrations,
} from "@agent-native/core/db";

import { MAIL2_GMAIL_SYNC_MIGRATIONS } from "../db/migrations.js";
import * as schema from "../db/schema.js";
import { GmailReadError } from "./gmail-connection.js";
import { sealLegacyShareTokens } from "./shared-conversation-token.js";

function isDrizzleTable(value: unknown): value is object {
  return (
    !!value &&
    typeof value === "object" &&
    Object.getOwnPropertySymbols(value).some((symbol) =>
      symbol.toString().includes("drizzle"),
    )
  );
}

const schemaTables = Object.values(schema).filter(isDrizzleTable);
const runMail2Migrations = runMigrations([...MAIL2_GMAIL_SYNC_MIGRATIONS], {
  table: "mail2_migrations",
});

export function postgresErrorCode(error: unknown): string | undefined {
  let current = error;
  for (let depth = 0; depth < 4; depth += 1) {
    if (!current || typeof current !== "object") return undefined;
    const candidate = (current as { code?: unknown }).code;
    if (typeof candidate === "string" && /^[0-9A-Z]{5}$/.test(candidate)) {
      return candidate;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

export function postgresErrorMessage(error: unknown): string | undefined {
  let current = error;
  for (let depth = 0; depth < 4; depth += 1) {
    if (!current || typeof current !== "object") return undefined;
    const { code, message } = current as { code?: unknown; message?: unknown };
    if (
      typeof code === "string" &&
      /^[0-9A-Z]{5}$/.test(code) &&
      typeof message === "string"
    ) {
      return message.slice(0, 200);
    }
    current = (current as { cause?: unknown }).cause;
  }
  return undefined;
}

let initialization: Promise<void> | undefined;

async function initializeMail2Database(): Promise<void> {
  await runMail2Migrations(undefined);
  const summary = await ensureAdditiveColumns({
    db: getDbExec(),
    tables: schemaTables,
  });
  if (summary.errors.length > 0) {
    throw new AggregateError(
      summary.errors,
      "Mail-2 database additive-column verification failed",
    );
  }
  if (summary.mode !== "skipped-serverless") {
    await sealLegacyShareTokens(getDbExec());
  }
}

export async function ensureMail2Database(): Promise<void> {
  initialization ??= initializeMail2Database();
  try {
    await initialization;
  } catch (error) {
    initialization = undefined;
    const failure = new GmailReadError(
      "The local Gmail cache is temporarily unavailable. Try again shortly.",
      "gmail_cache_unavailable",
      503,
    );
    Object.defineProperty(failure, "cause", { value: error });
    throw failure;
  }
}
