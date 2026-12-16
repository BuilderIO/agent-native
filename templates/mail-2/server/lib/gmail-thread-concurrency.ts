/** The per-mailbox key the transport files its backing-off event under. */
export function gmailThreadConcurrencyKey(connection: {
  accountId?: string | null;
  id?: string | null;
}): string {
  return connection.accountId ?? connection.id ?? "unknown";
}
