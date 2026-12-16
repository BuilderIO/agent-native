import { ActionContractError, fail } from "@agent-native/core/action";
import { getRequestUserEmail } from "@agent-native/core/server";

import { isAutoArchiveSampleAccount } from "../../shared/mail-auto-archive.js";
import {
  GmailReadError,
  listMail2GmailConnections,
  requireMail2GmailReadConnection,
} from "./gmail-connection.js";
import {
  getAutoArchiveRule,
  type AutoArchiveRuleRow,
} from "./mail-auto-archive-store.js";
import {
  ensureMail2Database,
  postgresErrorCode,
  postgresErrorMessage,
} from "./mail2-database.js";

export function requireAutoArchiveOwner(): string {
  const ownerEmail = getRequestUserEmail();
  if (!ownerEmail) {
    fail("Sign in to manage Auto Archive.", {
      errorCode: "unauthenticated",
      statusCode: 401,
    });
  }
  return ownerEmail.trim().toLowerCase();
}

// Postgres undefined_table / undefined_column: the release step has not applied
// the Auto Archive migrations to this database. A release-owned function never
// creates them, so this is a deploy state, not a transient failure.
const SCHEMA_NOT_MIGRATED_CODES = new Set(["42P01", "42703"]);

export async function withAutoArchiveErrors<T>(
  run: () => Promise<T>,
): Promise<T> {
  try {
    await ensureMail2Database();
    return await run();
  } catch (error) {
    if (error instanceof ActionContractError) throw error;
    if (error instanceof GmailReadError) {
      fail(error.message, {
        errorCode: error.errorCode,
        statusCode: error.statusCode,
      });
    }
    const postgresCode = postgresErrorCode(error);
    const notMigrated =
      !!postgresCode && SCHEMA_NOT_MIGRATED_CODES.has(postgresCode);
    // Driver messages can carry connection details or row values; only the
    // schema codes, whose messages name a table or column, are logged verbatim.
    console.error("[mail2] Auto Archive action failed", {
      errorName: error instanceof Error ? error.name : typeof error,
      postgresCode,
      ...(notMigrated ? { reason: postgresErrorMessage(error) } : {}),
    });
    if (notMigrated) {
      fail("Auto Archive is not available yet. Try again later.", {
        errorCode: "auto_archive_schema_not_migrated",
        statusCode: 503,
      });
    }
    throw error;
  }
}

export async function resolveAutoArchiveAccount(
  ownerEmail: string,
  accountEmail: string | undefined,
): Promise<string> {
  if (accountEmail) {
    const normalized = accountEmail.trim().toLowerCase();
    if (!isAutoArchiveSampleAccount(normalized)) {
      await requireMail2GmailReadConnection(ownerEmail, normalized);
    }
    return normalized;
  }
  const connected = (await listMail2GmailConnections(ownerEmail)).filter(
    (connection) => connection.status === "connected" && connection.accountId,
  );
  if (connected.length === 1)
    return connected[0]!.accountId!.trim().toLowerCase();
  fail(
    connected.length === 0
      ? "Connect a Gmail account to use Auto Archive."
      : "Choose which Gmail account this rule is for.",
    {
      errorCode:
        connected.length === 0
          ? "gmail_connection_required"
          : "account_required",
      statusCode: 400,
    },
  );
}

export async function requireAutoArchiveRule(
  ownerEmail: string,
  id: string,
): Promise<AutoArchiveRuleRow> {
  const rule = await getAutoArchiveRule(ownerEmail, id);
  if (!rule) {
    fail("That Auto Archive rule no longer exists.", {
      errorCode: "rule_not_found",
      statusCode: 404,
    });
  }
  return rule;
}
