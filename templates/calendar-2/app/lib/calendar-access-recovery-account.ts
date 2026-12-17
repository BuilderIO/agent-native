type RecoveryConnection = {
  status: string;
  grantedToApp: boolean;
  accountLabel: string | null;
  accountEmail?: string | null;
  label: string;
};

export function accessRecoveryAccountLabel(
  connections: readonly RecoveryConnection[] | undefined,
): string | null {
  const list = connections ?? [];
  const raised =
    list.find(
      (connection) =>
        connection.status === "connected" && !connection.grantedToApp,
    ) ??
    list.find((connection) => connection.status === "needs_reauth") ??
    list.find(
      (connection) =>
        connection.status === "error" || connection.status === "disabled",
    );
  if (!raised) return null;
  return (
    raised.accountLabel?.trim() ||
    raised.accountEmail?.trim() ||
    raised.label.trim() ||
    null
  );
}
