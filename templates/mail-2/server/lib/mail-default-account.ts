import { rememberDefaultAccountConnections } from "./draft-write-connection.js";
import {
  GmailReadError,
  listMail2GmailConnections,
  parseGmailConnection,
} from "./gmail-connection.js";
import { readLastUsedMailAccount } from "./mail-last-account.js";

export type DefaultMailAccount = {
  accountEmail: string;
  source: "last-used" | "first-connected";
};

/**
 * The mailbox an agent call uses when the caller names none. The desktop UI
 * restores the last-used account, so the agent does the same; with no usable
 * saved account it takes the mailbox matching the signed-in user, else the
 * first connected one by address. Only the caller's own connections are considered.
 */
export async function resolveDefaultMailAccount(
  ownerEmail: string,
): Promise<DefaultMailAccount> {
  const [connections, rememberedResult] = await Promise.all([
    listMail2GmailConnections(ownerEmail),
    readLastUsedMailAccount(ownerEmail).then(
      (value) => ({ ok: true as const, value }),
      (error: unknown) => ({ ok: false as const, error }),
    ),
  ]);
  const connected = connections
    .filter((connection) => connection.status === "connected")
    .map((connection) => parseGmailConnection(connection).accountId.trim())
    .sort((left, right) => left.localeCompare(right));
  if (connected.length === 0)
    throw new GmailReadError(
      "No connected Gmail account is available. Connect one in Mail settings.",
      "gmail_connection_unavailable",
      403,
    );
  if (!rememberedResult.ok) throw rememberedResult.error;
  const remembered = rememberedResult.value.accountEmail;
  const match = remembered
    ? connected.find(
        (email) => email.toLowerCase() === remembered.trim().toLowerCase(),
      )
    : undefined;
  if (match) {
    const result: DefaultMailAccount = {
      accountEmail: match.toLowerCase(),
      source: "last-used",
    };
    rememberDefaultAccountConnections(result, connections);
    return result;
  }
  const owner = ownerEmail.trim().toLowerCase();
  const fallback =
    connected.find((email) => email.toLowerCase() === owner) ?? connected[0];
  if (!fallback)
    throw new GmailReadError(
      "No connected Gmail account is available. Connect one in Mail settings.",
      "gmail_connection_unavailable",
      403,
    );
  const result: DefaultMailAccount = {
    accountEmail: fallback.toLowerCase(),
    source: "first-connected",
  };
  rememberDefaultAccountConnections(result, connections);
  return result;
}
