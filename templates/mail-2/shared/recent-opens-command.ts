export type RecentOpensAccount = {
  recentOpensAvailable?: boolean;
  disableActivityFeed: boolean;
  disableReadStatus: boolean;
};

export function recentOpensCommand(account: RecentOpensAccount) {
  if (account.recentOpensAvailable !== true) return null;
  return {
    title: account.disableActivityFeed
      ? "Enable Recent Opens"
      : "Disable Recent Opens",
  };
}

export function invokeRecentOpens(account: RecentOpensAccount) {
  if (!recentOpensCommand(account)) return { kind: "unavailable" } as const;
  if (account.disableReadStatus) return { kind: "confirm" } as const;
  return {
    kind: "update",
    settings: { ...account, disableActivityFeed: !account.disableActivityFeed },
    openRightPane: false,
  } as const;
}

export function resolveRecentOpensConfirmation(
  account: RecentOpensAccount,
  choice: "enable" | "dismiss",
  showRightPane: boolean,
) {
  if (choice === "dismiss") return { kind: "dismiss" } as const;
  return {
    kind: "update",
    settings: {
      ...account,
      disableActivityFeed: false,
      disableReadStatus: false,
    },
    openRightPane: showRightPane,
  } as const;
}
