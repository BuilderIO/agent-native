import {
  type GmailConnection,
  type Mail2GmailConnection,
  hasMail2GmailWriteGrant,
  parseGmailConnection,
} from "./gmail-connection.js";

const defaultAccountConnections = new WeakMap<
  object,
  readonly Mail2GmailConnection[]
>();
const savedDraftConnections = new WeakMap<object, GmailConnection>();

export function rememberDefaultAccountConnections(
  account: object,
  connections: readonly Mail2GmailConnection[],
): void {
  defaultAccountConnections.set(account, connections);
}

export function resolveVerifiedWriteConnection(
  account: object | undefined,
  ownerEmail: string,
  accountEmail: string,
): GmailConnection | undefined {
  if (!account) return undefined;
  const connections = defaultAccountConnections.get(account);
  if (!connections) return undefined;
  const normalizedOwner = ownerEmail.trim().toLowerCase();
  const normalizedAccount = accountEmail.trim().toLowerCase();
  const matching = connections.filter(
    (connection) =>
      connection.accountId?.trim().toLowerCase() === normalizedAccount,
  );
  const matched = matching[0];
  if (matching.length !== 1 || !matched || matched.status !== "connected") {
    return undefined;
  }
  if (
    matched.explicitGrant?.grantedByEmail.trim().toLowerCase() !==
    normalizedOwner
  ) {
    return undefined;
  }
  if (
    typeof hasMail2GmailWriteGrant !== "function" ||
    !hasMail2GmailWriteGrant(matched)
  ) {
    return undefined;
  }
  return parseGmailConnection(matched);
}

export function rememberDraftWriteConnection(
  result: object,
  connection: GmailConnection,
): void {
  savedDraftConnections.set(result, connection);
}

export function takeDraftWriteConnection(
  result: object | undefined,
): GmailConnection | undefined {
  if (!result) return undefined;
  const connection = savedDraftConnections.get(result);
  if (connection) savedDraftConnections.delete(result);
  return connection;
}
