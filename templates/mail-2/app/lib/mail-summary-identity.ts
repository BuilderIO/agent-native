export interface MailSummaryViewerScope {
  status: string;
  actorEmail?: string | null | undefined;
  actorId?: string | null | undefined;
  orgId?: string | null | undefined;
  accountEmail?: string | null | undefined;
  connectionId?: string | null | undefined;
}

/** Match the authenticated email authority required by the server actions. */
export function resolveMailSummaryViewerScope(input: MailSummaryViewerScope) {
  const email = input.actorEmail?.trim().toLowerCase();
  const org = input.orgId?.trim();
  const account = input.accountEmail?.trim().toLowerCase();
  const connection = input.connectionId?.trim();
  if (
    input.status !== "authenticated" ||
    !email ||
    !org ||
    !account ||
    !connection
  )
    return null;
  return {
    key: JSON.stringify([
      input.actorId ?? email,
      email,
      org,
      input.status,
      account,
      connection,
    ]),
    connectionId: connection,
  };
}
