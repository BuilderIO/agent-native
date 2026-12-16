type LeaveThread = (
  navigate: (closeComposer: Record<string, null>) => void,
) => void;

export function leaveThreadWithParams({
  leaveThread,
  updateParams,
  extra = {},
  replace,
}: {
  leaveThread: LeaveThread | undefined;
  updateParams: (
    updates: Record<string, string | null>,
    replace?: boolean,
  ) => void;
  extra?: Record<string, string | null>;
  replace?: boolean;
}) {
  const apply = (closeComposer: Record<string, null>) =>
    updateParams({ thread: null, ...extra, ...closeComposer }, replace);
  if (leaveThread) leaveThread(apply);
  else apply({});
}

export function leaveThreadToList({
  leaveThread,
  updateParams,
  threadId,
}: {
  leaveThread: LeaveThread | undefined;
  updateParams: (updates: Record<string, string | null>) => void;
  threadId: string | null;
}) {
  leaveThreadWithParams({
    leaveThread,
    updateParams,
    extra: threadId ? { selected: threadId } : {},
  });
}
