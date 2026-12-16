import type { InboxThreadsResult } from "../../../shared/inbox-threads";
import type { MailConnectionState } from "../../../shared/mail-connection-state";
import { orderAccounts, readAccountOrder } from "./account-preferences";

type AvailableAccount = {
  email: string;
  status: "connected" | "needs_reauth";
  avatarUrl?: string;
};

/**
 * The connection-state read and the inbox connection are two different reads of
 * the same mailboxes. The connection-state read only carries accounts it has
 * resolved, while the inbox connection lists the accounts the inbox actually
 * served, so a second mailbox can be present in one and missing from the other.
 * Merging on the normalized address keeps every served mailbox in the switcher
 * and keeps each photo paired with its own address; a connection-state photo
 * always wins over the inbox copy.
 */
function mergeAvailableAccounts(
  fromConnectionState: readonly AvailableAccount[],
  fromInbox: readonly AvailableAccount[],
): AvailableAccount[] {
  const byEmail = new Map<string, AvailableAccount>();
  for (const account of fromConnectionState) {
    byEmail.set(account.email.trim().toLowerCase(), account);
  }
  for (const account of fromInbox) {
    const key = account.email.trim().toLowerCase();
    const existing = byEmail.get(key);
    if (!existing) {
      byEmail.set(key, account);
      continue;
    }
    if (!existing.avatarUrl && account.avatarUrl) {
      byEmail.set(key, { ...existing, avatarUrl: account.avatarUrl });
    }
  }
  return [...byEmail.values()];
}

export function resolveWorkspaceAccountContext({
  data,
  selectedAccountEmail,
  connectionState,
  reconnectableAccount,
  sampleMode = false,
  accountOrder = readAccountOrder(),
}: {
  data: InboxThreadsResult | undefined;
  sampleMode?: boolean;
  selectedAccountEmail: string;
  connectionState: MailConnectionState | undefined;
  reconnectableAccount: MailConnectionState["accounts"][number] | undefined;
  accountOrder?: readonly string[];
}) {
  const inboxAccounts =
    data && data.connection.status !== "not_connected"
      ? data.connection.accounts
      : [];
  const disabledAccounts = new Set(
    connectionState?.accounts
      .filter((account) => account.status === "disabled")
      .map((account) => account.accountEmail.trim().toLowerCase()),
  );
  const availableAccounts = connectionState
    ? mergeAvailableAccounts(
        connectionState.accounts.flatMap((account) =>
          account.status === "connected" || account.status === "needs_reauth"
            ? [
                {
                  email: account.accountEmail,
                  status: account.status,
                  ...(account.avatarUrl
                    ? { avatarUrl: account.avatarUrl }
                    : {}),
                },
              ]
            : [],
        ),
        inboxAccounts.filter(
          (account) =>
            !disabledAccounts.has(account.email.trim().toLowerCase()),
        ),
      )
    : data && data.connection.status !== "not_connected"
      ? data.connection.accounts
      : undefined;
  const accountChoices = availableAccounts
    ? orderAccounts(
        availableAccounts.map((account) => {
          const metadata = connectionState?.accounts.find(
            (candidate) =>
              candidate.accountEmail.toLowerCase() ===
              account.email.toLowerCase(),
          );
          return metadata?.avatarUrl
            ? { ...account, avatarUrl: metadata.avatarUrl }
            : account;
        }),
        (account) => account.email,
        accountOrder,
      )
    : undefined;
  const selectedAccountEmailNormalized = selectedAccountEmail
    .trim()
    .toLowerCase();
  const selectedAccountAvailable = Boolean(
    selectedAccountEmailNormalized &&
    accountChoices?.some(
      (account) =>
        account.email.trim().toLowerCase() === selectedAccountEmailNormalized,
    ),
  );
  const selectedGmailAccountEmail = selectedAccountAvailable
    ? selectedAccountEmail.trim()
    : undefined;
  const connectionAccountEmail =
    data &&
    (data.connection.status === "connected" ||
      data.connection.status === "needs_reauth")
      ? data.connection.accountEmail
      : undefined;
  const reconnectAccount = selectedAccountEmail
    ? accountChoices?.find(
        (account) =>
          account.status === "needs_reauth" &&
          account.email.toLowerCase() ===
            selectedAccountEmail.trim().toLowerCase(),
      )?.email
    : undefined;
  const fallbackReconnectAccountEmail =
    data?.connection.status === "needs_reauth"
      ? data.connection.accountEmail
      : undefined;
  const reconnectAccountEmail =
    reconnectAccount ??
    (selectedAccountEmail.trim() || undefined) ??
    fallbackReconnectAccountEmail ??
    reconnectableAccount?.accountEmail ??
    connectionAccountEmail;
  const connectedAccounts =
    connectionState?.accounts.filter(
      (account) => account.status === "connected",
    ) ?? [];
  const gmailAccountEmail = selectedAccountEmail.trim()
    ? selectedGmailAccountEmail
    : data?.connection.status === "connected"
      ? data.connection.accountEmail
      : connectedAccounts.length === 1
        ? connectedAccounts[0]?.accountEmail
        : undefined;
  const draftAccount = connectionState?.accounts.find(
    (account) =>
      account.accountEmail.trim().toLowerCase() ===
      (gmailAccountEmail ?? "").trim().toLowerCase(),
  );
  const permissionData =
    sampleMode ||
    (selectedAccountEmail.trim() &&
      connectionAccountEmail &&
      selectedAccountEmail.trim().toLowerCase() !==
        connectionAccountEmail.trim().toLowerCase())
      ? undefined
      : data;
  const gmailConnected =
    !sampleMode &&
    ((permissionData?.source === "gmail" &&
      permissionData.connection.status === "connected") ||
      draftAccount?.status === "connected");
  const gmailCanWrite =
    !sampleMode &&
    ((permissionData?.source === "gmail" &&
      permissionData.connection.status === "connected" &&
      permissionData.connection.canWrite) ||
      (draftAccount?.status === "connected" && draftAccount.canWrite));
  // A conversation opened from search can be on screen before the first inbox
  // list read returns; the granted connection decides until that read lands,
  // or every write shortcut on the open thread is silently dropped.
  const connectionConnected =
    !sampleMode && draftAccount?.status === "connected";
  const connectionWritable =
    connectionConnected && draftAccount?.canWrite === true;
  const mailSource: InboxThreadsResult["source"] | undefined =
    sampleMode || data?.source === "sample"
      ? "sample"
      : (permissionData?.source ?? (connectionConnected ? "gmail" : undefined));
  // A restored search-cache result carries no canWrite; absent is unknown, not
  // read-only, so the granted connection decides.
  const gmailEditable = permissionData
    ? permissionData.source === "gmail" &&
      permissionData.connection.status === "connected" &&
      (permissionData.connection.canWrite ?? connectionWritable) === true
    : connectionWritable;
  const outboxDisconnected = permissionData
    ? permissionData.connection.status !== "connected"
    : draftAccount?.status !== "connected";
  const outboxWritable = mailSource === "gmail" && gmailEditable;
  return {
    mailSource,
    gmailEditable,
    outboxDisconnected,
    outboxWritable,
    accountChoices,
    connectionAccountEmail,
    reconnectAccountEmail,
    gmailAccountEmail,
    draftAccount,
    gmailConnected,
    gmailCanWrite,
  };
}

export function resolveSelectedMailThreadId({
  destination,
  threadId,
  selectedId,
  initialThreadId,
}: {
  destination: "mail" | "calendar";
  threadId: string | null;
  selectedId: string | null;
  initialThreadId: string | undefined;
}): string | null {
  return destination === "mail" && threadId !== null && threadId === selectedId
    ? threadId
    : (initialThreadId ?? null);
}
