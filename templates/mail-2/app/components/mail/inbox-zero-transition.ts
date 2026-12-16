// The Inbox Zero transition predicate, kept pure so the account-switch and
// transient-empty cases can be tested without mounting the list.
export type InboxZeroSnapshot = {
  accountEmail: string;
  splitId: string | null;
  count: number;
};

export function shouldRecordInboxZeroHit(args: {
  previous: InboxZeroSnapshot;
  accountEmail: string;
  splitId: string | null;
  itemCount: number;
  settled: boolean;
}): boolean {
  return (
    args.settled &&
    args.previous.accountEmail === args.accountEmail &&
    args.previous.splitId === args.splitId &&
    args.previous.count > 0 &&
    args.itemCount === 0
  );
}

export function nextInboxZeroSnapshot(args: {
  previous: InboxZeroSnapshot;
  accountEmail: string;
  splitId: string | null;
  itemCount: number;
  isLoading: boolean;
}): InboxZeroSnapshot {
  const sameKey =
    args.previous.accountEmail === args.accountEmail &&
    args.previous.splitId === args.splitId;
  return {
    accountEmail: args.accountEmail,
    splitId: args.splitId,
    count: args.isLoading
      ? sameKey
        ? args.previous.count
        : 0
      : args.itemCount,
  };
}
