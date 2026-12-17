import { connectionsGained } from "./calendar-account-connection-complete";

/**
 * QA-zero row 49: "After Google OAuth the Add account modal does not close or refresh".
 *
 * The add-account flow opens the permissions page in a new tab; this tab cannot
 * observe that tab finishing, so the only reliable signal is the connection state
 * changing by the time this tab is focused again. These two helpers keep that
 * decision out of the component so it can be tested without mounting the shell.
 */

export const ADD_CALENDAR_ACCOUNT_PATH = "/add-calendar-account";

export function isAddAccountPath(pathname: string): boolean {
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed === ADD_CALENDAR_ACCOUNT_PATH;
}

export function isAddAccountDialogOpen(input: {
  localOpen: boolean;
  pathname: string;
}): boolean {
  return input.localOpen || isAddAccountPath(input.pathname);
}

/** Whether the add-account dialog should close because the connection arrived. */
export function shouldCloseAddAccountAfterReturn(input: {
  /** The dialog is currently open. */
  open: boolean;
  /** The dialog was opened while no Google connection existed. */
  openedDisconnected: boolean;
  /** The latest connection read says a calendar account is connected. */
  connected: boolean;
}): boolean {
  return input.open && input.openedDisconnected && input.connected;
}

/**
 * Whether a focus/visibility return should re-read the connection.
 *
 * Only while the add-account dialog is open: a user who alt-tabs for another
 * reason must not trigger provider reads.
 */
export function shouldRefreshConnectionOnReturn(input: {
  open: boolean;
  blockingConnectOpen?: boolean;
  /** The previous event was a blur/hidden transition rather than a return. */
  returning: boolean;
}): boolean {
  return (input.open || input.blockingConnectOpen === true) && input.returning;
}

export async function settleAddAccountReturn<T extends { id: string }>(input: {
  knownIds: readonly string[];
  refetch: () => Promise<{
    data?: { connections?: readonly T[] } | null | undefined;
    error?: unknown;
  }>;
  onGained: () => void;
}): Promise<boolean> {
  const result = await input.refetch();
  if (
    result.error != null ||
    result.data == null ||
    result.data.connections == null
  ) {
    throw new Error(
      "Connection read failed; cannot tell whether an account was added",
    );
  }
  const gained = connectionsGained(input.knownIds, result.data.connections);
  if (gained) input.onGained();
  return gained;
}

export type AddAccountReturnOutcome =
  | { status: "gained" }
  | { status: "unchanged" }
  | { status: "unreadable"; error: unknown };

export async function checkAddAccountReturn<T extends { id: string }>(
  input: Parameters<typeof settleAddAccountReturn<T>>[0],
): Promise<AddAccountReturnOutcome> {
  try {
    return (await settleAddAccountReturn(input))
      ? { status: "gained" }
      : { status: "unchanged" };
  } catch (error) {
    return { status: "unreadable", error };
  }
}
