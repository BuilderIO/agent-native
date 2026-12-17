import { lazy } from "react";

export const LazyCalendarWorkspaceDialog = lazy(() =>
  import("@/components/calendars/CalendarWorkspaceDialog").then((module) => ({
    default: module.CalendarWorkspaceDialog,
  })),
);

/**
 * Shell dialogs that are never part of the first paint.
 *
 * The studio shell renders these dialogs unconditionally (they return null
 * while closed), which used to bake their code into the `/home` route chunk.
 * Loading them through `React.lazy` keeps the route chunk small and lets each
 * dialog arrive only once the shell has painted; nothing is switched off and
 * the same components, props and handlers are used at the call sites.
 *
 * The call sites wrap each binding in its own `Suspense` boundary (see
 * `CalendarStudio`), so one dialog's chunk can never hold back another's, and a
 * dialog that is already open on the first render shows a labelled status
 * region instead of nothing while its chunk loads.
 */
export const LazyCalendarBlockingConnectDialog = lazy(() =>
  import("@/components/calendars/CalendarBlockingConnectDialog").then(
    (module) => ({
      default: module.CalendarBlockingConnectDialog,
    }),
  ),
);

export const LazyCalendarGuestUpdatesDialog = lazy(() =>
  import("@/components/calendars/CalendarGuestUpdatesDialog").then(
    (module) => ({
      default: module.CalendarGuestUpdatesDialog,
    }),
  ),
);

export const LazyCalendarRecurringMoveDialog = lazy(() =>
  import("@/components/calendars/CalendarRecurringMoveDialog").then(
    (module) => ({
      default: module.CalendarRecurringMoveDialog,
    }),
  ),
);

export const LazyCalendarRecurringDeleteDialog = lazy(() =>
  import("@/components/calendars/CalendarRecurringDeleteDialog").then(
    (module) => ({ default: module.CalendarRecurringDeleteDialog }),
  ),
);

export const LazyCalendarRsvpResponseDialog = lazy(() =>
  import("@/components/calendars/CalendarRsvpResponseDialog").then(
    (module) => ({ default: module.CalendarRsvpResponseDialog }),
  ),
);

/**
 * The lost-grant recovery dialog is shown only when a connected account has
 * lapsed, and it used to be imported by the shell for a state most visits never
 * see. Its chunk now arrives when that state is first rendered.
 */
export const LazyCalendarAccessRecoveryDialog = lazy(() =>
  import("@/components/CalendarAccessRecoveryDialog").then((module) => ({
    default: module.CalendarAccessRecoveryDialog,
  })),
);

export const LazyGuestEditFailedDialog = lazy(() =>
  import("@/components/GuestEditFailedDialog").then((module) => ({
    default: module.GuestEditFailedDialog,
  })),
);

/**
 * Removing a calendar from the list is one menu row's confirmation dialog, and it
 * is the only static path to the shared alert-dialog primitives, so it used to put
 * that whole module in the calendar's first-paint graph. The call site wraps it in
 * its own Suspense boundary like every other shell dialog here; the dialog opens
 * as soon as its chunk arrives and nothing else about the action changes.
 */
export const LazyCalendarRemoveFromListDialog = lazy(() =>
  import("@/components/calendars/CalendarRemoveFromListDialog").then(
    (module) => ({ default: module.CalendarRemoveFromListDialog }),
  ),
);

export const LazyCalendarTimeZoneChangeDialog = lazy(() =>
  import("@/components/calendars/CalendarTimeZoneChangeDialog").then(
    (module) => ({ default: module.CalendarTimeZoneChangeDialog }),
  ),
);

export const LazySendFeedbackDialog = lazy(() =>
  import("@/components/feedback/SendFeedbackDialog").then((module) => ({
    default: module.SendFeedbackDialog,
  })),
);
