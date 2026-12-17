export type GoogleConnectOfferInput = {
  isAuthenticated: boolean;
  connectionQueried: boolean;
  connectionStatus: string | undefined;
  offerStateQueried: boolean;
  offerDismissed: unknown;
  dismissedForThisSession?: boolean;
  hasAnyConnectedCalendar: boolean;
  sessionUnauthorized?: boolean;
  hasLocalCalendar?: boolean;
  readFailed?: boolean;
  eventReadSettled?: boolean;
};

export function connectOfferStateSettled(query: {
  isSuccess: boolean;
  isError: boolean;
}): boolean {
  return query.isSuccess || query.isError;
}

export function shouldShowGoogleConnectOffer(
  input: GoogleConnectOfferInput,
): boolean {
  if (!input.isAuthenticated) return false;
  if (input.sessionUnauthorized) return false;
  if (!input.connectionQueried) return false;
  if (input.connectionStatus !== "not_connected") return false;
  if (!input.offerStateQueried) return false;
  if (input.readFailed) return false;
  if (input.eventReadSettled === false) return false;
  // A dismissal this session always holds: the user just said no on this page.
  if (input.dismissedForThisSession) return false;
  if (input.hasLocalCalendar) return false;
  return input.offerDismissed === false || !input.hasAnyConnectedCalendar;
}

export function shouldShowBlockingConnectOffer(
  input: Omit<GoogleConnectOfferInput, "eventReadSettled">,
): boolean {
  return shouldShowGoogleConnectOffer({ ...input, eventReadSettled: true });
}

/**
 * Whether the "nothing connected" state must be answered by the blocking dialog.
 *
 * Source renders `blockingConnectCalendarDialog` — title "Connect your calendar", the account it will keep
 * you signed in as, the provider buttons and "Learn more" / "Log out" / "Switch account" — when the user has
 * no calendar account at all. Ours drew a dismissible notice in the toolbar instead, which pushed the grid
 * header down and left an empty grid with no way forward. The notice stays for the softer state (a dismissal
 * that can still fall back on another connected calendar); the dialog takes the dead-end state.
 */
export function shouldShowBlockingConnectDialog(input: {
  showConnectOffer: boolean;
  hasAnyCalendarAccount: boolean;
  hasLocalCalendar: boolean;
  readFailed?: boolean;
  sessionUnauthorized?: boolean;
  settingsRouteActive?: boolean;
  workspaceDialogOpen?: boolean;
  connectionAnsweredNotConnected?: boolean;
  eventReadSettled?: boolean;
}): boolean {
  // The dead end is "no calendar account at all", not "none currently usable": an account whose grant
  // lapsed still exists and is answered by the permissions dialog instead.
  return (
    input.eventReadSettled !== false &&
    (input.showConnectOffer || input.connectionAnsweredNotConnected === true) &&
    !input.readFailed &&
    !input.sessionUnauthorized &&
    !input.hasAnyCalendarAccount &&
    !input.hasLocalCalendar &&
    !input.settingsRouteActive &&
    !input.workspaceDialogOpen
  );
}

export function shouldShowBlockingPermissionsDialog(input: {
  connectionStatus: string | undefined;
  hasAnyCalendarAccount: boolean;
}): boolean {
  // A lapsed grant on an account that still exists is the permissions dialog's state; with no account at
  // all the connect dialog owns it.
  if (!input.hasAnyCalendarAccount) return false;
  return (
    input.connectionStatus === "needs_grant" ||
    input.connectionStatus === "needs_reauth"
  );
}
