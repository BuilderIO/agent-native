import {
  CustomViewChip,
  usePointScroll,
} from "@agent-native/toolkit/app/house/custom-view-ui";
import { customViewIdSchema } from "@agent-native/toolkit/app/house/custom-views";
import {
  isInlineEmbed,
  useInlineEmbedHeight,
  useInlineEmbedState,
} from "@agent-native/toolkit/app/house/inline-embed";

import "@agent-native/toolkit/app/house/custom-view-ui.css";
import {
  useModsConfirmedOff,
  useModsOn,
} from "@agent-native/toolkit/app/house/mods-provider";
import { sendToAgentChat } from "@agent-native/core/client/agent-chat";
import { trackEvent } from "@agent-native/core/client/analytics";
import { appPath } from "@agent-native/core/client/api-path";
import { useFeatureFlag } from "@agent-native/core/client/feature-flags";
import {
  callAction,
  registerSignOutCleanup,
  useDbSync,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { startWorkspaceProviderOAuth } from "@agent-native/core/client/integrations";
import { OPEN_SETTINGS_PAGE_EVENT } from "@agent-native/core/client/navigation";
import { useOrg } from "@agent-native/core/client/org";
import { buildSignInReturnHref } from "@agent-native/core/client/sign-in-return";
import { signOut } from "@agent-native/core/client/sign-out";
import { uploadEditorImage } from "@agent-native/core/client/uploads";
import { readConnectionOAuthCallbackError } from "@agent-native/core/connections/oauth-callback-error";
import {
  addSurfaceVisibilityListener,
  isSurfaceHidden,
} from "@agent-native/core/surface-visibility";
import {
  isSettingsPathname,
  readSettingsReturnPath,
  rememberSettingsReturnPath,
} from "@agent-native/toolkit/app/settings/shell";
import { COMMAND_MENU_OPEN_EVENT } from "@agent-native/toolkit/app/shared";
import { LazyChunkErrorBoundary } from "@agent-native/toolkit/app/shared/LazyChunkErrorBoundary";
import { LazyChunkRetryFallback } from "@agent-native/toolkit/app/shared/LazyChunkRetryFallback";
import { triggerHapticImpact } from "@agent-native/toolkit/hooks/haptics";
import { usePointerDownPrefetch } from "@agent-native/toolkit/hooks/use-pointerdown-prefetch";
import { IconButton as HouseCreateButton } from "@/components/ui/base-ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { sonnerToast } from "@/components/ui/sonner";
import type {
  CalendarDraftReview,
  CalendarDraftReviewRef,
} from "@shared/calendar-agent-draft";
import {
  conferencingProviderForAccount,
  type CalendarConferencingSettings,
  type CalendarConferencingSettingsUpdate,
} from "@shared/calendar-conferencing-settings";
import type { CalendarHoldGroup } from "@shared/calendar-holds";
import { buildPendingChangeStates } from "@shared/calendar-pending-changes";
import {
  isWelcomeChecklistOutstanding,
  calendarHiddenWeekdays,
  calendarTimeFormatHourCycle,
  DEFAULT_CALENDAR_VIEW_SETTINGS,
  MAX_CALENDAR_DISPLAY_TIME_ZONES,
  type CalendarHourCycle,
  type CalendarInterfaceTheme,
  type CalendarViewSettings,
} from "@shared/calendar-view-settings";
import type { GoogleEventColorId } from "@shared/event-colors";
import { EVENT_TITLE_EXPECTATION_LIMIT } from "@shared/event-title";
import {
  CALENDAR_FOCUS_BLOCKS,
  CONTACTS_UNAVAILABLE_NOTICE,
} from "@shared/feature-flags";
import {
  presentQaFixtureAccountLabel,
  presentQaFixtureDisplayName,
} from "@shared/qa-fixture-identity";
import type {
  CalendarColor,
  CalendarEvent,
  CalendarEventAttendeeInput,
  CalendarEventUpdateType,
  CalendarPayload,
  CalendarSource,
} from "@shared/types";
import {
  IconChevronLeft,
  IconEdit,
  IconLayoutSidebar,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconLayoutSidebarRight,
  IconLayoutSidebarRightExpand,
  IconX,
} from "@tabler/icons-react";
import {
  hashKey,
  replaceEqualDeep,
  useQueryClient,
} from "@tanstack/react-query";
import { useTheme } from "next-themes";
import type { ComponentProps, CSSProperties } from "react";
import {
  type Dispatch,
  type SetStateAction,
  Suspense,
  lazy,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  useLocation,
  useNavigate,
  UNSAFE_DataRouterStateContext,
  useNavigationType,
  type NavigateOptions,
  useParams,
  useSearchParams,
} from "react-router";

import type {
  EditTarget,
  EventEditorBeforeClose,
  EventEditorValues,
  FocusEditorTarget,
} from "@/components/calendar-event-helpers";
import { getEventStartDate } from "@/components/calendar-event-helpers";
import type { SeriesDirection } from "@/components/calendar-series-navigation";
import type { CalendarEventFieldUpdate } from "@/components/CalendarEventInlineFields";
import { canShowAllDayToggle } from "@/components/CalendarGrid";
import { createCalendarColorController } from "@/components/calendars/calendar-color-controller";
import { calendarColorLabel } from "@/components/calendars/calendar-color-label";
import {
  CalendarDraftTitleContext,
  createCalendarEditorSnapshot,
} from "@/components/calendars/calendar-editor-snapshot";
import {
  createCalendarEventDeletionController,
  calendarEventDeletionBlockedToast,
  calendarEventWriteErrorMessage,
  isCalendarEventTitleConflict,
  type BatchDeleteInput,
  type BatchDeleteResult,
  type EventDeletionNotice,
  type PendingEventDeletions,
} from "@/components/calendars/calendar-event-deletion-controller";
import { effectiveEventDeletionNotice } from "@/components/calendars/calendar-event-deletion-copy";
import { calendarEventDuplicateToast } from "@/components/calendars/calendar-event-duplicate-copy";
import { calendarEventResponseStatusBlockedToast } from "@/components/calendars/calendar-event-refusal-copy";
import {
  createCalendarEventSaveController,
  pendingSaveSeriesDescriptionProps,
  canSaveRecurringFollowing,
  recurringSaveRuleChange,
  recurringSaveScopeChoices,
  eventHasNotifiableParticipants,
  type PendingEventSave,
  type PendingRsvpResponseSave,
  type ManageEventInput,
} from "@/components/calendars/calendar-event-save-controller";
import {
  createCalendarEventSelectionController,
  captureCalendarSelectionContext,
} from "@/components/calendars/calendar-event-selection-controller";
import {
  preloadCalendarEventSurfaces,
  useCalendarEventSurfacePreload,
} from "@/components/calendars/calendar-event-surface-preload";
import { guestParticipantChanges } from "@/components/calendars/calendar-guest-participants";
import { calendarGuestSaveToast } from "@/components/calendars/calendar-guest-save-toast";
import { calendarHiddenWeekendNotice } from "@/components/calendars/calendar-hidden-day-notice";
import {
  type CalendarInlineUpdate,
  type CalendarInlineDecision,
} from "@/components/calendars/calendar-inline-save";
import {
  buildPendingChangeRows,
  pendingChangeSnapshotFromEditorValues,
  pendingChangeSnapshotFromEvent,
  pendingChangeSnapshotFromInlineUpdate,
} from "@/components/calendars/calendar-pending-changes";
import { pendingChangesCopyFor } from "@/components/calendars/calendar-pending-changes-copy";
import { createCalendarRemoveFromListController } from "@/components/calendars/calendar-remove-from-list-controller";
import {
  getCalendarSidebarMenuActions,
  googleCalendarSettingsHref,
} from "@/components/calendars/calendar-sidebar-menu-model";
import { createCalendarVisibilityController } from "@/components/calendars/calendar-visibility-controller";
import { CalendarAgentDismissSurface } from "@/components/calendars/CalendarAgentDismissSurface";
import { CalendarAgentNavigation } from "@/components/calendars/CalendarAgentNavigation";
import { CalendarEventCreatePreview } from "@/components/calendars/CalendarEventCreatePreview";
import { CalendarFocusBlocksControl } from "@/components/calendars/CalendarFocusBlocksControl";
import { CalendarInviteSection } from "@/components/calendars/CalendarInviteSection";
import {
  CalendarUpdateRequiredScreen,
  useCalendarRemoteConfig,
  useCalendarRemoteConfigLoader,
} from "@/components/calendars/CalendarRemoteConfig";
import {
  calendarRowBlocking,
  type CalendarRowMenuData,
} from "@/components/calendars/CalendarSidebarRowMenu";
import {
  CalendarStudioCurrentPanel,
  type CurrentSchedulingProps,
  type CurrentSearchProps,
  type CurrentEditorProps,
  type CurrentDetailsProps,
} from "@/components/calendars/CalendarStudioCurrentPanel";
import {
  CalendarPeriodLengthControl,
  CalendarStudioToolbarSurface,
} from "@/components/calendars/CalendarStudioToolbarSurface";
import {
  CalendarWelcomeChecklist,
  effectiveWelcomeChecklist,
  mergeSavedWelcomeChecklist,
  useCalendarWelcomeChecklistSave,
} from "@/components/calendars/CalendarWelcomeChecklist";
import { createEventPopoverController } from "@/components/calendars/event-popover-controller";
import {
  LazyCalendarWorkspaceDialog as CalendarWorkspaceDialog,
  LazyCalendarGuestUpdatesDialog as CalendarGuestUpdatesDialog,
  LazyCalendarRecurringDeleteDialog as CalendarRecurringDeleteDialog,
  LazyCalendarRecurringMoveDialog as CalendarRecurringMoveDialog,
  LazyCalendarRemoveFromListDialog as CalendarRemoveFromListDialog,
  LazyCalendarAccessRecoveryDialog as CalendarAccessRecoveryDialog,
  LazyGuestEditFailedDialog as GuestEditFailedDialog,
  LazyCalendarRsvpResponseDialog as CalendarRsvpResponseDialog,
  LazyCalendarBlockingConnectDialog as CalendarBlockingConnectDialog,
  LazyCalendarTimeZoneChangeDialog as CalendarTimeZoneChangeDialog,
  LazySendFeedbackDialog as SendFeedbackDialog,
} from "@/components/calendars/lazy-calendar-shell-dialogs";
import { LazyCalendarEventEditor } from "@/components/calendars/LazyCalendarEventEditor";
import {
  LazyCalendarEventPopoverHeader,
  LazyCalendarEventPopoverSurface,
} from "@/components/calendars/LazyCalendarEventPopover";
import { LazyCalendarEventDetailsPanel } from "@/components/calendars/LazyCalendarEventSurfaces";
import { LazyCalendarStudioSettingsSurface } from "@/components/calendars/LazyCalendarStudioSettingsSurface";
import { mergeMeetWithAttendees } from "@/components/calendars/meet-with-draft-attendees";
import {
  monthViewRoadblockMessage,
  showMonthViewRoadblockToast,
} from "@/components/calendars/month-view-roadblock";
import {
  overlayParticipantsOf,
  requiredOverlayParticipantsOf,
  type ParticipantOverlayControls,
  ParticipantOverlayProvider,
} from "@/components/calendars/participant-overlay-context";
import { SuggestedSlotsBar } from "@/components/calendars/SuggestedSlotsBar";
import { useCalendarBlockRules } from "@/components/calendars/use-calendar-block-rules";
import { useCalendarExportAvailability } from "@/components/calendars/use-calendar-export-availability";
import { useCalendarHoldGroups } from "@/components/calendars/use-calendar-hold-groups";
import { useCalendarInlineSave } from "@/components/calendars/use-calendar-inline-save";
import { useCalendarRowVisibility } from "@/components/calendars/use-calendar-row-visibility";
import { useInviteSuggestions } from "@/components/calendars/use-invite-suggestions";
import { useMeetWithOverlays } from "@/components/calendars/use-meet-with-overlays";
import {
  teammateCalendarId,
  useTeammateOverlays,
} from "@/components/calendars/use-teammate-overlays";
import { useCalendarActionMutation } from "@/components/calendars/useCalendarActionMutation";
import { useCalendarAgentHost } from "@/components/calendars/useCalendarAgentHost";
import {
  normalizeViewMode,
  type CalendarAgentDraftRequest,
} from "@/components/calendars/useCalendarAgentNavigation";
import { useCalendarAgentOpenState } from "@/components/calendars/useCalendarAgentOpenState";
import { useCalendarMaintenance } from "@/components/calendars/useCalendarMaintenance";
import { useCalendarStudioSettingsController } from "@/components/calendars/useCalendarStudioSettingsController";
import { useCreatePlaceholderAnchor } from "@/components/calendars/useCreatePlaceholderAnchor";
import { setRecentLocationsPersister } from "@/components/event-recents";
import { CalendarDayPlan } from "@/components/house/CalendarDayPlan";
import { Button as HouseAction } from "@/components/house/forms";
import {
  useCalendarHouseRoot,
  useHousePart,
  useIsHouseSkin,
} from "@/components/house/kit";
import { useHouse, useHouseScope } from "@/components/house/surface";
import { useSchedulingPanePersistence } from "@/components/scheduling/useSchedulingPanePersistence";
import {
  eventCopyInputs,
  eventCopyInputsAtSlot,
  canCopyCalendarEvent,
  createCalendarClipboardController,
  resolveCopyTargetCalendar,
  resolvePastedEvents,
} from "@/components/shortcuts/calendar-event-clipboard";
import {
  holdPasteUpdates,
  splitCopiedHolds,
} from "@/components/shortcuts/calendar-hold-clipboard";
import { CalendarAccountRouteDialog } from "@/components/views/CalendarAccountRouteDialog";
import { DayCountPickerDialog } from "@/components/views/CalendarStudioViews";
import { warmCalendarTimeZoneCatalog } from "@/components/warm-calendar-time-zone-catalog";
import { useCalendarLab } from "@/hooks/use-calendar-lab";
import { useCalendarShellPainted } from "@/hooks/use-calendar-shell-painted";
import {
  calendarMaintenanceStore,
  isCalendarMaintenanceError,
} from "@/lib/api-maintenance";
import { cachedDateTimeFormat } from "@/lib/cached-intl";
import { accessRecoveryAccountLabel } from "@/lib/calendar-access-recovery-account";
import {
  recoveryDismissalKey,
  shouldShowAccessRecovery,
} from "@/lib/calendar-access-recovery-visibility";
import {
  CALENDAR_ACCOUNT_CONNECTION_COMPLETE_EVENT,
  consumeAccountConnectPending,
  refreshAfterAccountConnect,
  watchAccountConnectionCompletion,
} from "@/lib/calendar-account-connection-complete";
import {
  actionErrorMessage,
  callInteractiveAction,
  getBrowserTabId,
  invalidateForegroundActionQueries,
  prepareUiActionCapability,
  tryCallActionKeepalive,
  useActionQuery,
  useSession,
} from "@/lib/calendar-action-hooks";
import {
  checkAddAccountReturn,
  isAddAccountDialogOpen,
  isAddAccountPath,
  shouldCloseAddAccountAfterReturn,
  shouldRefreshConnectionOnReturn,
} from "@/lib/calendar-add-account-return";
import { isAgendaReadWaiting } from "@/lib/calendar-agenda-read-waiting";
import { onAgentTravelTimeZone } from "@/lib/calendar-agent-ui-state";
import { publishCalendarAgentUrl } from "@/lib/calendar-agent-url-state";
import { classifyCalendarBlockResult } from "@/lib/calendar-block-result";
import {
  committedTitleUndo,
  runCalendarUndo,
} from "@/lib/calendar-committed-edit-undo";
import { useConflictPreviewFlag } from "@/lib/calendar-conflict-preview-flag";
import {
  chooseConnectRoute,
  createConnectCleanupSlot,
  createConnectCompletionId,
  once,
  reuseOpenConnectPopup,
} from "@/lib/calendar-connect-fallback";
import {
  shouldShowBlockingConnectDialog,
  shouldShowBlockingConnectOffer,
  connectOfferStateSettled,
  shouldShowGoogleConnectOffer,
} from "@/lib/calendar-connect-offer";
import { watchConnectPopupLifetime } from "@/lib/calendar-connect-popup-watch";
import { resolveNewEventCalendarId } from "@/lib/calendar-create-default";
import { createEntryKeepsOpenDraft } from "@/lib/calendar-create-draft";
import {
  allDayDraftEndDate,
  readCreateDraft,
  restoreCreateDraft,
  writeCreateDraft,
} from "@/lib/calendar-create-draft-persistence";
import { calendarCreateHref } from "@/lib/calendar-create-href";
import {
  applyCalendarDraftTimeRange,
  calendarDraftTimeRange,
  type CalendarDraftTimeRange,
  openEditorDraftTimeRange,
} from "@/lib/calendar-draft-time-range";
import {
  isEditorWritePending,
  trackPendingEventWrite,
  type PendingEventWriteCounts,
} from "@/lib/calendar-editor-write-pending";
import { calendarEscapeAction } from "@/lib/calendar-escape-close";
import {
  clearDeletedEventTombstones,
  collectDeletedSeriesEventIds,
  invalidatePersistedCalendarEventWindows,
  invalidatePersistedCalendarEventWindowsAfterWrite,
  persistCalendarEventWindowsNow,
  readDeletedEventTombstones,
  recordDeletedEventTombstones,
  resolveOptimisticSeriesDeleteScope,
} from "@/lib/calendar-event-persistence";
import {
  calendarSyncOptions,
  calendarChangeEventIds,
  eventReadAffectedByChange,
  isNavigateCommandEvent,
  type SyncEventLike,
} from "@/lib/calendar-event-read-invalidation";
import { isCalendarPausedError } from "@/lib/calendar-event-read-retry";
import {
  createCalendarEventWriteQueue,
  createOwnEventTitleHistory,
  type CalendarEventWriteQueue,
} from "@/lib/calendar-event-write-queue";
import { createCalendarFailedSaveRetries } from "@/lib/calendar-failed-save-retry";
import {
  reconnectTargetOptions,
  startGoogleCalendarConnectGuarded,
  type GoogleConnectUnavailable,
} from "@/lib/calendar-google-connect";
import { CALENDAR_HELP_LINKS } from "@/lib/calendar-help-links";
import {
  calendarHoldDraftInput,
  optimisticCalendarHoldGroup,
} from "@/lib/calendar-hold-draft";
import { holdDeletePlan, holdGroupsToChips } from "@/lib/calendar-hold-events";
import { calendarEventsIncomplete } from "@/lib/calendar-incomplete-events";
import {
  calendarGridTimeTop,
  calendarHourViewportHeight,
} from "@/lib/calendar-initial-scroll";
import { calendarPlatformShortcutText } from "@/lib/calendar-keyboard-shortcuts";
import {
  calendarDatePath,
  calendarEventSelectionHref,
  readCalendarGroupSelection,
  readCalendarLocation,
  resolveInitialAlignedDate,
  withCalendarGroupSelection,
  withCalendarViewParams,
  withoutEmptyEventId,
} from "@/lib/calendar-location-state";
import {
  DEFAULT_CALENDAR_NOTIFICATION_SOUND,
  playCalendarNotificationSound,
} from "@/lib/calendar-notification-sound";
import { warnCalendarOfflineSave } from "@/lib/calendar-offline-save-warning";
import {
  OPTIMISTIC_COPY_ID_PREFIX,
  optimisticEventCopy,
} from "@/lib/calendar-optimistic-copy";
import { decideOverrideAdoption } from "@/lib/calendar-override-adoption";
import {
  formatCalendarMonthTitle,
  formatCalendarPeriodTitle,
} from "@/lib/calendar-page-title";
import {
  isCalendarCompactWelcomeChecklistViewport,
  isCalendarMobilePortraitViewport,
  isCalendarPhoneViewport,
  isCalendarPhoneWidthViewport,
  isCalendarPortraitPhoneViewport,
  isCalendarPortraitTabletEditorViewport,
  isCalendarTabletShellViewport,
  subscribeCalendarViewport,
} from "@/lib/calendar-phone-viewport";
import {
  calendarProfilePhotoQueryOptions,
  commitCalendarProfilePhoto,
} from "@/lib/calendar-profile-photo-query";
import {
  CALENDAR_PROVIDER_WRITE_PROGRESS,
  CALENDAR_PROVIDER_WRITE_TIMEOUT_MS,
  calendarProviderMutationId,
  type CalendarProviderWriteProgress,
} from "@/lib/calendar-provider-writes";
import {
  calendarEventReadTiming,
  calendarPushUnavailable,
  pushWatchedCalendarIds,
  refreshCalendarEventReads,
  useCalendarPushChannels,
} from "@/lib/calendar-push-sync";
import {
  calendarCanCreateEvent,
  calendarCreateGate,
  calendarReadFailureText as readFailureText,
} from "@/lib/calendar-read-failure";
import { recurringMoveChangesDay } from "@/lib/calendar-recurring-move";
import {
  calendarBoundaryHomeUrl,
  resolveCalendarRouteBoundary,
  type CalendarRouteBoundary,
} from "@/lib/calendar-route-boundaries";
import { calendarSaveIndicatorStore } from "@/lib/calendar-save-indicator";
import {
  isUnreadableEventId,
  selectedEventRailState,
  selectedEventVanished,
  syncRefreshDecision,
} from "@/lib/calendar-selected-event-vanished";
import { useCalendarSessionUnauthorized } from "@/lib/calendar-session-unauthorized";
import { attachCalendarSheetSwipeDismiss } from "@/lib/calendar-sheet-swipe";
import {
  isMobileSidebarOverlayOpen,
  nextMobileSidebarVisibility,
} from "@/lib/calendar-sidebar-breakpoint";
import {
  readCalendarSwrSnapshot,
  writeCalendarSwrSnapshot,
} from "@/lib/calendar-swr-cache";
import { calendarThemeMode } from "@/lib/calendar-theme";
import { calendarInsightsPrimary } from "@/lib/calendar-time-insights";
import { calendarPeriodWeekNumber } from "@/lib/calendar-week-number";
import {
  captureWindowSnapshots,
  restoreWindowEventSnapshots,
  restoreWindowSnapshots,
  type WindowSnapshot,
} from "@/lib/calendar-write-rollback";
import type { CarriedCreateEdits } from "@/lib/carried-create-edits";
import {
  appEventIdForClientId,
  isProviderWritePendingError,
  isUncertainWriteError,
  localEventIdForClientMutation,
  withClientEventId,
} from "@/lib/client-event-id";
import {
  analyzeEventConflictPreview,
  type ConflictPreviewAlternative,
} from "@/lib/conflict-preview";
import {
  CREATE_PLACEHOLDER_EVENT_ID,
  createPlaceholderEvent,
} from "@/lib/create-placeholder-event";
import { isGuestEditRefusal, snapshotEvent } from "@/lib/guest-edit-failure";
import { draftClientMutationId } from "@/lib/pending-create-draft";
import { schedulingManagerVisible } from "@/lib/scheduling-manager-visibility";
import {
  calendarEventPageTitle,
  useCalendarDocumentTitle,
} from "@/lib/use-calendar-document-title";
import { useCalendarProfileName } from "@/lib/use-calendar-profile-name";
import { useDirectCreate } from "@/lib/use-direct-create";
import { useEditorFocusReturn } from "@/lib/use-editor-focus-return";
import { useEventParticipantNames } from "@/lib/use-event-participant-names";
import { useLastKnownCalendars } from "@/lib/use-last-known-calendars";
import { useCalendarModsCommand } from "@/lib/use-mods-command";
import { usePeopleDirectory } from "@/lib/use-people-directory";
import { useRouteDialogFocusReturn } from "@/lib/use-route-dialog-focus-return";
import { useSkinCommand } from "@/lib/use-skin-command";
import { useThemeFamilyAttribute } from "@/lib/use-theme-family-attribute";

import type { CalendarCustomViewResult } from "../../actions/get-custom-view";
import {
  isRecurringSeriesAddressable,
  recurringDeleteScopes,
  recurringScopeOptions,
} from "./calendars/calendar-recurring-scope";
import {
  confirmedRsvpResponseInput,
  isRepeatEvent,
  shouldAskWhereResponseApplies,
  shouldUpdateRsvp,
  updateCachedRsvp,
} from "./calendars/calendar-rsvp";
import {
  rsvpNoteEditAnswer,
  shouldDeselectAfterRsvp,
} from "./calendars/calendar-rsvp-note-edit";
import {
  calendarRsvpAnswerToast,
  calendarRsvpOrganizerName,
} from "./calendars/calendar-rsvp-response-copy";
import { CalendarPanelShortcutKeys } from "./calendars/CalendarPanelShortcutKeys";
import { useFirstSeriesInstance } from "./calendars/use-first-series-instance";
import { useCalendarTooltip } from "./use-calendar-tooltip";
import {
  PANE_HIDES_CONTEXT_PANEL_BELOW,
  PANE_HIDES_SIDEBAR_BELOW,
  usePaneWidth,
} from "./use-pane-width";

export type {
  EditTarget,
  EventEditorValues,
} from "@/components/calendar-event-helpers";
export { LazyCalendarEventEditor as CalendarEventEditor } from "@/components/calendars/LazyCalendarEventEditor";
export {
  LazyCalendarEventDetailsPanel as DetailsPanel,
  LazyEventPopoverHeader as EventPopoverHeader,
} from "@/components/calendars/LazyCalendarEventSurfaces";
export { MiniMonth } from "@/components/CalendarMiniMonth";

import type { CalendarVisibilityUpdate } from "@shared/calendar-visibility";
import { calendarYearFromPath, calendarYearPath } from "@shared/calendar-year";

import { CALENDAR_AGENT_THREAD_PARAM } from "@/components/calendar-agent-route";
import {
  dateKeyAtTimeZone,
  wallTimeAt,
  zonedDayEnd,
  zonedDayStart,
} from "@/components/calendar-grid-time-zone";
import type { CalendarAgentPanelProps } from "@/components/CalendarAgentPanel";
import type { CalendarEventTitleFieldHandle } from "@/components/CalendarEventTitleField";
import { clearCalendarAgentOpenTabs } from "@/components/calendars/calendar-agent-params";
import {
  canWriteCalendarEvent,
  canEditCalendarEvent,
  canInviteToCalendarEvent,
  canRespondToCalendarEvent,
} from "@/components/calendars/calendar-event-permissions";
import { deriveCalendarSidebarAccounts } from "@/components/calendars/calendar-sidebar-accounts";
import { CalendarDayTimeZoneHeader } from "@/components/calendars/CalendarDayTimeZoneHeader";
import {
  CalendarTimeZoneControls,
  getCalendarGridTimeZones,
} from "@/components/calendars/CalendarTimeZoneControls";
import { LazyCalendarAgentPanel } from "@/components/calendars/LazyCalendarAgentPanel";
import { meetingProviderName } from "@/components/calendars/shortcut-meeting";
import { selectUpcomingCalendarEvent } from "@/components/calendars/upcoming-event";
import { selectUpcomingMeeting } from "@/components/calendars/upcoming-meeting";
import { useCalendarEventPopoverAnchor } from "@/components/calendars/useCalendarEventPopoverAnchor";
import {
  useCalendarEventInviteNotifications,
  useCalendarEventReminders,
} from "@/components/calendars/useCalendarEventReminders";
import { useUpcomingMeetingClock } from "@/components/calendars/useUpcomingMeetingClock";
import { CalendarSchedulingManagerContainer } from "@/components/CalendarSchedulingManagerContainer";
import {
  CalendarViewSettingsMutationController,
  CalendarSettingsWriteCancelledError,
  type CalendarViewSettingsMutationHandle,
} from "@/components/CalendarViewSettingsMutationController";
import { rememberLocalCalendarSearchEvents } from "@/components/search/calendar-search-local-events";
import {
  CalendarSearchInput,
  useCalendarSearchFocus,
} from "@/components/search/CalendarSearchInput";
import { useCalendarSearchInput } from "@/components/search/useCalendarSearchInput";
import {
  prefetchDirectionalCalendarSearch,
  useDirectionalCalendarSearch,
} from "@/components/search/useDirectionalCalendarSearch";
import { SelectedEventReadError } from "@/components/SelectedEventReadError";
import type {
  CalendarCustomVideoLinkInput,
  CalendarProfileSettings,
  CalendarSettingsSection,
  CalendarSettingsShortcutTopic,
} from "@/components/settings";
import {
  CALENDAR_GOOGLE_PERMISSIONS_PATH,
  CALENDAR_SETTINGS_DEFAULT_TITLE_KEY,
  calendarSettingsEntryFromState,
  calendarSettingsEntryState,
  calendarSettingsPagePath,
  calendarSettingsPageTitleKey,
  calendarSettingsPathForSection,
  calendarSettingsSelectedPageId,
} from "@/components/settings/calendar-settings-paths";
import {
  preloadCalendarSettings,
  useCalendarSettingsPrefetch,
} from "@/components/settings/calendar-settings-prefetch";
import { CalendarSettingsRoot as Dialog } from "@/components/settings/CalendarSettingsFrame";
import { useRememberSettingsReturnPath } from "@/components/settings/use-remember-settings-return-path";
import { createCalendarCommandAdapter } from "@/components/shortcuts/calendar-command-adapter";
import { adjacentVisibleEvent } from "@/components/shortcuts/calendar-event-navigation";
import {
  CALENDAR2_COMMAND_MENU_DISMISS_EVENT,
  CALENDAR_PEOPLE_SEARCH_EVENT,
  CALENDAR_TRAVEL_TIME_ZONE_EVENT,
  Calendar2CommandMenuProvider,
} from "@/components/shortcuts/Calendar2CommandMenuProvider";
import { CalendarShortcutHelp } from "@/components/shortcuts/CalendarShortcutHelp";
import { createDayTravelTimeZoneSubmenu } from "@/components/shortcuts/day-travel-time-zone-command";
import {
  createCalendarShortcutHelpSections,
  type CalendarShortcutSectionId,
} from "@/components/shortcuts/shortcut-catalog";
import { useCalendarKeyboardController } from "@/components/shortcuts/useCalendarKeyboardController";
import { useShortcutHelpRoute } from "@/components/shortcuts/useShortcutHelpRoute";
import { Button, ButtonBase } from "@/components/ui/button";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { deduplicateCalendarViewEvents } from "@/components/views/calendar-view-events";
import { CalendarAgendaView } from "@/components/views/CalendarAgendaView";
import {
  CalendarInitialSidebar,
  CalendarInitialSkeleton,
} from "@/components/views/CalendarInitialSkeleton";
import { CalendarStudioGridSurface } from "@/components/views/CalendarStudioGridSurface";
import { CalendarYearOverview } from "@/components/views/CalendarYearOverview";
import {
  calendarConnectReturnPath,
  rememberCalendarConnectReturn,
} from "@/lib/calendar-connect-return";
import {
  addDays,
  shiftVisibleDay,
  shiftVisibleDays,
  calendarDayCountFromViewMode,
  calendarDayCountViewMode,
  calendarPeriodTitleDate,
  mostVisibleMonth,
  calendarTodayNavigation,
  calendarPreferredLocale,
  dateKey,
  displayedDays,
  fitDayCountPeriodStart,
  formatDateLabel,
  isCalendarViewMode,
  parseDateKey,
  visibleDays,
  type CalendarViewMode,
} from "@/lib/calendar-dates";
import {
  calendarEventReadRetryDelay,
  calendarRateLimitRetryAt,
  calendarPayloadAfterReadFailure,
  isCalendarConnectionFailure,
  isCalendarRateLimitError,
  isCalendarSessionError,
  shouldRetryCalendarEventRead,
} from "@/lib/calendar-event-read-retry";
import {
  CALENDAR_EVENT_WINDOW_STALE_MS,
  calendarEventWindowCovers,
  calendarEventsForWindow,
  confirmedCalendarEventsForOwner,
  mergeConfirmedCalendarEvents,
  type CalendarPayloadWithConfirmations,
  deleteConfirmedCalendarEventWindows,
  confirmedDeletedCalendarSeries,
  confirmedTruncatedCalendarSeries,
  truncateConfirmedCalendarEventWindows,
  invalidateCalendarEventWindows,
  markCalendarEventWindowIncomplete,
  markOtherCalendarEventWindowsIncomplete,
  refreshCalendarEventWindows,
  confirmedDeletionPaintedInWindow,
  confirmedEditPaintedInWindow,
  paintPendingCreatedEvent,
  releaseConfirmedCalendarEventWindows,
  selectCalendarEventWindow,
  upsertCalendarEventWindows,
} from "@/lib/calendar-event-window";
import {
  calendarShellInitialized,
  isCalendarBootGridPending,
  isCalendarGridAwaitingEvents,
  isCalendarGridLoading,
  isCalendarViewSettingsPending,
  needsInitialDateTimeZoneSync,
  padInitialReadRangeForUnsettledZone,
  resolveInitialCalendarDate,
} from "@/lib/calendar-initial-date";
import {
  calendarPhonePages,
  calendarPhonePageReadRange,
} from "@/lib/calendar-phone-pages";
import {
  calendarEventFromSearchHref,
  calendarBackToSearchHref,
  calendarSearchEscapeHref,
  calendarSearchExitHref,
  calendarSearchHref,
  calendarSearchResultsVisible,
  calendarSearchRevealDate,
} from "@/lib/calendar-search-navigation";
import { calendarEventsWithSearchReveal } from "@/lib/calendar-search-reveal";
import { selectionDate } from "@/lib/calendar-selection-date";
import { selectCalendarUpcomingReadWindow } from "@/lib/calendar-upcoming-read-window";
import {
  calendarDaysPerPeriodToPersist,
  calendarOpeningView,
  calendarPeriodStartFor,
  calendarChosenView,
  calendarViewAfterMonth,
  calendarViewSwitchDate,
  createCalendarDaysPerPeriodSync,
} from "@/lib/calendar-view-preference";
import { isCalendarEventDeclinedByCurrentUser } from "@/lib/calendar-view-settings";
import { defaultCreateSlot } from "@/lib/default-create-slot";
import { InitialLocation } from "@/lib/initial-location";
import { confirmLeaveSchedulingDraft } from "@/lib/scheduling-draft-guard";
import { markSchedulingTimeRange } from "@/lib/scheduling-time-marks";
import { useCalendarEventReadRange } from "@/lib/use-calendar-event-read-range";
import { useCalendarIdleReturn } from "@/lib/use-calendar-idle-return";
import { useCalendarResumeRefresh } from "@/lib/use-calendar-resume-refresh";
import {
  calendarWeekPrefetchWindow,
  useCalendarPhonePageEvents,
  useCalendarWeekPrefetch,
} from "@/lib/use-calendar-week-prefetch";
import { observePendingVisibility } from "@/lib/visibility-cache";
import { VisibilityQueue } from "@/lib/visibility-queue";

import "@/components/CalendarAgentCard.css";
import "@/components/CalendarEventPopover.css";
import "@/components/CalendarEventEditorRail.css";

type GridTimeZonePickerIntent = "replace" | "travel" | "add";
type EventBlockScope = "this-event" | "all-events";
type EventBlockDetails = "include-details" | "busy-only";
type ManageEventBlockInput =
  | {
      operation: "block";
      eventId: string;
      destinationCalendarId: string;
      scope: EventBlockScope;
      details: EventBlockDetails;
    }
  | {
      operation: "remove";
      eventId: string;
      destinationCalendarId: string;
      scope: "this-event";
    };
type ConnectionStatus =
  | "connected"
  | "not_connected"
  | "needs_grant"
  | "needs_reauth"
  | "error"
  | "disabled"
  | "checking";
type GoogleCalendarReconnectScope = "user" | "organization" | "app";
type GoogleCalendarScopeStatus = "granted" | "missing" | "unknown";
type GoogleCalendarScopeCapabilities = {
  eventRead: GoogleCalendarScopeStatus;
  eventWrite: GoogleCalendarScopeStatus;
  calendarList: GoogleCalendarScopeStatus;
};
type GoogleConnectionStatus = {
  status: ConnectionStatus;
  connected: boolean;
  canGrant: boolean;
  connections: Array<{
    id: string;
    label: string;
    accountLabel: string | null;
    accountEmail?: string | null;
    status: ConnectionStatus;
    grantedToApp: boolean;
    canReconnect: boolean;
    reconnectScope: GoogleCalendarReconnectScope | null;
    scopeCapabilities: GoogleCalendarScopeCapabilities;
  }>;
};

type EventPopoverState = {
  eventId: string;
  anchor: HTMLElement;
};

const LazyCalendarStudioSidebarContainer = lazy(() =>
  import("@/components/calendars/CalendarStudioSidebarContainer").then(
    ({ CalendarStudioSidebarContainer }) => ({
      default: CalendarStudioSidebarContainer,
    }),
  ),
);
const LazyCalendarTimeInsights = lazy(() =>
  import("@/components/calendars/CalendarTimeInsights").then((module) => ({
    default: module.CalendarTimeInsights,
  })),
);

const LazyCalendarPrintPreview = lazy(() =>
  import("@/components/calendars/CalendarPrintPreview").then((module) => ({
    default: module.CalendarPrintPreview,
  })),
);

function CalendarStudioSidebarContainer(
  props: ComponentProps<typeof LazyCalendarStudioSidebarContainer>,
) {
  return (
    <Suspense fallback={<CalendarInitialSidebar inShell />}>
      <LazyCalendarStudioSidebarContainer {...props} />
    </Suspense>
  );
}

const narrowPhoneQuery = "(max-width: 359px)";
// Client modules survive route remounts but are evaluated again on a full reload.
const eventReadDocumentTime = Date.now();
const EMPTY_DELETE_TOMBSTONES = new Set<string>();

function isCalendarInterfaceTheme(
  value: string,
): value is CalendarInterfaceTheme {
  return value === "system" || value === "light" || value === "dark";
}

function subscribeMobileSidebar(callback: () => void) {
  return subscribeCalendarViewport(callback);
}

function isMobileSidebar() {
  return isCalendarPhoneViewport();
}

function subscribeMobilePortrait(callback: () => void) {
  return subscribeCalendarViewport(callback);
}

function isMobilePortrait() {
  return isCalendarMobilePortraitViewport();
}

function subscribeNarrowPhone(callback: () => void) {
  const media = window.matchMedia(narrowPhoneQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function isNarrowPhone() {
  return window.matchMedia(narrowPhoneQuery).matches;
}

function CalendarAgentPanelFailureShell({
  onClose,
}: Pick<CalendarAgentPanelProps, "onClose">) {
  const t = useT();
  return (
    <CalendarAgentDismissSurface
      onClose={onClose}
      className="calendar-agent-chat relative flex h-full min-h-0 flex-col p-3"
    >
      {onClose ? (
        <button
          type="button"
          aria-label={t("calendarStudio.agentHideChat")}
          title={t("calendarStudio.agentHideChat")}
          onClick={onClose}
          className="absolute right-3 top-3 flex size-6 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <IconX size={16} aria-hidden="true" />
        </button>
      ) : null}
      <LazyChunkRetryFallback />
    </CalendarAgentDismissSurface>
  );
}

/**
 * Labelled placeholder for a shell dialog that is open before its lazy chunk
 * resolves. `sr-only` keeps the transient load silent visually while screen
 * readers learn that content is on its way. A closed dialog renders nothing.
 */
function ShellDialogLoading() {
  const t = useT();
  return (
    <div
      aria-label={t("calendarStudio.preparingDialog")}
      aria-live="polite"
      className="sr-only"
      role="status"
    />
  );
}

export function CalendarAgentPanelBoundary(props: CalendarAgentPanelProps) {
  return (
    <LazyChunkErrorBoundary
      fallback={<CalendarAgentPanelFailureShell onClose={props.onClose} />}
    >
      <LazyCalendarAgentPanel {...props} />
    </LazyChunkErrorBoundary>
  );
}

// A single meeting with guests, or a repeat event, asks before anything is
// staged, whether the delete came from the Delete key or the command menu.
function askBeforeDeleting(event: CalendarEvent) {
  return (
    event.provider === "google_calendar" &&
    Boolean(
      event.recurringEventId ||
      event.recurrence?.length ||
      event.attendees?.some((attendee) => !attendee.self && !attendee.resource),
    )
  );
}

function deleteDialogParticipants(events: readonly CalendarEvent[]) {
  const seen = new Set<string>();
  const participants: Array<{ email: string; name?: string | undefined }> = [];
  for (const event of events) {
    for (const attendee of event.attendees ?? []) {
      if (attendee.self || attendee.resource) continue;
      const key = attendee.email.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const name = attendee.displayName?.trim() || undefined;
      participants.push({ email: attendee.email, ...(name ? { name } : {}) });
    }
  }
  return participants;
}

function sameCalendarMonth(left: Date, right: Date) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth()
  );
}

export function CalendarStudio({
  suppressSettingsSurface = false,
}: {
  suppressSettingsSurface?: boolean;
} = {}) {
  const house = useHouse();
  const houseMain = useHouseScope("main");
  const houseInspector = useHouseScope("inspector");
  const houseRoot = useCalendarHouseRoot();
  const houseCanvas = useHousePart("shell.canvas");
  const houseInspectorPart = useHousePart("shell.inspector");
  const sidebarToggleTooltip = useCalendarTooltip();
  const contextToggleTooltip = useCalendarTooltip();
  const [searchParams, setSearchParams] = useSearchParams();
  const inline = isInlineEmbed(searchParams);
  const customViewId = customViewIdSchema.safeParse(
    searchParams.get("cv"),
  ).data;
  const params = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const pendingLocation = useContext(UNSAFE_DataRouterStateContext)?.navigation
    .location;
  const pendingDialogNavigation = useRef<symbol | null>(null);
  const navigateToDialogRoute = useCallback(
    async (href: string, options?: NavigateOptions) => {
      const request = Symbol();
      pendingDialogNavigation.current = request;
      try {
        await navigate(href, options);
      } finally {
        if (pendingDialogNavigation.current === request) {
          pendingDialogNavigation.current = null;
        }
      }
    },
    [navigate],
  );
  const settingsRouteActive = isSettingsPathname(location.pathname);
  const [settingsCalendarAccountId, setSettingsCalendarAccountId] = useState<
    string | null
  >(null);
  const openCommandMenu = useCallback(() => {
    window.dispatchEvent(new Event(COMMAND_MENU_OPEN_EVENT));
  }, []);
  const dismissCommandMenu = useCallback(() => {
    window.dispatchEvent(new Event(CALENDAR2_COMMAND_MENU_DISMISS_EVENT));
    const shell = document.querySelector<HTMLElement>(".calendar-shell");
    if (shell) shell.inert = settingsRouteActive;
  }, [settingsRouteActive]);
  const prefetchSettings = useCallback(() => {
    void preloadCalendarSettings().catch(() => undefined);
  }, []);
  useCalendarSettingsPrefetch(!settingsRouteActive);
  useOrg({ enabled: settingsRouteActive });
  useRouteDialogFocusReturn(settingsRouteActive, () =>
    document.querySelector<HTMLElement>(
      ".calendar-grid-surface, .calendar-month-scroll",
    ),
  );
  const navigateToSettings = useCallback(
    (section?: CalendarSettingsSection, accountId?: string | undefined) => {
      if (!settingsRouteActive) {
        rememberSettingsReturnPath(location.pathname, location.search);
      }
      if (section === "calendar-account" && accountId) {
        setSettingsCalendarAccountId(accountId);
        void navigateToDialogRoute(
          calendarSettingsPagePath("calendar-account", accountId),
        );
        return;
      }
      void navigateToDialogRoute(
        calendarSettingsPathForSection(section ?? "general"),
        section === undefined
          ? { state: calendarSettingsEntryState() }
          : undefined,
      );
    },
    [
      location.pathname,
      location.search,
      navigateToDialogRoute,
      settingsRouteActive,
    ],
  );
  useRememberSettingsReturnPath(
    location.pathname,
    location.search,
    settingsRouteActive,
  );
  useEffect(() => {
    // Remember the calendar surface the user is on, so a connect round trip that starts on a chrome
    // page still comes back to this surface (and to the panel its query carries) instead of
    // replaying a page the shell cannot open.
    rememberCalendarConnectReturn(location.pathname, location.search);
  }, [location.pathname, location.search]);
  useEffect(() => {
    // A bare settings path opens the entry's page, but one that names a page
    // in its hash or `?section=` is the shared settings router's: it resolves
    // that page itself, so this must not replace the pathname under it.
    if (
      (location.pathname === "/settings" ||
        location.pathname === "/settings/") &&
      !calendarSettingsSelectedPageId(location.hash, location.search)
    ) {
      navigate(calendarSettingsPathForSection("general"), {
        replace: true,
        state: calendarSettingsEntryState(),
      });
    }
  }, [location.hash, location.pathname, location.search, navigate]);
  const t = useT();
  const contactsNoticeEnabled = useFeatureFlag(CONTACTS_UNAVAILABLE_NOTICE.key);
  const focusBlocksEnabled = useFeatureFlag(CALENDAR_FOCUS_BLOCKS.key);
  const agentCardEnabled = useModsOn();
  const modsConfirmedOff = useModsConfirmedOff();
  const { loaded: calendarRemoteConfigLoaded } =
    useCalendarRemoteConfigLoader();
  const {
    forceUpdate: calendarUpdateRequired,
    config: { googlePush: googlePushAvailable },
  } = useCalendarRemoteConfig();
  const queryClient = useQueryClient();
  const session = useSession();
  const sessionEmail = session.session?.email ?? null;
  const sessionUnauthorized = useCalendarSessionUnauthorized();
  const { setTheme, resolvedTheme, theme } = useTheme();
  const [calendarViewSettings, setCalendarViewSettings] =
    useState<CalendarViewSettings>({ ...DEFAULT_CALENDAR_VIEW_SETTINGS });
  const resolvedLocation = useMemo(() => {
    const returnPath = settingsRouteActive ? readSettingsReturnPath() : null;
    if (returnPath) {
      const background = new URL(returnPath, "https://calendar.invalid");
      return readCalendarLocation(background.pathname, background.search);
    }
    return readCalendarLocation(location.pathname, location.search);
  }, [location.pathname, location.search, settingsRouteActive]);
  const focusHour = Number(searchParams.get("focusHour") ?? Number.NaN);
  const openingMinuteOfDay =
    Number.isFinite(focusHour) && focusHour >= 0 && focusHour < 24
      ? Math.round(focusHour * 60)
      : undefined;
  const mobileSidebar = useSyncExternalStore(
    subscribeMobileSidebar,
    isMobileSidebar,
    () => true,
  );
  const phoneWidth = useSyncExternalStore(
    subscribeCalendarViewport,
    isCalendarPhoneWidthViewport,
    () => false,
  );
  const compactWelcomeChecklistViewport = useSyncExternalStore(
    subscribeCalendarViewport,
    isCalendarCompactWelcomeChecklistViewport,
    () => false,
  );
  const tabletTimeGrid = mobileSidebar && !phoneWidth;
  const openingDays =
    tabletTimeGrid &&
    calendarViewSettings.daysPerPeriod ===
      DEFAULT_CALENDAR_VIEW_SETTINGS.daysPerPeriod
      ? 2
      : calendarViewSettings.daysPerPeriod;
  const mode = isCalendarViewMode(resolvedLocation.view)
    ? resolvedLocation.view
    : settingsRouteActive && !resolvedLocation.fromPath
      ? calendarOpeningView(calendarViewSettings.gridView, openingDays)
      : normalizeViewMode(resolvedLocation.view);
  const defaultGridViewRef = useRef<CalendarViewMode | null>(
    mode === "month" ? null : mode,
  );
  const calendarStudioActiveRef = useRef(true);
  useLayoutEffect(() => {
    calendarStudioActiveRef.current = true;
    return () => {
      calendarStudioActiveRef.current = false;
    };
  }, []);
  const defaultGridViewOwnerRef = useRef(sessionEmail);
  if (defaultGridViewOwnerRef.current !== sessionEmail) {
    defaultGridViewOwnerRef.current = sessionEmail;
    defaultGridViewRef.current = mode === "month" ? null : mode;
  }
  const skinCommand = useSkinCommand();
  const modsCommand = useCalendarModsCommand();
  const themeFamily = useThemeFamilyAttribute();
  const calendarTheme = calendarThemeMode(location.search, themeFamily);
  const referenceTheme = calendarTheme !== null;
  const pathEventId = params.eventId;
  // `/event/create` is the reserved create page, not an event detail page.
  const onEventPage =
    /^\/event\/[^/]+$/.test(location.pathname) &&
    location.pathname !== "/event/create";
  const selectedEventId =
    searchParams.get("eventId") ??
    (pathEventId && pathEventId !== "create" ? pathEventId : undefined) ??
    undefined;
  const selectedEventIdRef = useRef(selectedEventId);
  selectedEventIdRef.current = selectedEventId;
  const pathEventIdRef = useRef(pathEventId);
  pathEventIdRef.current = pathEventId;
  const agentOpenEventIdRef = useRef<string | null>(null);
  const schedulingLinksEnabled = useCalendarLab("schedulingLinks");
  const schedulingLinkId = searchParams.get("schedulingLinkId");
  const [schedulingTutorialOpen, setSchedulingTutorialOpen] = useState(false);
  const isSchedulingPanelOpen =
    schedulingLinksEnabled && searchParams.get("panel") === "scheduling";
  const agentThreadId = searchParams.get(CALENDAR_AGENT_THREAD_PARAM);
  const [groupSelection, setGroupSelectionState] = useState<string[] | null>(
    () => readCalendarGroupSelection(location.search),
  );
  const groupSelectionSearchParamsRef = useRef(searchParams);
  groupSelectionSearchParamsRef.current = searchParams;
  const setGroupSelection = useCallback(
    (ids: string[] | null) => {
      setGroupSelectionState(ids);
      const current = groupSelectionSearchParamsRef.current;
      const next = new URLSearchParams(
        withCalendarGroupSelection(current.toString(), ids),
      );
      if (next.toString() === current.toString()) return;
      groupSelectionSearchParamsRef.current = next;
      setSearchParams(next, { replace: true });
    },
    [setSearchParams],
  );
  const clearAgentThread = useCallback(
    () => updateUrlRef.current({ clearAgentThread: true }, { replace: true }),
    [],
  );
  const { activeTab, setActiveTab, settingsAgentOpen, setSettingsAgentOpen } =
    useCalendarAgentOpenState({
      enabled: agentCardEnabled,
      confirmedOff: modsConfirmedOff,
      agentThreadId,
      clearAgentThread,
    });
  const openAgentTab = useCallback(() => {
    // The event chip's navigation may still be pending when the user clicks
    // Ask AI, so the render's `pathEventId` can lag; the pending href is set
    // synchronously by `updateUrl` and names the target event.
    const pendingHref = pendingCalendarHrefRef.current;
    const targetPathname = pendingHref
      ? new URL(pendingHref, "http://calendar.local").pathname
      : pathEventIdRef.current;
    const boundary = targetPathname
      ? resolveCalendarRouteBoundary(targetPathname)
      : null;
    agentOpenEventIdRef.current =
      boundary?.kind === "event" ? boundary.eventId : null;
    setActiveTab("agent");
  }, [setActiveTab]);
  const { agentHost, setMainAgentSlot, setSettingsAgentSlot } =
    useCalendarAgentHost(
      activeTab === "agent" && !settingsRouteActive,
      settingsRouteActive,
      settingsAgentOpen,
      // The floating chat stays outside the calendar's docked panels.
      true,
    );
  const previousAgentThreadId = useRef(agentThreadId);
  const dismissedAgentThreadIdRef = useRef<string | null>(null);
  const dismissedAgentThreadOwnerRef = useRef(sessionEmail);
  if (dismissedAgentThreadOwnerRef.current !== sessionEmail) {
    dismissedAgentThreadOwnerRef.current = sessionEmail;
    dismissedAgentThreadIdRef.current = null;
  }
  const mobilePortrait = useSyncExternalStore(
    subscribeMobilePortrait,
    isMobilePortrait,
    () => true,
  );
  const narrowPhone = useSyncExternalStore(
    subscribeNarrowPhone,
    isNarrowPhone,
    () => false,
  );
  const portraitTabletEditor = useSyncExternalStore(
    subscribeCalendarViewport,
    isCalendarPortraitTabletEditorViewport,
    () => false,
  );
  const tabletShell = useSyncExternalStore(
    subscribeCalendarViewport,
    isCalendarTabletShellViewport,
    () => false,
  );
  const compactSearchEventIdRef = useRef<string | null>(null);
  const portraitPhone = useSyncExternalStore(
    subscribeCalendarViewport,
    isCalendarPortraitPhoneViewport,
    () => false,
  );
  const compactSearchDetails =
    (portraitTabletEditor || portraitPhone) && referenceTheme && !house;
  const [paneRef, paneWidth] = usePaneWidth();
  const isHouseSkin = useIsHouseSkin();
  const MobileCreate = isHouseSkin ? HouseCreateButton : "button";
  const ContextToggle = isHouseSkin ? HouseAction : ButtonBase;
  const paneHidesContextPanel =
    mobileSidebar ||
    (paneWidth !== null && paneWidth < PANE_HIDES_CONTEXT_PANEL_BELOW);
  const paneHidesSidebar =
    !mobileSidebar &&
    paneWidth !== null &&
    paneWidth < PANE_HIDES_SIDEBAR_BELOW;
  // In a narrow pane the panels are hidden without touching the saved preference; a reveal there is
  // transient and ends when the pane widens again.
  const [paneContextPanelReveal, setPaneContextPanelReveal] = useState(false);
  const [paneSidebarReveal, setPaneSidebarReveal] = useState(false);
  useEffect(() => {
    if (!paneHidesContextPanel) setPaneContextPanelReveal(false);
  }, [paneHidesContextPanel]);
  useEffect(() => {
    if (!paneHidesSidebar) setPaneSidebarReveal(false);
  }, [paneHidesSidebar]);
  const [detailsRailOverride, setDetailsRailOverride] = useState<
    boolean | null
  >(null);
  const savedContextPanelVisible =
    calendarViewSettings.contextPanelVisible ?? true;
  const [eventPopover, setEventPopover] = useState<EventPopoverState | null>(
    null,
  );
  // An event PAGE *is* its panel: the panel is the page's content, so a stored
  // "context panel hidden" preference must not blank the page. Ours could, and it
  // raced — the reveal set an override and persisted it, then a settings response
  // carrying the older value cleared the override and the rail went display:none,
  // measured on a served build (rail 0x0 while the shell was 1280x800 and
  // initialized). Forcing it here keeps the page whole without rewriting the user's
  // preference for the calendar view.
  const [editTarget, setEditTarget] = useState<EditTarget>(null);
  const editFailureToasts = useRef(
    new WeakMap<NonNullable<EditTarget>, string | number>(),
  );
  useEffect(
    () => () => {
      if (!editTarget) return;
      const id = editFailureToasts.current.get(editTarget);
      if (id !== undefined) sonnerToast.dismiss(id);
    },
    [editTarget],
  );
  const [pendingPhoneCreate, setPendingPhoneCreate] = useState<{
    target: EditTarget;
    owner: string;
    eventId: string;
    confirmed?: true;
  } | null>(null);
  const keepPhoneCreateOpenFor = useRef<EditTarget>(null);
  // The create draft whose write is in flight, so a second create press starts a fresh draft
  // instead of reusing the saving one and then being closed by that save's completion.
  const pendingCreateSubmitRef = useRef<EditTarget>(null);
  const autosavedCreateEventIdRef = useRef<string | null>(null);
  const [failedCreatePreviewTarget, setFailedCreatePreviewTarget] =
    useState<EditTarget>(null);
  const isMeetWithMode =
    editTarget?.mode === "create" &&
    !editTarget.agentDraft &&
    Boolean(editTarget.initialAttendees?.length);
  const selectedEventAnchorRef = useRef<EventPopoverState | null>(null);
  const eventPanelFloats =
    (inline || !savedContextPanelVisible || paneHidesContextPanel) &&
    !onEventPage;
  const floatingGridSelection =
    Boolean(selectedEventId) &&
    eventPanelFloats &&
    selectedEventAnchorRef.current?.eventId === selectedEventId;
  const detailsRailVisible =
    ((onEventPage || (!eventPopover && !floatingGridSelection)) &&
      selectedEventId) ||
    isMeetWithMode
      ? true
      : inline || (eventPopover && eventPanelFloats)
        ? false
        : paneHidesContextPanel
          ? paneContextPanelReveal
          : (detailsRailOverride ?? savedContextPanelVisible);
  // The preference is shared: when it changes under us (another tab, a settings write landing) the
  // override steps aside so the saved value wins — but NOT on the first observation, which is a value
  // we had not seen yet rather than a change from the saved side. Clearing on that used to wipe a
  // deliberate local reveal; on the event page it blanked the panel outright.
  const lastSavedContextPanelVisible = useRef<boolean | null>(null);
  useEffect(() => {
    const decision = decideOverrideAdoption(
      lastSavedContextPanelVisible.current,
      savedContextPanelVisible,
    );
    lastSavedContextPanelVisible.current = decision.previousSaved;
    if (decision.adoptSaved) setDetailsRailOverride(null);
  }, [savedContextPanelVisible]);
  // Programmatic shows (opening the agent, focusing an editor) are transient:
  // only the person's own panel toggle writes the saved preference.
  const setDetailsRailVisible: Dispatch<SetStateAction<boolean>> = (value) => {
    const next =
      typeof value === "function" ? value(detailsRailVisible) : value;
    if (paneHidesContextPanel) setPaneContextPanelReveal(next);
    else setDetailsRailOverride(next);
  };
  const writeContextPanelPreference = (visible: boolean) => {
    if (paneHidesContextPanel || visible === savedContextPanelVisible) return;
    updateCalendarViewSettingsRef.current({ contextPanelVisible: visible });
  };
  const detailsRailVisibleRef = useRef(detailsRailVisible);
  detailsRailVisibleRef.current = detailsRailVisible;
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [mobilePanelHasOpened, setMobilePanelHasOpened] = useState(false);
  if (mobileSidebar && mobilePanelOpen && !mobilePanelHasOpened) {
    setMobilePanelHasOpened(true);
  }
  const [mobileSidebarVisible, setMobileSidebarVisible] = useState(false);
  const [previousMobileSidebar, setPreviousMobileSidebar] =
    useState(mobileSidebar);
  if (previousMobileSidebar !== mobileSidebar) {
    const next = nextMobileSidebarVisibility({
      wasMobile: previousMobileSidebar,
      isMobile: mobileSidebar,
    });
    setPreviousMobileSidebar(mobileSidebar);
    if (next !== undefined) setMobileSidebarVisible(next);
  }
  const leftRailVisible =
    !inline &&
    (mobileSidebar
      ? mobileSidebarVisible
      : paneHidesSidebar
        ? paneSidebarReveal
        : calendarViewSettings.sidebarVisible);
  const mobileSidebarOverlayOpen = isMobileSidebarOverlayOpen({
    isMobile: mobileSidebar,
    sidebarVisible: leftRailVisible,
  });
  const [sidebarPeekRequested, setSidebarPeeking] = useState(false);
  useEffect(() => {
    if (!mobileSidebarOverlayOpen) return;
    const sidebar = document.querySelector("aside.calendar-left-rail");
    const active = document.activeElement;
    if (sidebar && active instanceof HTMLElement && !sidebar.contains(active)) {
      sidebar.querySelector<HTMLElement>("button:not(:disabled)")?.focus();
    }
    // A tap anywhere outside the phone sidebar (or its toggle, or a menu/dialog it opened, which are
    // portalled) dismisses it. The backdrop dismisses on click so the tap that closes the sidebar
    // never reaches the grid beneath it.
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (
        target.closest(
          ".calendar-left-rail, .calendar-left-rail-backdrop, .calendar-left-rail-toggle-control, [role='menu'], [role='listbox'], [role='dialog'], [data-radix-popper-content-wrapper]",
        )
      )
        return;
      setMobileSidebarVisible(false);
    };
    let start: { x: number; y: number } | null = null;
    const onTouchStart = (event: TouchEvent) => {
      const target = event.target;
      const touch = event.touches[0];
      start =
        target instanceof Element &&
        target.closest(".calendar-left-rail") &&
        touch
          ? { x: touch.clientX, y: touch.clientY }
          : null;
    };
    const onTouchEnd = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      if (
        start &&
        touch &&
        start.x - touch.clientX >= 80 &&
        Math.abs(start.y - touch.clientY) < 40
      )
        setMobileSidebarVisible(false);
      start = null;
    };
    const onTouchCancel = () => {
      start = null;
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchend", onTouchEnd);
    document.addEventListener("touchcancel", onTouchCancel);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchend", onTouchEnd);
      document.removeEventListener("touchcancel", onTouchCancel);
    };
  }, [mobileSidebarOverlayOpen]);
  const sidebarPeeking = !inline && !mobileSidebar && sidebarPeekRequested;
  const [meetWithFocusRequest, setMeetWithFocusRequest] = useState(0);
  const calendarShellRef = useRef<HTMLDivElement>(null);
  useInlineEmbedHeight(inline, calendarShellRef);
  const calendarShellCallbackRef = useCallback(
    (node: HTMLDivElement | null) => {
      calendarShellRef.current = node;
      paneRef(node);
    },
    [paneRef],
  );
  useEffect(() => {
    if (mobileSidebar || leftRailVisible || settingsRouteActive) {
      setSidebarPeeking(false);
      return;
    }
    let frame: number | null = null;
    let lastClientX = 0;
    let lastClientY = 0;
    const evaluatePeek = () => {
      frame = null;
      const shell = calendarShellRef.current;
      const grid = shell?.querySelector(
        ".calendar-grid-scroll, .calendar-month-scroll",
      );
      if (!shell || !grid) return;
      if (
        sidebarPeeking &&
        document.querySelector(
          '[role="menu"][data-state="open"], [role="dialog"][data-state="open"]',
        )
      )
        return;
      const shellBox = shell.getBoundingClientRect();
      const x = lastClientX - shellBox.left;
      setSidebarPeeking(
        sidebarPeeking
          ? x >= 0 && x <= 240
          : x >= 0 &&
              x <= 30 &&
              lastClientY >= grid.getBoundingClientRect().top,
      );
    };
    const onMouseMove = (event: MouseEvent) => {
      lastClientX = event.clientX;
      lastClientY = event.clientY;
      if (frame !== null) return;
      frame = requestAnimationFrame(evaluatePeek);
    };
    document.addEventListener("mousemove", onMouseMove, true);
    return () => {
      if (frame !== null) cancelAnimationFrame(frame);
      document.removeEventListener("mousemove", onMouseMove, true);
    };
  }, [leftRailVisible, mobileSidebar, settingsRouteActive, sidebarPeeking]);
  const [localCollapsedAccountIds, setLocalCollapsedAccountIds] = useState<
    Set<string>
  >(() => new Set());
  const [settingsLoadedForEmail, setSettingsLoadedForEmail] = useState<
    string | null
  >(null);
  const [pendingMonthDateSelection, setPendingMonthDateSelection] = useState<{
    date: Date;
    ownerEmail: string;
    originDateKey: string;
    originPathname: string;
  } | null>(null);
  const [temporaryTimeZoneId, setTemporaryTimeZoneId] = useState<string | null>(
    null,
  );
  useEffect(() => onAgentTravelTimeZone(setTemporaryTimeZoneId), []);
  const [localTimeZoneId, setLocalTimeZoneId] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  );
  const [accountTimeZoneId, setAccountTimeZoneId] = useState(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  );
  const [isAppActive, setIsAppActive] = useState(true);
  const [timeZoneChangePrompt, setTimeZoneChangePrompt] = useState<{
    previousTimeZoneId: string;
    currentTimeZoneId: string;
  } | null>(null);
  const promptedSystemTimeZoneRef = useRef<string | null>(null);
  const resolvedSystemTimeZoneRef = useRef<string | null>(null);
  const recordedSystemTimeZoneRef = useRef<string | null>(null);
  const systemZonePromptMutationRef = useRef(false);
  const [systemContextRevision, setSystemContextRevision] = useState(0);
  const gridTimeZones = getCalendarGridTimeZones(
    calendarViewSettings.displayTimeZones,
    accountTimeZoneId,
    temporaryTimeZoneId,
  );
  const timeFormatHourCycle = calendarTimeFormatHourCycle(
    calendarViewSettings.timeFormat,
  );
  const format24HourTime =
    timeFormatHourCycle === "h23" || timeFormatHourCycle === "h24";
  const primaryTimeZoneId =
    gridTimeZones.find((timeZone) => timeZone.role === "primary")?.id ??
    accountTimeZoneId;
  const selectedDate = resolveInitialCalendarDate(
    resolvedLocation.date,
    primaryTimeZoneId,
  );
  const selectedDateKey = dateKey(selectedDate);
  const overviewYear = calendarYearFromPath(location.pathname);
  const calendarNavigationRef = useRef({
    pathname: location.pathname,
    dateKey: selectedDateKey,
    mode,
  });
  calendarNavigationRef.current = {
    pathname: location.pathname,
    dateKey: selectedDateKey,
    mode,
  };
  const [miniMonthDate, setMiniMonthDate] = useState(selectedDate);
  const dateQueryLocale = calendarPreferredLocale();
  const [timeFormatExampleDate, setTimeFormatExampleDate] = useState(
    () => new Date(),
  );
  useEffect(() => {
    if (!settingsRouteActive) return;
    setTimeFormatExampleDate(new Date());
    const timer = setInterval(
      () => setTimeFormatExampleDate(new Date()),
      15_000,
    );
    return () => clearInterval(timer);
  }, [settingsRouteActive]);
  const formatTimeExample = (hourCycle?: CalendarHourCycle) =>
    cachedDateTimeFormat(calendarPreferredLocale(), {
      hour: "numeric",
      minute: "2-digit",
      ...(hourCycle ? { hourCycle } : {}),
      timeZone: primaryTimeZoneId,
    }).format(timeFormatExampleDate);
  const timeFormatExamples = {
    system: formatTimeExample(),
    "12-hour": formatTimeExample("h12"),
    "24-hour": formatTimeExample("h24"),
  };
  const initialLocation = useContext(InitialLocation);
  const [alignedDateKey, setAlignedDateKey] = useState<string | null>(() =>
    resolveInitialAlignedDate({
      initialLocation,
      fromPath: resolvedLocation.fromPath,
      date: resolvedLocation.date,
      alignWeekDate: location.state?.alignWeekDate ?? null,
      forcePeriodStartDate: location.state?.forcePeriodStartDate === true,
    }),
  );
  const pendingCalendarHrefRef = useRef<string | null>(null);
  const agentNavigationPublishRef = useRef<((href: string) => void) | null>(
    null,
  );
  const pendingEventId = pendingCalendarHrefRef.current
    ? (new URL(
        pendingCalendarHrefRef.current,
        "http://calendar.local",
      ).searchParams.get("eventId") ?? undefined)
    : undefined;
  const calendarLocationKeyRef = useRef(location.key);
  useLayoutEffect(() => {
    if (calendarLocationKeyRef.current === location.key) return;
    calendarLocationKeyRef.current = location.key;
    const internal =
      pendingCalendarHrefRef.current ===
      `${location.pathname}${location.search}`;
    pendingCalendarHrefRef.current = null;
    if (!internal) {
      setAlignedDateKey(
        location.state?.alignWeekDate ??
          (location.state?.forcePeriodStartDate === true
            ? selectedDateKey
            : null),
      );
    }
  }, [
    location.key,
    location.pathname,
    location.search,
    location.state,
    selectedDateKey,
  ]);
  const alignedDateKeyRef = useRef(alignedDateKey);
  alignedDateKeyRef.current = alignedDateKey;
  const alignDateToStart = alignedDateKey === selectedDateKey;
  const hiddenWeekdays: readonly number[] =
    calendarHiddenWeekdays(calendarViewSettings);
  const hiddenWeekdaysKey = hiddenWeekdays.join(",");
  const phoneWeekWindowRef = useRef<readonly Date[] | null>(null);
  const phoneWeekRestartKeyRef = useRef<string | null>(null);
  const openedPhoneWeekRef = useRef(true);
  if (mode !== "week" || phoneWeekRestartKeyRef.current === selectedDateKey)
    openedPhoneWeekRef.current = false;
  const tabletWeekStartVariant =
    openedPhoneWeekRef.current &&
    tabletShell &&
    referenceTheme &&
    !isHouseSkin &&
    !alignDateToStart
      ? "week"
      : "date";
  const openedWeekStart =
    tabletWeekStartVariant === "week"
      ? visibleDays("week", selectedDate, calendarViewSettings.weekStartsOn)[0]
      : undefined;
  const previousPhoneWeekStart =
    mobileSidebar &&
    mode === "week" &&
    phoneWeekRestartKeyRef.current !== selectedDateKey &&
    phoneWeekWindowRef.current?.some((day) => dateKey(day) === selectedDateKey)
      ? phoneWeekWindowRef.current[0]
      : undefined;
  const phonePages =
    mobileSidebar && mode !== "month"
      ? calendarPhonePages({
          mode,
          date: selectedDate,
          windowStart: openedWeekStart ?? previousPhoneWeekStart,
          weekStartsOn: calendarViewSettings.weekStartsOn,
          alignDateToStart,
          showWeekends: calendarViewSettings.showWeekends,
          hiddenWeekdays,
          singleDayStep: tabletTimeGrid,
          pageSize: mode === "week" ? 7 : narrowPhone ? 1 : tabletShell ? 7 : 3,
        })
      : undefined;
  phoneWeekWindowRef.current =
    mode === "week" && phonePages ? phonePages[1].days : null;
  if (phoneWeekRestartKeyRef.current === selectedDateKey)
    phoneWeekRestartKeyRef.current = null;
  const visibleDateRange =
    phonePages?.[1].days ??
    displayedDays(
      mode,
      selectedDate,
      calendarViewSettings.weekStartsOn,
      alignDateToStart,
      calendarViewSettings.showWeekends,
      hiddenWeekdays,
    );
  const firstVisibleDate = visibleDateRange[0]!;
  const lastVisibleDate = visibleDateRange[visibleDateRange.length - 1]!;
  const visibleDateRangeKey = visibleDateRange.map(dateKey).join("|");
  const stableVisibleDateRangeRef = useRef(visibleDateRange);
  const stableVisibleDateRangeKeyRef = useRef(visibleDateRangeKey);
  if (stableVisibleDateRangeKeyRef.current !== visibleDateRangeKey) {
    stableVisibleDateRangeRef.current = visibleDateRange;
    stableVisibleDateRangeKeyRef.current = visibleDateRangeKey;
  }
  const stableVisibleDateRange = stableVisibleDateRangeRef.current;
  const firstVisibleDateKey = dateKey(firstVisibleDate);
  const lastVisibleDateKey = dateKey(lastVisibleDate);
  const range = useMemo(
    () => ({
      from: new Date(
        zonedDayStart(firstVisibleDateKey, primaryTimeZoneId),
      ).toISOString(),
      to: new Date(
        zonedDayEnd(lastVisibleDateKey, primaryTimeZoneId),
      ).toISOString(),
    }),
    [firstVisibleDateKey, lastVisibleDateKey, primaryTimeZoneId],
  );
  const { range: upcomingRange, now: upcomingNow } = useUpcomingMeetingClock();
  const mobileRightRailRef = useRef<HTMLElement>(null);
  const mobileRightBackdropRef = useRef<HTMLDivElement>(null);
  const mobileCreateSheetOpen =
    mobilePortrait && editTarget?.mode === "create" && !eventPopover;
  useLayoutEffect(() => {
    const sheet = mobileRightRailRef.current;
    const viewport = window.visualViewport;
    if (!mobileCreateSheetOpen || !sheet || !viewport) return;

    const updateSheetBottom = () => {
      const inset =
        viewport.scale === 1
          ? Math.max(
              0,
              window.innerHeight - viewport.height - viewport.offsetTop,
            )
          : 0;
      sheet.style.setProperty("--calendar-create-sheet-bottom", `${inset}px`);
    };
    updateSheetBottom();
    viewport.addEventListener("resize", updateSheetBottom);
    viewport.addEventListener("scroll", updateSheetBottom);
    window.addEventListener("resize", updateSheetBottom);
    return () => {
      viewport.removeEventListener("resize", updateSheetBottom);
      viewport.removeEventListener("scroll", updateSheetBottom);
      window.removeEventListener("resize", updateSheetBottom);
      sheet.style.removeProperty("--calendar-create-sheet-bottom");
    };
  }, [mobileCreateSheetOpen]);
  const [expandedAgendaCalendarId, setExpandedAgendaCalendarId] = useState<
    string | null
  >(null);
  const [compactScheduleOpen, setCompactScheduleOpen] = useState(false);
  const showCompactSchedule =
    !inline && mobileSidebar && compactScheduleOpen && overviewYear === null;
  useEffect(() => {
    if (!mobileSidebar) setCompactScheduleOpen(false);
  }, [mobileSidebar]);
  const [draftGesture, setDraftGesture] = useState<
    | ({
        target: EditTarget;
      } & CalendarDraftTimeRange)
    | null
  >(null);
  const draftTimeRange =
    editTarget?.mode === "create" && draftGesture?.target === editTarget
      ? draftGesture
      : undefined;
  const [draftPanelRange, setDraftPanelRange] = useState<
    | ({
        target: EditTarget;
      } & CalendarDraftTimeRange)
    | null
  >(null);
  const [editorSnapshot] = useState(createCalendarEditorSnapshot);
  const draftTitleSource = useMemo(
    () => ({ snapshot: editorSnapshot, target: editTarget }),
    [editorSnapshot, editTarget],
  );
  const [draftCalendar, setDraftCalendar] = useState<{
    target: EditTarget;
    calendarId: string;
  } | null>(null);
  const [draftCalendarRequest, setDraftCalendarRequest] = useState<{
    target: EditTarget;
    calendarId: string;
  } | null>(null);
  const [hoveredSuggestion, setHoveredSuggestion] = useState<{
    target: EditTarget;
    startAt: string;
    endAt: string;
  } | null>(null);
  const conflictPreviewFlag = useConflictPreviewFlag();
  const [activeConflictPreviewOptionId, setActiveConflictPreviewOptionId] =
    useState<string | null>(null);
  const [requestedConflictPreview, setRequestedConflictPreview] = useState<{
    eventId: string;
    option: ConflictPreviewAlternative;
    seq: number;
  } | null>(null);
  const conflictPreviewSeqRef = useRef(0);
  const previewDraftTime = (
    event: CalendarEvent,
    startAt: string,
    endAt: string,
    allDay = event.allDay,
  ) => {
    if (
      event.id !== CREATE_PLACEHOLDER_EVENT_ID ||
      editTarget?.mode !== "create"
    )
      return;
    setDraftPanelRange(null);
    setDraftGesture((previous) =>
      previous?.target === editTarget &&
      previous.startAt === startAt &&
      previous.endAt === endAt &&
      previous.allDay === allDay
        ? previous
        : {
            target: editTarget,
            ...calendarDraftTimeRange(
              event,
              startAt,
              endAt,
              allDay,
              primaryTimeZoneId,
            ),
          },
    );
  };
  const eventSelectionContextRef = useRef({
    editTarget,
    locationKey: location.key,
    owner: sessionEmail,
    activeTab,
    groupSelection,
  });
  eventSelectionContextRef.current = {
    editTarget,
    locationKey: location.key,
    owner: sessionEmail,
    activeTab,
    groupSelection,
  };
  useEffect(() => {
    if (eventPopover && eventPanelFloats) {
      setDetailsRailOverride(null);
      setPaneContextPanelReveal(false);
    }
  }, [eventPopover, eventPanelFloats]);
  useEffect(() => {
    if (
      mobileSidebar ||
      !paneHidesContextPanel ||
      !paneContextPanelReveal ||
      onEventPage ||
      isMeetWithMode
    )
      return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (
        mobileRightRailRef.current?.contains(target) ||
        target.closest(
          '.calendar-details-rail-control, [data-radix-popper-content-wrapper], [role="dialog"], [role="menu"], [role="listbox"]',
        )
      )
        return;
      setPaneContextPanelReveal(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setPaneContextPanelReveal(false);
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    mobileSidebar,
    paneHidesContextPanel,
    paneContextPanelReveal,
    onEventPage,
    isMeetWithMode,
  ]);
  const [schedulingCreateRequest, setSchedulingCreateRequest] = useState(0);
  // A row's Edit/Delete in the links pane opens that link's panel and then runs the action once.
  const [schedulingLinkIntent, setSchedulingLinkIntent] = useState<{
    id: string;
    action: "edit" | "delete";
    nonce: number;
  } | null>(null);
  const [schedulingManagerPinned, setSchedulingManagerPinned] = useState(false);
  const showSchedulingManager = schedulingManagerVisible({
    panelOpen: isSchedulingPanelOpen,
    pinned: schedulingManagerPinned,
    linkId: schedulingLinkId,
    createRequest: schedulingCreateRequest,
  });
  // The create type of a scheduling create that the month-view roadblock
  // deferred, so the retry after "Show week view" resumes the same flow
  // (source `enterShareAvailabilityMode` retries with the saved configType).
  const [
    pendingMonthViewSchedulingCreate,
    setPendingMonthViewSchedulingCreate,
  ] = useState<"one_off" | "recurring" | null>(null);
  const eventPopoverRef = useRef<EventPopoverState | null>(null);
  const eventSelectionIntentRef = useRef(0);
  const popoverTitleFieldRef = useRef<CalendarEventTitleFieldHandle | null>(
    null,
  );
  const eventPopoverEditableRef = useRef(false);
  const closeEventPopoverRef = useRef<
    (preserveSelection?: boolean | "replace") => Promise<boolean>
  >(async () => true);
  const openSchedulingPanelRef = useRef<
    (createLink?: boolean | "one_off" | "recurring") => Promise<void>
  >(async () => {});

  const openAgentPanel = useCallback(async () => {
    if (!agentCardEnabled) return;
    const intent = eventSelectionIntentRef.current;
    const eventPopoverOpen = eventPopoverRef.current !== null;
    if (
      !(await closeEventPopoverRef.current(true)) ||
      eventSelectionIntentRef.current !== intent
    )
      return;
    if (!eventPopoverOpen && eventSelectionContextRef.current.editTarget) {
      if (
        !(await editorBeforeCloseRef.current()) ||
        eventSelectionIntentRef.current !== intent
      )
        return;
    }
    const restoredThreadId = !agentThreadId
      ? dismissedAgentThreadIdRef.current
      : null;
    dismissedAgentThreadIdRef.current = null;
    if (restoredThreadId) {
      updateUrlRef.current({ agentThreadId: restoredThreadId });
    }
    openAgentTab();
  }, [agentCardEnabled, agentThreadId, openAgentTab]);

  useEffect(() => {
    const refreshSystemContext = () => {
      setLocalTimeZoneId(
        Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      );
      const isActive =
        document.visibilityState === "visible" && document.hasFocus();
      setIsAppActive(isActive);
      if (isActive) {
        recordedSystemTimeZoneRef.current = null;
        setSystemContextRevision((revision) => revision + 1);
      }
    };
    window.addEventListener("focus", refreshSystemContext);
    window.addEventListener("blur", refreshSystemContext);
    document.addEventListener("visibilitychange", refreshSystemContext);
    refreshSystemContext();
    return () => {
      window.removeEventListener("focus", refreshSystemContext);
      window.removeEventListener("blur", refreshSystemContext);
      document.removeEventListener("visibilitychange", refreshSystemContext);
    };
  }, []);

  useEffect(() => {
    // The mini month renders by month and paints the day from selectedDate, so
    // a fresh Date in the month already on screen must keep the same reference.
    const next = parseDateKey(selectedDateKey) ?? new Date();
    setMiniMonthDate((current) =>
      sameCalendarMonth(current, next) ? current : next,
    );
  }, [selectedDateKey]);
  useEffect(() => {
    if (agentThreadId && agentThreadId !== previousAgentThreadId.current) {
      dismissedAgentThreadIdRef.current = null;
      openAgentTab();
    }
    previousAgentThreadId.current = agentThreadId;
  }, [agentThreadId, openAgentTab]);
  useEffect(() => {
    if (!isSchedulingPanelOpen || showSchedulingManager) return;
    // Route boundaries and the ordinary panel handler must reveal the same
    // surface: on mobile the right rail is display:none until this flag is set,
    // so a manage/selection deep link otherwise opens an invisible panel.
    setActiveTab("current");
    setDetailsRailVisible(true);
    setMobilePanelOpen(true);
  }, [isSchedulingPanelOpen, showSchedulingManager]);
  useEffect(() => {
    // A monotonic create request must not survive the panel it belonged to: on
    // remount the panel's handled-request ref resets, so a stale positive
    // request would replay a create in whatever view is showing.
    if (!isSchedulingPanelOpen) setSchedulingCreateRequest(0);
  }, [isSchedulingPanelOpen]);
  const appliedBoundaryStateRef = useRef<unknown>(null);
  useEffect(() => {
    const state = location.state as {
      calendarBoundary?: CalendarRouteBoundary;
      calendarBoundarySearch?: string;
    } | null;
    const boundary = state?.calendarBoundary;
    if (!boundary || appliedBoundaryStateRef.current === location.state) return;
    appliedBoundaryStateRef.current = location.state;
    if (boundary.kind === "event") {
      // On mobile the right rail is display:none until this flag is set, so an
      // event deep link must reveal the Current panel the same way the
      // scheduling-boundary reaction does; otherwise the selected event (and
      // any read error) stays hidden behind the side-panel toggle.
      setDetailsRailVisible(true);
      setActiveTab("current");
      setMobilePanelOpen(true);
    }
    navigate(
      calendarBoundaryHomeUrl(boundary, state?.calendarBoundarySearch ?? ""),
      { replace: true, state: null },
    );
  }, [location.state, navigate]);
  const appliedPathEventIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    // The event page is a route of its own (`/event/:id`), so opening it has to
    // reveal the Current panel exactly as the event-boundary reaction above does:
    // on mobile the right rail is display:none until this flag is set, and the
    // selected event would otherwise open behind the side-panel toggle.
    if (!pathEventId || pathEventId === "create") return;
    if (appliedPathEventIdRef.current === pathEventId) return;
    appliedPathEventIdRef.current = pathEventId;
    setDetailsRailVisible(true);
    // A user who opened the agent in the same navigation commit keeps it open:
    // the reveal must not stomp an explicit Ask AI request.
    const openedAgentForPath = agentOpenEventIdRef.current === pathEventId;
    agentOpenEventIdRef.current = null;
    if (!agentThreadId && !openedAgentForPath) setActiveTab("current");
    setMobilePanelOpen(true);
  }, [pathEventId, agentThreadId]);
  const schedulingCreateParam = isSchedulingPanelOpen
    ? searchParams.get("schedulingCreate")
    : null;
  const pendingSchedulingCreate =
    schedulingCreateParam === "one_off" || schedulingCreateParam === "recurring"
      ? schedulingCreateParam
      : null;
  useEffect(() => {
    if (!pendingSchedulingCreate) return;
    setDetailsRailVisible(true);
    setActiveTab("current");
    setMobilePanelOpen(true);
    setSchedulingCreateRequest((request) => request + 1);
  }, [pendingSchedulingCreate]);
  useEffect(() => {
    const returned = readConnectionOAuthCallbackError(searchParams);
    if (!returned) return;
    sonnerToast.error(t("calendarStudio.addingCalendarAccountFailed"), {
      id: "calendar-account-link-error",
      description: returned.account
        ? t("calendarStudio.accountAlreadyLinked", {
            account: returned.account,
          })
        : t("calendarStudio.signedInAccountAlreadyLinked"),
    });
    const next = new URLSearchParams(searchParams);
    next.delete("oauth_error");
    next.delete("oauth_account");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, t]);
  useEffect(() => {
    const current = searchParams.toString();
    const normalized = withoutEmptyEventId(current);
    if (normalized === current) return;
    setSearchParams(new URLSearchParams(normalized), { replace: true });
  }, [searchParams, setSearchParams]);
  const editorBeforeCloseRef = useRef<EventEditorBeforeClose>(async () => true);
  const restoreDeletedEditsRef = useRef(new Map<string, () => Promise<void>>());
  const settleGuestSaveRef = useRef<(revision: number) => void>(() => {});
  const [titleFocusRequest, setTitleFocusRequest] = useState(0);
  const [eventPopoverDetailsFocusRequest, setEventPopoverDetailsFocusRequest] =
    useState(0);
  const [calendarFocusRequest, setCalendarFocusRequest] = useState(0);
  const [attendeeFocusRequest, setAttendeeFocusRequest] = useState(0);
  const [descriptionFocusRequest, setDescriptionFocusRequest] = useState(0);
  const onDescriptionFocusHandled = useCallback((request: number) => {
    setDescriptionFocusRequest((current) =>
      current === request ? 0 : current,
    );
  }, []);
  const [locationFocusRequest, setLocationFocusRequest] = useState(0);
  const [dateFocusRequest, setDateFocusRequest] = useState(0);
  const [endFocusRequest, setEndFocusRequest] = useState(0);
  const [allDayFocusRequest, setAllDayFocusRequest] = useState(0);
  const [timeZoneFocusRequest, setTimeZoneFocusRequest] = useState(0);
  const [timeFocusRequest, setTimeFocusRequest] = useState(0);
  const [recurrenceFocusRequest, setRecurrenceFocusRequest] = useState(0);
  const [reminderFocusRequest, setReminderFocusRequest] = useState(0);
  const [conferencingFocusRequest, setConferencingFocusRequest] = useState(0);
  const [linksFocusRequest, setLinksFocusRequest] = useState(0);
  const [pendingDeleteEventIds, setPendingDeleteEventIds] = useState<
    Set<string>
  >(() => new Set());
  const pendingDeleteRef = useRef<PendingEventDeletions>({
    operations: new Map(),
    markers: new Map(),
    detachEscape: null,
  });
  const pendingDeleteSequence = useRef(0);
  const deleteClickThroughPending = useRef(false);
  useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      if (event.detail === 1) deleteClickThroughPending.current = false;
    };
    const onClick = (event: MouseEvent) => {
      if (!deleteClickThroughPending.current || event.detail !== 2) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const onDoubleClick = (event: MouseEvent) => {
      if (!deleteClickThroughPending.current || event.detail !== 2) return;
      deleteClickThroughPending.current = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    document.addEventListener("mousedown", onMouseDown, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("dblclick", onDoubleClick, true);
    return () => {
      document.removeEventListener("mousedown", onMouseDown, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("dblclick", onDoubleClick, true);
    };
  }, []);
  const [addCalendarAccountOpen, setAddCalendarAccountOpen] = useState(false);
  const [addCalendarAccountInPlace, setAddCalendarAccountInPlace] =
    useState(false);
  const openCalendarAccountDialog = (inPlace = false) => {
    setAddCalendarAccountInPlace(inPlace);
    setAddCalendarAccountOpen(true);
  };
  const closeCalendarAccountDialog = () => {
    setAddCalendarAccountOpen(false);
    setAddCalendarAccountInPlace(false);
  };
  const [addWorkspaceOpen, setAddWorkspaceOpen] = useState(false);
  const workspaceTriggerRef = useRef<HTMLElement | null>(null);
  const openWorkspaceDialog = useCallback(() => {
    workspaceTriggerRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setAddWorkspaceOpen(true);
  }, []);
  const [removeFromListTarget, setRemoveFromListTarget] =
    useState<CalendarSource | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [calendarGridFocusRequest, setCalendarGridFocusRequest] = useState(0);
  const [nowRevealRequest, setNowRevealRequest] = useState(0);
  const [calendarFlashDateKey, setCalendarFlashDateKey] = useState<
    string | null
  >(null);
  useEffect(() => {
    if (!calendarFlashDateKey) return;
    const timeout = window.setTimeout(
      () => setCalendarFlashDateKey(null),
      3000,
    );
    return () => window.clearTimeout(timeout);
  }, [calendarFlashDateKey, mode]);
  const [dayCountPickerOpen, setDayCountPickerOpen] = useState(false);
  const [timeInsightsTrigger, setTimeInsightsTrigger] = useState<
    "account" | "sidebar"
  >();
  const [printPreviewTrigger, setPrintPreviewTrigger] = useState<
    "account" | "view"
  >();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [commandReturnToSettings, setCommandReturnToSettings] = useState<
    string | null
  >(null);
  useEffect(() => {
    const closeCommandMenuOnPopState = () => {
      dismissCommandMenu();
      setCommandReturnToSettings(null);
    };
    window.addEventListener("popstate", closeCommandMenuOnPopState);
    return () =>
      window.removeEventListener("popstate", closeCommandMenuOnPopState);
  }, [dismissCommandMenu]);
  const {
    routeOpen: shortcutsOpen,
    closeRoute,
    initialSection: shortcutsInitialSection,
  } = useShortcutHelpRoute();
  const shortcutsSearchRef = useRef<HTMLInputElement>(null);
  const shortcutHelpOpenerRef = useRef<HTMLElement | null>(null);
  const openShortcutHelp = useCallback(
    (topic?: CalendarSettingsShortcutTopic, opener?: HTMLElement | null) => {
      if (shortcutsOpen) return;
      shortcutHelpOpenerRef.current =
        opener ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);
      const initialSection: CalendarShortcutSectionId | undefined =
        topic === "calendar-view"
          ? "calendarView"
          : topic === "calendar-navigation"
            ? "calendarNavigation"
            : undefined;
      void navigateToDialogRoute(`/shortcuts${location.search}`, {
        replace: true,
        state: {
          initialSection,
          alignWeekDate: alignedDateKey,
          settingsReturnPath: settingsRouteActive
            ? `${location.pathname}${location.search}${location.hash}`
            : undefined,
        },
      });
    },
    [
      location.hash,
      location.pathname,
      location.search,
      navigateToDialogRoute,
      settingsRouteActive,
      alignedDateKey,
      shortcutsOpen,
    ],
  );
  const handleShortcutHelpOpenChange = useCallback(
    (open: boolean) => {
      if (!open) closeRoute();
    },
    [closeRoute],
  );
  useEffect(() => {
    if (shortcutsOpen) return;
    const opener = shortcutHelpOpenerRef.current;
    shortcutHelpOpenerRef.current = null;
    if (opener?.isConnected) opener.focus();
  }, [shortcutsOpen]);
  const openFeedback = useCallback(() => setFeedbackOpen(true), []);
  const feedbackEntry = openFeedback;
  const handleCommandMenuOpenChange = useCallback(
    (open: boolean) => {
      const shell = document.querySelector<HTMLElement>(".calendar-shell");
      if (shell) shell.inert = settingsRouteActive || open;
      if (open && settingsRouteActive) {
        setCommandReturnToSettings(`${location.pathname}${location.search}`);
        navigate(readSettingsReturnPath() ?? "/home", {
          replace: true,
        });
      } else if (!open && commandReturnToSettings) {
        navigate(commandReturnToSettings, { replace: true });
        setCommandReturnToSettings(null);
      }
    },
    [
      commandReturnToSettings,
      location.pathname,
      location.search,
      navigate,
      settingsRouteActive,
    ],
  );
  const [gridTimeZonePickerOpen, setGridTimeZonePickerOpen] = useState(false);
  const [gridTimeZonePickerIntent, setGridTimeZonePickerIntent] =
    useState<GridTimeZonePickerIntent>("replace");
  const gridTimeZoneLabelRef = useRef<HTMLDivElement>(null);
  const travelTimeZoneSubmenu = useMemo(
    () =>
      createDayTravelTimeZoneSubmenu(
        calendarViewSettings.displayTimeZones.length
          ? calendarViewSettings.displayTimeZones.map((zone) => zone.id)
          : [accountTimeZoneId],
        setTemporaryTimeZoneId,
        undefined,
        temporaryTimeZoneId,
      ),
    [
      calendarViewSettings.displayTimeZones,
      accountTimeZoneId,
      temporaryTimeZoneId,
    ],
  );
  const openGridTimeZonePicker = (intent: GridTimeZonePickerIntent) => {
    if (intent === "travel") {
      window.dispatchEvent(new Event(CALENDAR_TRAVEL_TIME_ZONE_EVENT));
      return;
    }
    setGridTimeZonePickerIntent(intent);
    setGridTimeZonePickerOpen(true);
  };
  const handleGridTimeZonePickerOpenChange = (open: boolean) => {
    setGridTimeZonePickerOpen(open);
    if (!open) setGridTimeZonePickerIntent("replace");
  };
  const [saveGuestsOpen, setSaveGuestsOpen] = useState(false);
  const [pendingEventSave, setPendingEventSave] =
    useState<PendingEventSave | null>(null);
  const [pendingEventWriteCounts, setPendingEventWriteCounts] =
    useState<PendingEventWriteCounts>(() => ({
      events: new Map(),
      creates: 0,
    }));
  const trackEventWritePending = (input: ManageEventInput, delta: 1 | -1) => {
    setPendingEventWriteCounts((previous) =>
      trackPendingEventWrite(previous, input, delta),
    );
  };
  const {
    pending: pendingTitleSave,
    open: titleGuestsOpen,
    revision: titleEditRevision,
    commit: commitInlineFields,
    setOpen: setTitleGuestsOpen,
    discard: discardPendingTitleSave,
    save: saveTitleAndSendGuestUpdates,
  } = useCalendarInlineSave((event, fields, decision) =>
    writeInlineEventUpdate(event, fields, decision),
  );
  // A repeat-event invite answer waits here for its scope choice and note.
  const [rsvpResponseOpen, setRsvpResponseOpen] = useState(false);
  const [pendingRsvpResponseSave, setPendingRsvpResponseSave] =
    useState<PendingRsvpResponseSave | null>(null);
  const currentRsvpResponseSave = useRef(pendingRsvpResponseSave);
  currentRsvpResponseSave.current = pendingRsvpResponseSave;
  // Each answer the dialog waits on gets its own revision, so a dialog left over
  // from a previous event cannot carry its note or scope into the next answer.
  const rsvpResponseRevisionRef = useRef(0);
  const nextRsvpResponseRevision = () => {
    rsvpResponseRevisionRef.current += 1;
    return rsvpResponseRevisionRef.current;
  };
  const moveWriteTurnRef = useRef<Promise<void>>(Promise.resolve());
  const [pendingGuestMoves, setPendingGuestMoves] = useState<
    {
      event: CalendarEvent;
      startAt: string;
      endAt: string;
      allDay?: boolean;
      recurrenceScope?: "all" | "following";
      recurring?: boolean;
      dayChange?: boolean;
      saveError?: string;
      resizeAnchor?: HTMLElement;
    }[]
  >([]);
  const [pendingRecurringMoves, setPendingRecurringMoves] = useState<
    {
      event: CalendarEvent;
      startAt: string;
      endAt: string;
      allDay?: boolean;
      dayChange: boolean;
      resizeAnchor?: HTMLElement;
    }[]
  >([]);
  const savingGuestMoveRef = useRef(false);
  const searchText = searchParams.get("q") ?? "";
  const calendarViewSearch = withCalendarViewParams(
    location.search,
    resolvedLocation,
  );
  const [browserTabId, setBrowserTabId] = useState<string | null>(null);
  const agentDraftOwnerRef = useRef(sessionEmail);
  useEffect(() => {
    if (agentDraftOwnerRef.current !== sessionEmail) {
      agentDraftOwnerRef.current = sessionEmail;
      if (browserTabId) clearCalendarAgentOpenTabs(browserTabId);
    }
  }, [browserTabId, sessionEmail]);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [guestEditFailedEvent, setGuestEditFailedEvent] =
    useState<CalendarEvent | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const searchNavigationPendingRef = useRef(false);
  const searchAlignedDate = alignDateToStart ? selectedDateKey : null;
  const updateSearchText = useCallback(
    (query: string, replace = location.pathname === "/search") => {
      const currentQuery = new URLSearchParams(location.search).get("q") ?? "";
      navigate(calendarSearchHref(calendarViewSearch, query), {
        replace,
        state:
          query === currentQuery
            ? location.state
            : searchAlignedDate
              ? { alignWeekDate: searchAlignedDate }
              : null,
      });
    },
    [
      calendarViewSearch,
      location.pathname,
      location.search,
      location.state,
      navigate,
      searchAlignedDate,
    ],
  );
  const {
    inputText,
    queryForResults,
    changeInput,
    clearInput,
    resetInput,
    enterSearch,
  } = useCalendarSearchInput(searchText, updateSearchText, location.pathname);
  const navigateFromSearch = useCallback(
    (href: string) => {
      void navigate(href, {
        replace: true,
        state: searchAlignedDate ? { alignWeekDate: searchAlignedDate } : null,
      });
    },
    [navigate, searchAlignedDate],
  );
  const exitSearch = useCallback(() => {
    const href = calendarSearchEscapeHref(location.search);
    if (href) {
      resetInput();
      navigateFromSearch(href);
      return;
    }
    clearInput();
  }, [clearInput, navigateFromSearch, resetInput, location.search]);
  const searchFocusHandlers = useCalendarSearchFocus({
    pathname: location.pathname,
    search: location.search,
    inputText,
    navigate: navigateFromSearch,
    enterSearch,
  });
  const openSearch = useCallback(
    (query = "") => {
      searchNavigationPendingRef.current = true;
      enterSearch(query);
      setDetailsRailVisible(true);
      setActiveTab("current");
      setMobilePanelOpen(true);
      searchRef.current?.focus();
      window.setTimeout(() => searchRef.current?.focus(), 0);
    },
    [enterSearch],
  );
  useEffect(() => {
    if (location.pathname !== "/search") return;
    setDetailsRailVisible(true);
    if (!agentThreadId) setActiveTab("current");
    setMobilePanelOpen(true);
    const frame = window.requestAnimationFrame(() =>
      searchRef.current?.focus(),
    );
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, agentThreadId]);
  const openEventEditorRef = useRef<
    (event: CalendarEvent, focus?: FocusEditorTarget) => Promise<void>
  >(async () => {});

  const calendarSettingsOwnerRef = useRef({ email: sessionEmail });
  if (calendarSettingsOwnerRef.current.email !== sessionEmail) {
    calendarSettingsOwnerRef.current = { email: sessionEmail };
  }
  const calendarDaysPerPeriodSyncRef = useRef(
    createCalendarDaysPerPeriodSync(),
  );
  const isAuthenticated =
    session.status === "authenticated" && sessionEmail !== null;
  useEffect(() => {
    if (isAuthenticated) return warmCalendarTimeZoneCatalog(dateQueryLocale);
  }, [dateQueryLocale, isAuthenticated]);
  const { triggerPrefetch: prefetchEventDetail } =
    usePointerDownPrefetch<string>((eventId) => {
      if (!isAuthenticated || !eventId) return;
      return queryClient.prefetchQuery({
        queryKey: ["action", "get-calendar-event", { eventId }, sessionEmail],
        queryFn: ({ signal }) =>
          callInteractiveAction(
            "get-calendar-event",
            { eventId },
            { method: "GET", signal },
          ),
        staleTime: 15_000,
      });
    });
  useEffect(() => {
    if (isAuthenticated) prepareUiActionCapability();
  }, [isAuthenticated]);
  const profilePhotoQuery = useActionQuery(
    "get-profile-photo",
    {},
    calendarProfilePhotoQueryOptions(isAuthenticated, sessionEmail),
  );
  const profilePhotoMutation = useCalendarActionMutation<
    unknown,
    { url: string | null }
  >("update-profile-photo");
  const usernameQuery = useActionQuery(
    "get-calendar-username",
    {},
    {
      enabled: isAuthenticated,
      queryKeyScope: [sessionEmail],
      staleTime: 60_000,
    },
  );
  const usernameMutation = useCalendarActionMutation<
    unknown,
    { username: string }
  >("update-calendar-username");
  const deleteAccountMutation = useCalendarActionMutation<
    unknown,
    Record<string, never>
  >("delete-calendar-account");
  const savedUsername =
    (usernameQuery.data as { username?: string } | undefined)?.username ??
    undefined;
  const customProfilePhotoUrl =
    (profilePhotoQuery.data as { url?: string | null } | undefined)?.url ??
    null;
  const profileImageUrl =
    customProfilePhotoUrl ?? session.session?.image ?? null;
  const profileSettingsName = useCalendarProfileName(
    isAuthenticated && settingsRouteActive && !suppressSettingsSurface,
    sessionEmail,
    session.session?.name,
  );
  const calendarViewSettingsQuery = useActionQuery(
    "get-calendar-view-settings",
    {},
    {
      enabled: isAuthenticated,
      queryKeyScope: [sessionEmail],
      // The persisted cache saves on a delay, so a reload right after a change
      // restores the previous value. This query mounts disabled until the
      // session resolves, and enabling it only fetches stale data, so
      // refetchOnMount cannot catch that.
      staleTime: 0,
      // This read gates the grid; unrelated provider reads must not hold it.
      batchRefetches: false,
    },
  );
  // The grid reads weekends, week start and the all-day collapse from these
  // settings; painting events before they arrive draws the default layout and
  // then reflows it.
  const viewSettingsPending = isCalendarViewSettingsPending({
    isAuthenticated,
    settingsLoadedForEmail,
    sessionEmail,
    hasCachedSettings: calendarViewSettingsQuery.data !== undefined,
    settingsError: calendarViewSettingsQuery.isError,
  });
  const pageReadRange = (days: Date[]) =>
    calendarPhonePageReadRange(
      days,
      mode,
      primaryTimeZoneId,
      calendarViewSettings.showWeekends,
      hiddenWeekdays,
    );
  const readRange = useMemo(
    () =>
      mode === "week" || mode === "day"
        ? pageReadRange(stableVisibleDateRange)
        : range,
    [mode, stableVisibleDateRange, range],
  );
  const previousPhoneRange = phonePages && pageReadRange(phonePages[0].days);
  const nextPhoneRange = phonePages && pageReadRange(phonePages[2].days);
  const paddedReadRange = padInitialReadRangeForUnsettledZone(readRange, {
    visibleDateRange,
    hasExplicitDate: parseDateKey(resolvedLocation.date) !== null,
    hasCalendarData: false,
    hasDisplayTimeZones: calendarViewSettings.displayTimeZones.length > 0,
  });
  const adjacentPhoneRange =
    previousPhoneRange && nextPhoneRange
      ? { from: previousPhoneRange.from, to: nextPhoneRange.to }
      : undefined;
  // Phones and tablets both use swipe panes. Read the Week and its neighbors
  // together so prefetch doesn't immediately list every calendar again.
  // A truncated response still falls back to the grid's own readRange.
  const phoneWeek = mobileSidebar && mode === "week";
  const initialReadRange = phoneWeek
    ? calendarWeekPrefetchWindow(paddedReadRange, {
        mobile: true,
        requiredRange: adjacentPhoneRange,
      })
    : paddedReadRange;
  // Revalidate the paused key first. Once the server allows provider reads,
  // retry just the grid. An incomplete wide retry would immediately fetch
  // the same calendars a second time for the grid.
  const { from: wideFrom, to: wideTo } = initialReadRange;
  const { from: gridFrom, to: gridTo } = readRange;
  const phoneWindow =
    phoneWeek &&
    !("connectionId" in initialReadRange) &&
    !("connectionId" in readRange);
  const weekScope = useMemo(
    () =>
      phoneWindow && sessionEmail
        ? {
            zone: primaryTimeZoneId,
            wide: [
              "action",
              "list-events",
              { from: wideFrom, to: wideTo },
              sessionEmail,
            ],
            grid: [
              "action",
              "list-events",
              { from: gridFrom, to: gridTo },
              sessionEmail,
            ],
          }
        : undefined,
    [
      phoneWindow,
      sessionEmail,
      primaryTimeZoneId,
      wideFrom,
      wideTo,
      gridFrom,
      gridTo,
    ],
  );
  const [weekRetry, setWeekRetry] = useState<{
    scope: NonNullable<typeof weekScope>;
    updatedAt: number;
  }>();
  const retryingWeek = weekRetry?.scope === weekScope ? weekRetry : undefined;
  const cachedEventReadRange = useCalendarEventReadRange(
    queryClient,
    readRange,
    sessionEmail ?? "",
    retryingWeek ? readRange : initialReadRange,
    eventReadDocumentTime,
    phoneWeek,
  );
  const [confirmedReadWindow, setConfirmedReadWindow] = useState<{
    owner: string;
    from: string;
    to: string;
  } | null>(null);
  const confirmedReadMatchesView =
    confirmedReadWindow?.owner === sessionEmail &&
    confirmedReadWindow.from === range.from &&
    confirmedReadWindow.to === range.to;
  const eventReadRange = confirmedReadMatchesView
    ? range
    : cachedEventReadRange;
  const cachedEventData = queryClient.getQueryData<CalendarPayload>([
    "action",
    "list-events",
    eventReadRange,
    sessionEmail,
  ]);
  const coveringCache =
    cachedEventData === undefined
      ? selectCalendarEventWindow(
          queryClient,
          range,
          sessionEmail ?? "",
          Date.now(),
          {
            includeInvalidated: true,
          },
        )
      : undefined;
  const coveringCacheData = coveringCache
    ? queryClient.getQueryData<CalendarPayload>([
        "action",
        "list-events",
        coveringCache.range,
        sessionEmail,
      ])
    : undefined;
  const swrSnapshot = useMemo(
    () =>
      isAuthenticated &&
      sessionEmail &&
      cachedEventData === undefined &&
      coveringCacheData === undefined
        ? readCalendarSwrSnapshot(sessionEmail, range)
        : undefined,
    [
      isAuthenticated,
      sessionEmail,
      cachedEventData,
      coveringCacheData,
      range.from,
      range.to,
    ],
  );
  const [paintedCacheOwner, setPaintedCacheOwner] = useState<string | null>(
    null,
  );
  const cachedEventsPainted =
    sessionEmail !== null && paintedCacheOwner === sessionEmail;
  useEffect(() => {
    if (!isAuthenticated) {
      setPaintedCacheOwner(null);
      return;
    }
    if (cachedEventData === undefined || cachedEventsPainted) return;
    if (document.visibilityState === "hidden") {
      setPaintedCacheOwner(sessionEmail);
      return;
    }
    const releaseWhenHidden = () => {
      if (document.visibilityState === "hidden")
        setPaintedCacheOwner(sessionEmail);
    };
    document.addEventListener("visibilitychange", releaseWhenHidden);
    let nextFrame = 0;
    const frame = requestAnimationFrame(() => {
      nextFrame = requestAnimationFrame(() =>
        setPaintedCacheOwner(sessionEmail),
      );
    });
    return () => {
      document.removeEventListener("visibilitychange", releaseWhenHidden);
      cancelAnimationFrame(frame);
      cancelAnimationFrame(nextFrame);
    };
  }, [isAuthenticated, cachedEventData, cachedEventsPainted, sessionEmail]);
  const eventReadMatchesView = calendarEventWindowCovers(eventReadRange, range);
  const gridWaitingForSettings =
    viewSettingsPending &&
    !(
      isAuthenticated &&
      ((eventReadMatchesView && cachedEventData?.coverage?.complete === true) ||
        coveringCacheData?.coverage?.complete === true ||
        swrSnapshot?.payload.coverage?.complete === true)
    );
  // Healthy Google push channels relax the focus refetch and add the 30-minute fallback; without
  // push the read keeps its usual timing (app/lib/calendar-push-sync.ts).
  const [pushHealthy, setPushHealthy] = useState(false);
  const [pushRegistrationFailed, setPushRegistrationFailed] = useState(false);
  const eventReadTiming = calendarEventReadTiming(
    pushHealthy,
    calendarPushUnavailable({
      configLoaded: calendarRemoteConfigLoaded,
      pushConfigured: googlePushAvailable,
      pushHealthy,
      registrationFailed: pushRegistrationFailed,
    }),
  );
  const customViewQuery = useActionQuery<CalendarCustomViewResult>(
    "get-custom-view",
    { viewId: customViewId },
    {
      enabled: isAuthenticated && Boolean(customViewId),
      queryKeyScope: [sessionEmail],
    },
  );
  const customView = customViewQuery.data?.view;
  const targetEventIds = useMemo(
    () => (customView ? new Set(customView.eventIds) : undefined),
    [customView],
  );
  const unavailableCustomView =
    searchParams.has("cv") &&
    (!customViewId || customViewQuery.isError || customView === null);
  useInlineEmbedState(
    inline,
    session.status === "unauthenticated"
      ? "signed_out"
      : customViewQuery.isError
        ? "error"
        : searchParams.has("cv")
          ? unavailableCustomView
            ? "gone"
            : customView
              ? "ok"
              : undefined
          : isAuthenticated
            ? "ok"
            : undefined,
  );
  const clearCustomView = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("cv");
    setSearchParams(next, { replace: true });
    if (customViewId && customView) {
      void callAction(
        "manage-custom-view",
        { viewId: customViewId, operation: "dismiss" },
        { method: "POST" },
      ).then(
        () =>
          queryClient.invalidateQueries({
            queryKey: ["action", "get-custom-view"],
          }),
        (error: unknown) =>
          console.warn("[calendar] Custom View could not be dismissed", error),
      );
    }
  };
  const eventQuery = useActionQuery("list-events", eventReadRange, {
    // Only the person calls refetch here (Try again, maintenance retry without a timer); under the
    // foreground-only provider pause a background retry is refused and the grid never recovers.
    foregroundRefetch: true,
    enabled: (query) =>
      isAuthenticated &&
      !isCalendarSessionError(query.state.error) &&
      !(
        query.state.data?.providerPaused?.retryAfterMs &&
        query.state.dataUpdatedAt >= eventReadDocumentTime &&
        !query.state.isInvalidated
      ) &&
      !isCalendarRateLimitError(query.state.error),
    queryKeyScope: [sessionEmail],
    batchRefetches: false,
    initialData: () => swrSnapshot?.payload,
    initialDataUpdatedAt: () =>
      swrSnapshot
        ? Math.min(swrSnapshot.updatedAt, eventReadDocumentTime - 1)
        : undefined,
    staleTime: (query) =>
      query.state.data?.coverage?.complete !== true ||
      query.state.dataUpdatedAt < eventReadDocumentTime
        ? 0
        : eventReadTiming.staleMs,
    // A write marks the wide window incomplete and the read narrows to the
    // visible week; holding the wide window's rows until that read lands keeps
    // the calendar list and grid from emptying under an open editor.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[3] === sessionEmail && !previous?.providerPaused
        ? previous
        : undefined,
    structuralSharing: (previous, incoming) => {
      const previousPayload = previous as
        | CalendarPayloadWithConfirmations
        | undefined;
      // A week restored from the durable cache was answered by an earlier document; the writes it
      // carries were already superseded by whatever the server says now.
      const previousFromEarlierDocument =
        previousPayload !== undefined &&
        queryClient
          .getQueryCache()
          .findAll({ queryKey: ["action", "list-events"] })
          .some(
            (query) =>
              query.state.data === previous &&
              query.state.dataUpdatedAt < eventReadDocumentTime,
          );
      const currentPrevious = previousPayload && {
        ...previousPayload,
        confirmedEvents: previousFromEarlierDocument
          ? undefined
          : previousPayload.confirmedEvents?.filter(
              (item) => item.confirmedAt >= eventReadDocumentTime,
            ),
      };
      // `currentPrevious` is a copy, so an unchanged merge would come back as a new object each time
      // the placeholder path calls this and the result would change on every render.
      return replaceEqualDeep(
        previous,
        mergeConfirmedCalendarEvents(
          currentPrevious,
          incoming,
          Date.now(),
          confirmedCalendarEventsForOwner(
            queryClient,
            sessionEmail ?? "",
            eventReadDocumentTime,
            { range: eventReadRange, timeZone: primaryTimeZoneId },
          ),
        ),
      );
    },
    refetchInterval: () =>
      eventReadMatchesView ? eventReadTiming.refetchIntervalMs : false,
    refetchOnWindowFocus: () => eventReadMatchesView,
    refetchOnReconnect: () => eventReadMatchesView,
    retry: shouldRetryCalendarEventRead,
    retryDelay: calendarEventReadRetryDelay,
  });
  const mirrorDelay =
    eventQuery.isSuccess &&
    !eventQuery.isPlaceholderData &&
    eventQuery.dataUpdatedAt >= eventReadDocumentTime
      ? eventQuery.data.providerPaused?.retryAfterMs
      : undefined;
  const rateLimitRetryAt = mirrorDelay
    ? eventQuery.dataUpdatedAt + mirrorDelay
    : calendarRateLimitRetryAt(eventQuery.error, eventQuery.errorUpdatedAt);
  // A manual read during cooldown gets another 429 and restarts the minimum wait.
  // Share the automatic retry's deadline, even when it expires while offline.
  const [elapsedRetryAt, setElapsedRetryAt] = useState<number>();
  const eventRetryCoolingDown =
    rateLimitRetryAt !== undefined && rateLimitRetryAt !== elapsedRetryAt;
  const retryRateLimitedRead = eventQuery.refetch;
  const restoredPause = useRef<typeof weekScope>(undefined);
  const wideWeek =
    eventReadRange.from === wideFrom &&
    eventReadRange.to === wideTo &&
    !("connectionId" in eventReadRange)
      ? weekScope
      : undefined;
  const restoredWeekPause = Boolean(
    wideWeek &&
    eventQuery.isSuccess &&
    !eventQuery.isPlaceholderData &&
    eventQuery.data.providerPaused?.retryAfterMs &&
    eventQuery.dataUpdatedAt > 0 &&
    eventQuery.dataUpdatedAt < eventReadDocumentTime,
  );
  useEffect(() => {
    if (restoredWeekPause) restoredPause.current = wideWeek;
    else if (restoredPause.current !== wideWeek)
      restoredPause.current = undefined;
  }, [wideWeek, restoredWeekPause]);
  useEffect(() => {
    if (!isAuthenticated || rateLimitRetryAt === undefined) return;
    const retry = () => {
      if (Date.now() < rateLimitRetryAt) return;
      setElapsedRetryAt(rateLimitRetryAt);
      if (document.hidden || !navigator.onLine) return;
      if (wideWeek && mirrorDelay && restoredPause.current === wideWeek) {
        const previous = queryClient.getQueryState<CalendarPayload>(
          wideWeek.wide,
        );
        if (
          previous?.status === "success" &&
          !previous.isInvalidated &&
          previous.fetchStatus === "idle" &&
          previous.dataUpdatedAt === eventQuery.dataUpdatedAt &&
          previous.data?.coverage?.complete === false &&
          !queryClient.getQueryState(wideWeek.grid)
        ) {
          setWeekRetry({ scope: wideWeek, updatedAt: previous.dataUpdatedAt });
          return;
        }
      }
      void retryRateLimitedRead({ cancelRefetch: false });
    };
    const timer = window.setTimeout(
      retry,
      Math.max(0, rateLimitRetryAt - Date.now()),
    );
    document.addEventListener("visibilitychange", retry);
    window.addEventListener("online", retry);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", retry);
      window.removeEventListener("online", retry);
    };
  }, [
    isAuthenticated,
    rateLimitRetryAt,
    retryRateLimitedRead,
    wideWeek,
    mirrorDelay,
    queryClient,
    eventQuery.dataUpdatedAt,
  ]);
  // The shared sync layer refreshes after an agent's write as a background
  // read, which foreground-only provider mode refuses, so the grid kept the
  // pre-write event. A visible tab re-reads it as the person's own read.
  // A change another surface made while this one was hidden (the desktop pane behind a chat) is
  // held until the surface is shown: the pane comes back with the rows it last painted, and the
  // shared layer's own refresh is a background read the provider pause refuses.
  const missedCalendarChangeRef = useRef(false);
  // Changes that arrive together (a create and its delete, one batch of a sync poll) refresh once:
  // each call restarts every window it touches, so one call per event read the week once per event.
  const pendingRefreshChangesRef = useRef<SyncEventLike[] | null>(null);
  const [searchRefreshKey, setSearchRefreshKey] = useState(0);
  const refreshCalendarReads = useCallback(
    (changes?: readonly SyncEventLike[]) => {
      if (!sessionEmail) return;
      setSearchRefreshKey((key) => key + 1);
      if (!changes) {
        pendingRefreshChangesRef.current = null;
        void refreshCalendarEventReads(queryClient, sessionEmail);
        return;
      }
      const releasedEventIds = calendarChangeEventIds(changes);
      if (releasedEventIds.length > 0)
        releaseConfirmedCalendarEventWindows(
          queryClient,
          sessionEmail,
          releasedEventIds,
        );
      if (pendingRefreshChangesRef.current) {
        pendingRefreshChangesRef.current.push(...changes);
        return;
      }
      const pending: SyncEventLike[] = [...changes];
      pendingRefreshChangesRef.current = pending;
      setTimeout(() => {
        if (pendingRefreshChangesRef.current !== pending) return;
        pendingRefreshChangesRef.current = null;
        void refreshCalendarEventReads(queryClient, sessionEmail, pending);
      }, 0);
    },
    [queryClient, sessionEmail],
  );
  useDbSync({
    ...calendarSyncOptions(queryClient, getBrowserTabId),
    realtime:
      (isAuthenticated && location.pathname
        ? {
            reason:
              "External calendar and settings changes update the open view",
          }
        : undefined) ?? false,
    // Serverless deployments fall back from SSE to polling; 750 ms keeps agent
    // navigate commands under the 2 s interactive budget even across poll + fetch RTT.
    interval: 750,
    fallbackInterval: 750,
    onEvent: (event) => {
      if (isNavigateCommandEvent(event, getBrowserTabId()))
        void queryClient.invalidateQueries({ queryKey: ["navigate-command"] });
      if (!sessionEmail) return;
      const decision = syncRefreshDecision({
        affectsCalendar: eventReadAffectedByChange([event]),
        ownRequest: event.requestSource === getBrowserTabId(),
        hidden: isSurfaceHidden(),
      });
      if (decision === "defer") missedCalendarChangeRef.current = true;
      else if (decision === "refresh") refreshCalendarReads([event]);
    },
  });
  useEffect(
    () =>
      addSurfaceVisibilityListener(() => {
        if (isSurfaceHidden() || !missedCalendarChangeRef.current) return;
        missedCalendarChangeRef.current = false;
        refreshCalendarReads();
      }),
    [refreshCalendarReads],
  );
  const refreshOnResume = useCallback(() => {
    if (!sessionEmail) return;
    void refreshCalendarEventReads(queryClient, sessionEmail, undefined, {
      keepInFlight: true,
    });
  }, [queryClient, sessionEmail]);
  useCalendarResumeRefresh({
    enabled: Boolean(sessionEmail) && !mirrorDelay,
    lastReadAt: eventQuery.dataUpdatedAt,
    onResume: refreshOnResume,
  });
  // A refused background refetch (reconnect, another surface's invalidation)
  // leaves this document's own read in place; only a read restored from an
  // earlier document is hidden behind the paused notice.
  const eventReadPaused =
    eventQuery.isError &&
    isCalendarPausedError(eventQuery.error) &&
    !(
      eventQuery.data !== undefined &&
      eventQuery.dataUpdatedAt >= eventReadDocumentTime
    );
  const eventReadRateLimited =
    Boolean(mirrorDelay) ||
    (eventQuery.isError && isCalendarRateLimitError(eventQuery.error));
  const calendarReadFailureText = (error: unknown): string =>
    readFailureText(t, error);
  const readWindowConnectionId =
    "connectionId" in eventReadRange ? (eventReadRange.connectionId ?? "") : "";
  const readWindowKey = `${sessionEmail}|${eventReadRange.from}|${eventReadRange.to}|${readWindowConnectionId}`;
  const lastReadFailureRef = useRef<{
    windowKey: string;
    error: unknown;
  } | null>(null);
  useEffect(() => {
    if (eventQuery.isError) {
      lastReadFailureRef.current = {
        windowKey: readWindowKey,
        error: eventQuery.error,
      };
    } else if (eventQuery.isSuccess) {
      lastReadFailureRef.current = null;
    }
  }, [
    eventQuery.isError,
    eventQuery.isSuccess,
    eventQuery.error,
    readWindowKey,
  ]);
  const lastReadFailure = lastReadFailureRef.current;
  const rememberedReadFailure =
    !eventQuery.isError &&
    eventQuery.isFetching &&
    !eventQuery.isSuccess &&
    lastReadFailure !== null &&
    lastReadFailure.windowKey === readWindowKey
      ? lastReadFailure.error
      : undefined;
  const eventReadFailureReason = eventQuery.isError
    ? calendarReadFailureText(eventQuery.error)
    : mirrorDelay
      ? t("calendarStudio.eventsLoadFailedBusy")
      : rememberedReadFailure !== undefined
        ? calendarReadFailureText(rememberedReadFailure)
        : sessionUnauthorized
          ? t("calendarStudio.eventsLoadFailedSession")
          : undefined;
  const eventReadSessionExpired =
    sessionUnauthorized ||
    (eventQuery.isError && isCalendarSessionError(eventQuery.error));
  const refetchEventRead = useCallback(() => {
    void eventQuery.refetch();
  }, [eventQuery.refetch]);
  const maintenance = useCalendarMaintenance({
    error: eventQuery.error,
    ready: eventQuery.isSuccess,
    updatedAt: eventQuery.dataUpdatedAt,
    refetch: refetchEventRead,
    automaticRetry: false,
  });
  // Keep background admission separate and its range/enabled state stable while
  // a confirmed write narrows the grid, or it would issue a second read.
  const upcomingReadWindow = selectCalendarUpcomingReadWindow(
    cachedEventReadRange,
    upcomingRange,
  );
  const upcomingReadRange = useCalendarEventReadRange(
    queryClient,
    upcomingReadWindow.range,
    sessionEmail ?? "",
    upcomingReadWindow.range,
    eventReadDocumentTime,
  );
  // When the upcoming window resolves to a window the grid already read, its rows
  // are that window's rows. A fetching observer under its own key read the same
  // week a second time on every load; this one only watches the grid's cache entry
  // and never fetches, so it cannot replace a foreground read with a refused one.
  const upcomingSharesEventQuery =
    upcomingReadWindow.sharesEventRead ||
    queryClient.getQueryState([
      "action",
      "list-events",
      upcomingReadRange,
      sessionEmail,
    ])?.status === "success";
  // A subscription, not a second useQuery: an observer with `queryFn: skipToken` on the grid's own
  // key became that query's options, so every invalidation refetch of the week (an agent's write,
  // a sync) failed with "queryFn set to skipToken" and the grid kept the pre-write rows.
  const upcomingSharedRange = upcomingSharesEventQuery
    ? upcomingReadRange
    : eventReadRange;
  // Only events on this one query notify: another component building a new query during its render
  // also notifies the cache, and a store re-render scheduled from inside that render is a React
  // setState-in-render error.
  const upcomingSharedKey = [
    "action",
    "list-events",
    upcomingSharedRange,
    sessionEmail,
  ];
  const upcomingSharedHash = hashKey(upcomingSharedKey);
  const upcomingSharedState = useSyncExternalStore(
    useCallback(
      (onChange: () => void) =>
        queryClient.getQueryCache().subscribe((event) => {
          if (event.query.queryHash === upcomingSharedHash) onChange();
        }),
      [queryClient, upcomingSharedHash],
    ),
    () => queryClient.getQueryState<CalendarPayload>(upcomingSharedKey),
    () => undefined,
  );
  const upcomingSharedWindow = {
    data: upcomingSharedState?.data,
    dataUpdatedAt: upcomingSharedState?.dataUpdatedAt ?? 0,
    isError: upcomingSharedState?.status === "error",
  };
  const upcomingMeetingQuery = useActionQuery(
    "list-events",
    upcomingReadRange,
    {
      interactive: true,
      enabled: (query) =>
        !upcomingSharesEventQuery &&
        isAuthenticated &&
        !viewSettingsPending &&
        !isCalendarRateLimitError(query.state.error) &&
        (cachedEventData === undefined || cachedEventsPainted) &&
        (!eventQuery.isFetching || confirmedReadMatchesView) &&
        !eventReadRateLimited &&
        (eventQuery.data !== undefined || eventQuery.isError),
      queryKeyScope: [sessionEmail, "background"],
      staleTime: (query) =>
        query.state.data?.coverage?.complete !== true ||
        query.state.dataUpdatedAt < eventReadDocumentTime
          ? 0
          : CALENDAR_EVENT_WINDOW_STALE_MS,
      structuralSharing: true,
      retry: shouldRetryCalendarEventRead,
      retryDelay: calendarEventReadRetryDelay,
    },
  );
  const conferencingSettingsQuery = useActionQuery(
    "get-conferencing-settings",
    {},
    {
      enabled: isAuthenticated,
      queryKeyScope: [sessionEmail],
      staleTime: 60_000,
    },
  );
  const zoomConnectionQuery = useActionQuery<{
    connected: boolean;
    oauthConfigured: boolean;
  }>(
    "get-zoom-connection",
    {},
    {
      enabled: isAuthenticated,
      queryKeyScope: [sessionEmail],
      staleTime: 60_000,
    },
  );
  const workspaceConnectionQuery = useActionQuery<{
    oauthConfigured: boolean;
  }>(
    "get-workspace-connection",
    {},
    {
      enabled: isAuthenticated && addWorkspaceOpen,
      queryKeyScope: [sessionEmail],
      staleTime: 60_000,
    },
  );
  const googleConnectionQuery = useActionQuery(
    "get-google-calendar-connection",
    {},
    {
      enabled: isAuthenticated,
      queryKeyScope: [sessionEmail],
      staleTime: 60_000,
    },
  );
  const googleOfferStateQuery = useActionQuery(
    "get-google-calendar-connect-offer-state",
    {},
    {
      enabled: isAuthenticated,
      queryKeyScope: [sessionEmail],
      staleTime: 60_000,
    },
  );
  const googleConnection = googleConnectionQuery.data as
    | GoogleConnectionStatus
    | undefined;
  // The add-account flow finishes in another tab, so the outcome is learned by
  // re-reading the connection when this tab is focused again, and the dialog closes
  // once the account it was waiting for has arrived (QA-zero row 49).
  const googleConnected =
    googleConnection?.connected === true ||
    (googleConnection?.connections?.some(
      (connection) => connection.status === "connected",
    ) ??
      false);
  const addAccountDialogOpen = isAddAccountDialogOpen({
    localOpen: addCalendarAccountOpen,
    pathname: location.pathname,
  });
  const addAccountOpenedDisconnectedRef = useRef(false);
  const blockingConnectOpenRef = useRef(false);
  const connectPopupRef = useRef<Window | null>(null);
  const connectCleanupSlotRef = useRef(createConnectCleanupSlot());
  const googleConnectionKnown = googleConnection !== undefined;
  useEffect(() => {
    if (!addAccountDialogOpen) {
      addAccountOpenedDisconnectedRef.current = false;
      return;
    }
    if (!googleConnectionKnown) return;
    if (!addAccountOpenedDisconnectedRef.current) {
      addAccountOpenedDisconnectedRef.current = !googleConnected;
    }
  }, [addAccountDialogOpen, googleConnected, googleConnectionKnown]);
  useEffect(() => {
    const onReturn = (returning: boolean) => {
      if (
        !shouldRefreshConnectionOnReturn({
          open: addAccountDialogOpen,
          blockingConnectOpen: blockingConnectOpenRef.current,
          returning,
        })
      )
        return;
      if (googleConnectionQuery.data === undefined) {
        void googleConnectionQuery.refetch();
        return;
      }
      // The completion message and marker can both be lost (a severed opener, a frozen tab), so a
      // return that finds an account the tab did not know runs the full connect refresh, not
      // just the connection list: the sidebar's calendars come from the event read.
      const knownIds = googleConnectionQuery.data.connections.map(
        (connection) => connection.id,
      );
      void checkAddAccountReturn({
        knownIds,
        refetch: async () => {
          const result = await googleConnectionQuery.refetch();
          if (
            !result.error &&
            result.data?.connections.some(
              (connection) =>
                connection.status === "connected" &&
                !knownIds.includes(connection.id),
            )
          ) {
            trackEvent("launch_app_connected", { provider: "google_calendar" });
          }
          return result;
        },
        onGained: () => {
          void refreshAfterAccountConnect(queryClient);
          setAddCalendarAccountOpen(false);
          window.dispatchEvent(
            new Event(CALENDAR_ACCOUNT_CONNECTION_COMPLETE_EVENT),
          );
        },
      }).then((outcome) => {
        if (outcome.status === "unreadable") console.error(outcome.error);
      });
    };
    const onFocus = () => onReturn(true);
    const onVisibility = () => onReturn(document.visibilityState === "visible");
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [addAccountDialogOpen, googleConnectionQuery, queryClient]);
  // A same-window connect returned by redirect: nothing listened across the provider round trip,
  // so run the same refresh the popup path runs.
  const observeRedirectConnection = useRef(false);
  useEffect(() => {
    if (isAuthenticated && consumeAccountConnectPending()) {
      observeRedirectConnection.current = true;
      void refreshAfterAccountConnect(queryClient);
    }
  }, [isAuthenticated, queryClient]);
  useEffect(() => {
    if (
      !isAuthenticated ||
      !observeRedirectConnection.current ||
      !googleConnected ||
      googleConnectionQuery.isPlaceholderData
    )
      return;
    observeRedirectConnection.current = false;
    trackEvent("launch_app_connected", { provider: "google_calendar" });
  }, [
    googleConnected,
    googleConnectionQuery.isPlaceholderData,
    isAuthenticated,
  ]);
  const conferencingSettings = conferencingSettingsQuery.data as
    | CalendarConferencingSettings
    | undefined;
  const restoredDeleteTombstones = useMemo(() => {
    if (!sessionEmail) return EMPTY_DELETE_TOMBSTONES;
    const read = readDeletedEventTombstones(sessionEmail);
    return read.status === "ok" ? read.ids : EMPTY_DELETE_TOMBSTONES;
  }, [sessionEmail]);
  useEffect(() => {
    if (
      !isAuthenticated ||
      !sessionEmail ||
      !eventQuery.data ||
      eventQuery.dataUpdatedAt < eventReadDocumentTime ||
      eventQuery.data.coverage?.complete !== true
    ) {
      return;
    }
    writeCalendarSwrSnapshot(
      sessionEmail,
      eventReadRange,
      eventQuery.data,
      eventQuery.dataUpdatedAt,
    );
  }, [
    isAuthenticated,
    sessionEmail,
    eventReadRange.from,
    eventReadRange.to,
    eventQuery.data,
    eventQuery.dataUpdatedAt,
  ]);
  // Keep only this document's verified meetings while the first narrow
  // request is pending. A query placeholder would give them a zero timestamp
  // and make them indistinguishable from a previous document's rows.
  const waitingForWeek = Boolean(
    retryingWeek &&
    isAuthenticated &&
    !sessionUnauthorized &&
    eventQuery.isPending &&
    eventQuery.isFetching &&
    !eventQuery.failureCount &&
    !eventQuery.failureReason &&
    !pendingDeleteEventIds.size &&
    eventReadRange.from === gridFrom &&
    eventReadRange.to === gridTo &&
    !("connectionId" in eventReadRange),
  );
  const previousWeek = useSyncExternalStore(
    useCallback(
      (notify: () => void) =>
        waitingForWeek
          ? queryClient.getQueryCache().subscribe(notify)
          : () => {},
      [waitingForWeek, queryClient],
    ),
    () =>
      waitingForWeek && weekScope
        ? queryClient.getQueryState<CalendarPayload>(weekScope.wide)
        : undefined,
    () => undefined,
  );
  const verifiedPendingWeek =
    retryingWeek &&
    previousWeek?.status === "success" &&
    !previousWeek.isInvalidated &&
    previousWeek.fetchStatus === "idle" &&
    previousWeek.dataUpdatedAt >= eventReadDocumentTime &&
    previousWeek.dataUpdatedAt === retryingWeek.updatedAt &&
    previousWeek.data?.providerPaused?.retryAfterMs &&
    previousWeek.data.coverage?.complete === false &&
    previousWeek.data.range.from === wideFrom &&
    previousWeek.data.range.to === wideTo
      ? previousWeek.data
      : undefined;
  const rawCalendarData = calendarPayloadAfterReadFailure<CalendarPayload>(
    eventQuery.data ??
      verifiedPendingWeek ??
      coveringCacheData ??
      swrSnapshot?.payload,
    eventReadPaused,
    eventReadRateLimited,
  );
  const calendarDataFromRestoredCache =
    (eventQuery.dataUpdatedAt ||
      (verifiedPendingWeek && previousWeek?.dataUpdatedAt) ||
      coveringCache?.updatedAt ||
      swrSnapshot?.updatedAt ||
      0) < eventReadDocumentTime;
  const filterRestoredEvents = useCallback(
    (data: CalendarPayload | undefined) => {
      // Never show a previous document's partial Week while checking access
      // again, even if the refresh fails and the query keeps its old data.
      if (
        phoneWeek &&
        data?.providerPaused &&
        data.coverage?.complete === false
      )
        return undefined;
      if (!data || restoredDeleteTombstones.size === 0) return data;
      const events = data.events.filter(
        (event) => !restoredDeleteTombstones.has(event.id),
      );
      return events.length === data.events.length ? data : { ...data, events };
    },
    [phoneWeek, restoredDeleteTombstones],
  );
  const calendarData = useMemo(
    () =>
      calendarDataFromRestoredCache
        ? filterRestoredEvents(rawCalendarData)
        : rawCalendarData,
    [rawCalendarData, calendarDataFromRestoredCache, filterRestoredEvents],
  );
  useEffect(() => {
    rememberLocalCalendarSearchEvents(sessionEmail, calendarData?.events ?? []);
  }, [sessionEmail, calendarData]);
  const hasCalendarData = calendarData !== undefined;
  // An early retry can replace a newly fetched meeting with an older, incomplete mirror.
  const partialEventRead = Boolean(
    (mirrorDelay || verifiedPendingWeek) &&
    !sessionUnauthorized &&
    calendarData?.events.length &&
    calendarData.coverage?.complete === false &&
    !calendarData.awaitingRead,
  );
  const calendarGridReady =
    !gridWaitingForSettings && (hasCalendarData || eventQuery.isError);
  // An adjacent range can overlap this one. Keep any visible events during the read.
  const eventsPending = isCalendarGridAwaitingEvents({
    isAuthenticated,
    sessionUnauthorized,
    viewSettingsPending: gridWaitingForSettings,
    hasCalendarData,
    readError: eventQuery.isError,
    dataCoversView:
      !eventQuery.isFetching ||
      calendarEventWindowCovers(rawCalendarData?.range, range),
  });
  // Week can paint the hours and current-time line before the first event arrives
  // and before the view-settings read lands, so the December week grid no longer
  // sits behind the loading placeholder while preferences are in flight.
  const gridLoading = isCalendarGridLoading({
    mode,
    waitingForSettings: gridWaitingForSettings,
    hasCalendarData,
    eventsPending,
  });
  useCalendarEventSurfacePreload(calendarGridReady);
  const calendars = useLastKnownCalendars(
    sessionEmail,
    calendarData?.calendars,
  );
  useCalendarPushChannels({
    // Only a deploy that can receive Google's notices asks for channels; elsewhere no request is made.
    enabled:
      googlePushAvailable &&
      isAuthenticated &&
      hasCalendarData &&
      !calendarDataFromRestoredCache,
    calendarIds: pushWatchedCalendarIds(calendars),
    onHealthChange: setPushHealthy,
    onRegistrationFailedChange: setPushRegistrationFailed,
  });
  const deletionCalendarsRef = useRef(calendars);
  deletionCalendarsRef.current = calendars;
  const primaryCalendar = calendars.find((calendar) => calendar.primary);
  const activeCalendarId = primaryCalendar?.id ?? "";
  const defaultCalendarId = resolveNewEventCalendarId(
    calendars,
    calendarViewSettings.defaultCalendarId,
    sessionEmail,
  );
  const primaryCalendarTimeZoneId = calendars.find(
    (calendar) => calendar.primary,
  )?.timeZone;
  const waitingForInitialDateZone = needsInitialDateTimeZoneSync({
    hasExplicitDate: parseDateKey(resolvedLocation.date) !== null,
    sessionLoading: session.status === "loading",
    isAuthenticated,
    sessionEmail,
    settingsLoadedForEmail,
    settingsError: calendarViewSettingsQuery.isError,
    hasDisplayTimeZones: calendarViewSettings.displayTimeZones.length > 0,
    hasCalendarData,
    eventFetched: eventQuery.isFetched,
    eventError: eventQuery.isError,
    accountTimeZoneId,
    primaryCalendarTimeZoneId,
  });
  useCalendarWeekPrefetch({
    queryClient,
    visible: paddedReadRange,
    requiredRange: adjacentPhoneRange,
    ownerEmail: sessionEmail,
    enabled:
      isAuthenticated &&
      eventQuery.data?.coverage?.complete === true &&
      eventQuery.isSuccess &&
      !eventQuery.isFetching &&
      !viewSettingsPending &&
      eventReadMatchesView &&
      !waitingForInitialDateZone,
  });
  const previousPhonePayload = useCalendarPhonePageEvents(
    queryClient,
    previousPhoneRange,
    sessionEmail,
  );
  const nextPhonePayload = useCalendarPhonePageEvents(
    queryClient,
    nextPhoneRange,
    sessionEmail,
  );
  const blockingDestinations = calendars
    // A calendar removed from the list is not a block destination either: the
    // list read drops its events, so a block written to it could not be seen.
    .filter((calendar) => calendar.removedFromList !== true)
    .filter((calendar) =>
      calendar.provider === "google_calendar"
        ? calendar.connectionStatus === "connected" &&
          (calendar.accessRole === "owner" ||
            calendar.accessRole === "writer") &&
          calendar.readOnly === false
        : (calendar.provider === undefined || calendar.provider === "local") &&
          calendar.readOnly !== true,
    )
    .map((calendar) => ({
      id: calendar.id,
      name: calendar.name,
      color: calendar.color,
    }));
  const selectedSearchEvent = (
    location.state as { selectedSearchEvent?: CalendarEvent } | null
  )?.selectedSearchEvent;
  const events = useMemo(
    () =>
      calendarEventsForWindow(
        calendarEventsWithSearchReveal(
          calendarData?.events,
          selectedSearchEvent,
          selectedEventId,
        ).map((event) => {
          const move = [
            ...pendingRecurringMoves,
            ...pendingGuestMoves.filter((item) => !item.saveError),
          ].find((item) => item.event.id === event.id);
          if (!move) return event;
          return {
            ...event,
            ...movedEventFields(
              event,
              move.startAt,
              move.endAt,
              primaryTimeZoneId,
              move.allDay,
            ),
          };
        }),
        mode === "day" ? eventReadRange : range,
        primaryTimeZoneId,
      ),
    [
      calendarData?.events,
      eventReadRange.from,
      eventReadRange.to,
      mode,
      range.from,
      range.to,
      primaryTimeZoneId,
      pendingGuestMoves,
      pendingRecurringMoves,
      selectedEventId,
      selectedSearchEvent,
    ],
  );
  const upcomingRead = !upcomingSharesEventQuery
    ? upcomingMeetingQuery
    : upcomingReadRange.from === eventReadRange.from &&
        upcomingReadRange.to === eventReadRange.to
      ? eventQuery
      : {
          data: upcomingSharedWindow.data,
          dataUpdatedAt: upcomingSharedWindow.dataUpdatedAt,
          isError: upcomingSharedWindow.isError,
          isLoading:
            upcomingSharedWindow.data === undefined &&
            (eventQuery.isLoading || viewSettingsPending),
        };
  const rawUpcomingMeetingData = eventReadPaused
    ? undefined
    : (upcomingRead.data as CalendarPayload | undefined);
  const upcomingDataFromRestoredCache =
    upcomingRead.dataUpdatedAt < eventReadDocumentTime;
  const upcomingMeetingData = useMemo(
    () =>
      upcomingDataFromRestoredCache
        ? filterRestoredEvents(rawUpcomingMeetingData)
        : rawUpcomingMeetingData,
    [
      rawUpcomingMeetingData,
      upcomingDataFromRestoredCache,
      filterRestoredEvents,
    ],
  );
  const upcomingReadIncomplete = Boolean(
    upcomingMeetingData && upcomingMeetingData.coverage?.complete !== true,
  );
  const upcomingReadReliable = Boolean(
    upcomingMeetingData && !upcomingRead.isError && !upcomingReadIncomplete,
  );
  const upcomingMeetingEvents =
    upcomingMeetingData?.events ?? (verifiedPendingWeek ? [] : events);
  const visibleUpcomingEvents = upcomingMeetingEvents.filter(
    (event) =>
      !pendingDeleteEventIds.has(event.id) &&
      event.calendarVisible &&
      (calendarViewSettings.showDeclinedEvents ||
        !isCalendarEventDeclinedByCurrentUser(event)),
  );
  const deduplicatedUpcomingEvents = deduplicateCalendarViewEvents(
    visibleUpcomingEvents,
    activeCalendarId || undefined,
  );
  const upcomingEvent = upcomingReadReliable
    ? selectUpcomingCalendarEvent(
        deduplicatedUpcomingEvents,
        calendarViewSettings.upcomingMeetingThresholdMinutes,
        upcomingNow,
      )
    : undefined;
  const upcomingMeeting = upcomingReadReliable
    ? selectUpcomingMeeting(
        upcomingMeetingEvents.filter(
          (event) => !pendingDeleteEventIds.has(event.id),
        ),
        calendarViewSettings.upcomingMeetingThresholdMinutes,
        upcomingNow,
      )
    : undefined;
  const calendarReminderDefaults = useMemo(
    () =>
      new Map(
        calendars.map((calendar) => [
          calendar.id,
          calendar.defaultReminders ?? [],
        ]),
      ),
    [calendars],
  );
  useCalendarEventReminders({
    events: deduplicatedUpcomingEvents,
    now: upcomingNow,
    timeZone: accountTimeZoneId,
    format24HourTime: timeFormatHourCycle !== "h12",
    calendarDefaultReminders: calendarReminderDefaults,
    onSelectEvent: (eventId) => {
      const event = events.find((item) => item.id === eventId);
      if (event) void openEventEditorRef.current?.(event);
    },
    playSound: () => {
      playCalendarNotificationSound(DEFAULT_CALENDAR_NOTIFICATION_SOUND);
    },
  });
  useCalendarEventInviteNotifications({
    events: calendarData?.events ?? [],
    enabled: calendarViewSettings.eventInviteNotificationsEnabled ?? true,
    ready:
      eventQuery.isSuccess &&
      !eventQuery.isFetching &&
      calendarData?.coverage?.complete === true,
    rangeKey: `${eventReadRange.from}:${eventReadRange.to}`,
    now: upcomingNow,
    timeZone: accountTimeZoneId,
    format24HourTime: timeFormatHourCycle !== "h12",
    onSelectEvent: (eventId) => {
      const event = calendarData?.events.find((item) => item.id === eventId);
      if (event) void openEventEditorRef.current(event);
    },
  });
  const isVisibleGridEvent = useCallback(
    (event: CalendarEvent) =>
      !pendingDeleteEventIds.has(event.id) &&
      (calendarViewSettings.showDeclinedEvents ||
        !isCalendarEventDeclinedByCurrentUser(event)),
    [pendingDeleteEventIds, calendarViewSettings.showDeclinedEvents],
  );
  const visibleEvents = useMemo(
    () => events.filter(isVisibleGridEvent),
    [events, isVisibleGridEvent],
  );
  const showPendingPhoneCreate =
    mobileSidebar &&
    mobilePortrait &&
    !portraitTabletEditor &&
    pendingPhoneCreate !== null &&
    pendingPhoneCreate.owner === sessionEmail &&
    keepPhoneCreateOpenFor.current !== pendingPhoneCreate.target &&
    (pendingPhoneCreate.target === editTarget ||
      (pendingPhoneCreate.confirmed === true &&
        autosavedCreateEventIdRef.current !== pendingPhoneCreate.eventId &&
        editTarget?.mode === "edit" &&
        editTarget.justCreated === true &&
        editTarget.event.id === pendingPhoneCreate.eventId));
  // The command menu asks the grid to select all through this counter; the grid
  // owns the selection and its filters (visibility, cancellation, provider
  // deduplication, hidden weekdays), then reports back via
  // onGroupSelectionChange so copy/delete and commands see the same set.
  const [selectAllRequest, setSelectAllRequest] = useState(0);
  const requestSelectAllEvents = useCallback(() => {
    setSelectAllRequest((request) => request + 1);
  }, []);
  const bufferedEvents = useMemo(
    () =>
      mode === "week" || mode === "day"
        ? calendarEventsForWindow(
            calendarData?.events ?? [],
            readRange,
            primaryTimeZoneId,
          )
        : [],
    [mode, calendarData?.events, readRange, primaryTimeZoneId],
  );
  const bufferedVisibleIds = useMemo(
    () =>
      new Set(
        calendarEventsForWindow(bufferedEvents, range, primaryTimeZoneId).map(
          (event) => event.id,
        ),
      ),
    [bufferedEvents, range, primaryTimeZoneId],
  );
  const showRailEditor =
    editTarget !== null && !eventPopover && !showPendingPhoneCreate;
  const showPhonePanel = mobilePanelOpen && !showPendingPhoneCreate;
  const searchPanelVariant =
    (portraitTabletEditor || phoneWidth) &&
    referenceTheme &&
    !isHouseSkin &&
    location.pathname === "/search"
      ? "page"
      : "rail";
  const searchPage = searchPanelVariant === "page";
  const wasOnSearchRef = useRef(false);
  useEffect(() => {
    const onSearch = location.pathname === "/search";
    const leftSearch = wasOnSearchRef.current && !onSearch;
    wasOnSearchRef.current = onSearch;
    if (!leftSearch || !mobileSidebar) return;
    if (new URLSearchParams(location.search).has("eventId")) return;
    setMobilePanelOpen(false);
  }, [location.pathname, location.search, mobileSidebar]);
  const createPlaceholder = useMemo(
    () =>
      editTarget?.mode === "create" && !showPendingPhoneCreate
        ? (() => {
            const placeholder = createPlaceholderEvent(
              editTarget,
              calendars,
              primaryTimeZoneId,
            );
            const hoverRange =
              placeholder && hoveredSuggestion?.target === editTarget
                ? calendarDraftTimeRange(
                    placeholder,
                    hoveredSuggestion.startAt,
                    hoveredSuggestion.endAt,
                    false,
                    primaryTimeZoneId,
                  )
                : undefined;
            const panelRange =
              draftPanelRange?.target === editTarget
                ? draftPanelRange
                : undefined;
            const effectiveRange = hoverRange ?? panelRange ?? draftTimeRange;
            const timed =
              placeholder && effectiveRange
                ? applyCalendarDraftTimeRange(placeholder, effectiveRange)
                : placeholder;
            if (!timed || draftCalendar?.target !== editTarget) return timed;
            const nextCalendar = calendars.find(
              (calendar) => calendar.id === draftCalendar.calendarId,
            );
            return nextCalendar
              ? {
                  ...timed,
                  calendarId: nextCalendar.id,
                  calendarName: nextCalendar.name,
                  calendarColor: nextCalendar.color,
                }
              : timed;
          })()
        : null,
    [
      editTarget,
      calendars,
      primaryTimeZoneId,
      draftTimeRange,
      draftPanelRange,
      hoveredSuggestion,
      draftCalendar,
      showPendingPhoneCreate,
    ],
  );
  const carriedCreateEditsRef = useRef<CarriedCreateEdits | null>(null);
  useEffect(() => {
    if (!editTarget) carriedCreateEditsRef.current = null;
  }, [editTarget]);
  const createInPopover =
    editTarget?.mode === "create" &&
    !detailsRailVisible &&
    !eventPopover &&
    !mobilePortrait;
  const createInPopoverRef = useRef(createInPopover);
  createInPopoverRef.current = createInPopover;
  const createAnchor = useCreatePlaceholderAnchor(createInPopover);
  const createPopoverAnchorRef = useRef<HTMLElement | null>(null);
  if (createInPopover && createAnchor.anchor)
    createPopoverAnchorRef.current = createAnchor.anchor;
  useEffect(() => {
    if (editTarget?.mode !== "create") createPopoverAnchorRef.current = null;
  }, [editTarget]);
  // Availability holds are our own store-level entity, so their chips join the grid's event list
  // instead of coming from a provider. A hidden or withdrawn group draws nothing.
  const {
    groups: holdGroups,
    create: createHoldGroup,
    update: updateHoldGroup,
    remove: removeHoldGroup,
  } = useCalendarHoldGroups();
  const [optimisticHoldGroups, setOptimisticHoldGroups] = useState<
    CalendarHoldGroup[]
  >([]);
  useEffect(() => {
    if (optimisticHoldGroups.length === 0) return;
    const savedIds = new Set(holdGroups.map((group) => group.id));
    if (!optimisticHoldGroups.some((group) => savedIds.has(group.id))) return;
    setOptimisticHoldGroups((current) =>
      current.filter((group) => !savedIds.has(group.id)),
    );
  }, [holdGroups, optimisticHoldGroups]);
  const holdGroupsWithPending = useMemo(() => {
    const savedIds = new Set(holdGroups.map((group) => group.id));
    return [
      ...holdGroups,
      ...optimisticHoldGroups.filter((group) => !savedIds.has(group.id)),
    ];
  }, [holdGroups, optimisticHoldGroups]);
  // Owned here, not by the sidebar: the sidebar unmounts and remounts during first load, which
  // cancelled this read and sent its replacement without the foreground header.
  const blockRules = useCalendarBlockRules({
    failedTitle: t("calendarStudio.changeFailed"),
    noneBlockedTitle: t("calendarStudio.eventBlockFailed"),
    incompleteTitle: t("calendarStudio.eventBlockIncomplete"),
  });
  const holdChips = useMemo(
    () =>
      holdGroupsToChips(holdGroupsWithPending, {
        window: eventReadRange,
        calendars,
      }),
    [holdGroupsWithPending, eventReadRange, calendars],
  );
  const directoryEvents = useMemo(
    () => [...(calendarData?.events ?? []), ...upcomingMeetingEvents],
    [calendarData?.events, upcomingMeetingEvents],
  );
  const directoryOwnEmails = useMemo(
    () =>
      calendars.flatMap((calendar) => (calendar.email ? [calendar.email] : [])),
    [calendars],
  );
  const {
    people: directoryPeople,
    contactsUnavailable,
    contactsPending,
  } = usePeopleDirectory({
    ownerEmail: sessionEmail,
    ownEmails: directoryOwnEmails,
    events: directoryEvents,
  });
  const teammateReadCalendarId =
    calendars.find(
      (calendar) => calendar.provider === "google_calendar" && calendar.primary,
    )?.id ?? null;
  const teammateOverlays = useTeammateOverlays({
    ownerEmail: sessionEmail,
    calendarId: teammateReadCalendarId,
    range,
    onUnreadable: (person) =>
      sonnerToast.error(
        t("calendarStudio.teammateCalendarCannotBeShownTitle"),
        {
          description: t(
            "calendarStudio.teammateCalendarCannotBeShownDescription",
            { name: person.displayName || person.email },
          ),
        },
      ),
  });
  const meetWithDraft =
    editTarget?.mode === "create" &&
    !editTarget.agentDraft &&
    editTarget.initialAttendees?.length
      ? editTarget
      : null;
  const syncMeetWithOverlays = useMeetWithOverlays(
    meetWithDraft,
    (person) => teammateOverlays.add(person, { quiet: true }),
    teammateOverlays.release,
    directoryPeople,
    directoryOwnEmails,
  );
  const participantOverlayControls: ParticipantOverlayControls | undefined =
    teammateReadCalendarId === null
      ? undefined
      : {
          isShowingAll: (event) => {
            const shown = new Set(
              teammateOverlays.entries
                .filter((entry) => entry.visible)
                .map((entry) => entry.id),
            );
            return overlayParticipantsOf(event).every((person) =>
              shown.has(teammateCalendarId(person.email)),
            );
          },
          toggle: (event) => {
            const people = overlayParticipantsOf(event);
            const shown = new Set(
              teammateOverlays.entries
                .filter((entry) => entry.visible)
                .map((entry) => entry.id),
            );
            if (people.every((p) => shown.has(teammateCalendarId(p.email))))
              teammateOverlays.remove(people.map((person) => person.email));
            else people.forEach((person) => teammateOverlays.add(person));
          },
          isShowingPerson: (email) =>
            teammateOverlays.entries.some(
              (entry) =>
                entry.email?.toLowerCase() === email.toLowerCase() &&
                entry.visible,
            ),
          togglePerson: (person) => {
            const entry = teammateOverlays.entries.find(
              (item) =>
                item.email?.toLowerCase() === person.email.toLowerCase(),
            );
            if (entry?.visible) teammateOverlays.setVisible(entry.id, false);
            else teammateOverlays.add(person);
          },
          showRequired: (event) => {
            requiredOverlayParticipantsOf(event).forEach((person) =>
              teammateOverlays.add(person),
            );
          },
        };
  const gridEvents = useMemo(
    () => [
      ...(createPlaceholder && !mutationError ? [createPlaceholder] : []),
      ...holdChips,
      ...visibleEvents,
      ...teammateOverlays.events,
      ...bufferedEvents.filter(
        (event) =>
          !bufferedVisibleIds.has(event.id) && isVisibleGridEvent(event),
      ),
    ],
    [
      createPlaceholder,
      mutationError,
      holdChips,
      visibleEvents,
      teammateOverlays.events,
      bufferedEvents,
      bufferedVisibleIds,
      isVisibleGridEvent,
    ],
  );
  const focusEventIds = gridEvents.some((event) =>
    targetEventIds?.has(event.id),
  )
    ? targetEventIds
    : undefined;
  usePointScroll(calendarShellRef, focusEventIds ? customViewId : undefined);
  const phonePreviewEvents = (
    window: typeof previousPhoneRange,
    payload: CalendarPayload | undefined,
  ) =>
    window
      ? [
          ...holdGroupsToChips(holdGroups, { window, calendars }),
          ...calendarEventsForWindow(
            [
              ...(payload?.events ?? calendarData?.events ?? []),
              ...teammateOverlays.events,
            ],
            window,
            primaryTimeZoneId,
          ).filter(
            (event) =>
              !restoredDeleteTombstones.has(event.id) &&
              isVisibleGridEvent(event),
          ),
        ]
      : [];
  const undoneEventRef = useRef<CalendarEvent | null>(null);
  useLayoutEffect(() => {
    if (
      !selectedSearchEvent ||
      selectedSearchEvent.id !== selectedEventId ||
      selectedSearchEvent.allDay
    )
      return;
    const scroller = document.querySelector<HTMLElement>(
      ".calendar-grid-scroll:not([data-calendar-swipe-pane][inert] *)",
    );
    if (!scroller) return;
    const eventTimeTop = calendarGridTimeTop(
      scroller,
      wallTimeAt(new Date(selectedSearchEvent.startAt), primaryTimeZoneId),
    );
    if (eventTimeTop === null) return;
    const viewportHeight = calendarHourViewportHeight(scroller);
    if (
      eventTimeTop >= scroller.scrollTop &&
      eventTimeTop <= scroller.scrollTop + viewportHeight
    )
      return;
    scroller.scrollTop =
      eventTimeTop - viewportHeight * (portraitPhone ? 0.207 : 0.25);
  }, [portraitPhone, primaryTimeZoneId, selectedSearchEvent]);
  const knownSelectedEvent =
    events.find(
      (event) =>
        event.id === selectedEventId && !pendingDeleteEventIds.has(event.id),
    ) ??
    // Hold chips are not provider events, so the read above never finds one.
    holdChips.find((chip) => chip.id === selectedEventId) ??
    (selectedSearchEvent &&
    selectedSearchEvent.id === selectedEventId &&
    !pendingDeleteEventIds.has(selectedSearchEvent.id)
      ? selectedSearchEvent
      : undefined) ??
    (undoneEventRef.current &&
    undoneEventRef.current.id === selectedEventId &&
    !pendingDeleteEventIds.has(undoneEventRef.current.id)
      ? undoneEventRef.current
      : undefined);
  useEffect(() => {
    if (undoneEventRef.current && undoneEventRef.current.id !== selectedEventId)
      undoneEventRef.current = null;
  }, [selectedEventId]);
  const openEventId =
    selectedEventId ??
    eventPopover?.eventId ??
    (editTarget?.mode === "edit" ? editTarget.event.id : undefined);
  const knownOpenEvent =
    openEventId === selectedEventId
      ? knownSelectedEvent
      : events.find((event) => event.id === openEventId);
  // Router navigation can finish after the pending deletion state clears.
  // Keep an acknowledged deletion out of the selected-event fallback meanwhile.
  const deletedSelectionRef = useRef<{
    owner: string | null;
    eventId: string;
  } | null>(null);
  useEffect(() => {
    if (
      deletedSelectionRef.current &&
      (deletedSelectionRef.current.owner !== sessionEmail ||
        deletedSelectionRef.current.eventId !== openEventId)
    )
      deletedSelectionRef.current = null;
  }, [sessionEmail, openEventId]);
  const selectedEventWasDeleted =
    deletedSelectionRef.current?.owner === sessionEmail &&
    deletedSelectionRef.current.eventId === openEventId;
  const selectedEventQuery = useActionQuery<{
    event: CalendarEvent | null;
    outcome?: "found" | "cancelled" | "not-found";
  }>(
    "get-calendar-event",
    { eventId: openEventId ?? "" },
    {
      // Retry and the readback after an inline edit are the person's own reads.
      foregroundRefetch: true,
      enabled:
        isAuthenticated &&
        Boolean(openEventId) &&
        !isUnreadableEventId(openEventId) &&
        !knownOpenEvent &&
        !selectedEventWasDeleted &&
        !pendingDeleteEventIds.has(openEventId ?? ""),
      queryKeyScope: [sessionEmail],
      retry: shouldRetryCalendarEventRead,
      retryDelay: calendarEventReadRetryDelay,
    },
  );
  const selectedEvent =
    selectedEventWasDeleted || pendingDeleteEventIds.has(selectedEventId ?? "")
      ? undefined
      : (knownSelectedEvent ??
        (selectedEventId &&
        selectedEventQuery.data?.event?.id === selectedEventId
          ? selectedEventQuery.data.event
          : undefined));
  const deletionSelectionRef = useRef(selectedEvent);
  if (selectedEvent) deletionSelectionRef.current = selectedEvent;
  // Shown means the grid's own read carried it; the single-event fallback also answers for an event
  // outside the loaded range, which must not count as a deletion when it is later missing.
  const lastShownSelectedEventIdRef = useRef<string | undefined>(undefined);
  if (openEventId && knownOpenEvent)
    lastShownSelectedEventIdRef.current = openEventId;
  const selectedEventGone = selectedEventVanished({
    selectedEventId: openEventId,
    lastShownEventId: lastShownSelectedEventIdRef.current,
    lookup: {
      status: selectedEventQuery.isSuccess
        ? "success"
        : selectedEventQuery.isError
          ? "error"
          : "pending",
      eventId: openEventId,
      outcome: selectedEventQuery.data?.outcome,
    },
  });
  useEffect(() => {
    if (!selectedEventGone || !openEventId) return;
    deletedSelectionRef.current = {
      owner: sessionEmail,
      eventId: openEventId,
    };
    if (eventPopoverRef.current?.eventId === openEventId) {
      eventPopoverRef.current = null;
      eventPopoverEditableRef.current = false;
      setEventPopover(null);
    }
    setEditTarget((target) =>
      target?.mode === "edit" && target.event.id === openEventId
        ? null
        : target,
    );
    if (selectedEventId !== openEventId) return;
    if (
      location.pathname === "/event/create" &&
      backedOutCreateDraftEventIdRef.current === openEventId
    ) {
      const stored = readCreateDraft(sessionEmail);
      backedOutCreateDraftEventIdRef.current = null;
      if (stored.status === "ok" && stored.values) {
        const next = new URLSearchParams(searchParams);
        next.delete("eventId");
        next.delete("panel");
        setSearchParams(next, { replace: true });
        openDefaultCreateRef.current();
        return;
      }
    }
    updateUrl({ eventId: null });
  }, [
    selectedEventGone,
    openEventId,
    selectedEventId,
    sessionEmail,
    location.pathname,
    searchParams,
    setSearchParams,
  ]);
  const previousPaneHidesContextPanel = useRef(paneHidesContextPanel);
  useLayoutEffect(() => {
    const wasNarrow = previousPaneHidesContextPanel.current;
    previousPaneHidesContextPanel.current = paneHidesContextPanel;
    const selection = selectedEventAnchorRef.current;
    if (
      wasNarrow === paneHidesContextPanel ||
      onEventPage ||
      !selection ||
      selection.eventId !== selectedEvent?.id ||
      !selection.anchor.isConnected
    )
      return;
    if (paneHidesContextPanel && !eventPopoverRef.current) {
      eventPopoverRef.current = selection;
      eventPopoverEditableRef.current = editTarget?.mode === "edit";
      setEventPopover(selection);
      setMobilePanelOpen(false);
    } else if (
      !eventPanelFloats &&
      eventPopoverRef.current?.eventId === selection.eventId
    ) {
      eventPopoverRef.current = null;
      eventPopoverEditableRef.current = false;
      setEventPopover(null);
    }
  }, [
    paneHidesContextPanel,
    onEventPage,
    selectedEvent,
    editTarget,
    eventPanelFloats,
  ]);

  const pendingRailEvent =
    pendingLocation &&
    pendingCalendarHrefRef.current ===
      `${pendingLocation.pathname}${pendingLocation.search}`
      ? events.find(
          (event) =>
            pendingLocation.pathname ===
              `/event/${encodeURIComponent(event.id)}` &&
            !pendingDeleteEventIds.has(event.id) &&
            !canEditCalendarEvent(event, calendars),
        )
      : undefined;
  const railSelectedEvent = pendingRailEvent ?? selectedEvent;
  const contextPanelEvent =
    railSelectedEvent ??
    (mobileSidebar || eventPopover || selectedEventId
      ? undefined
      : upcomingEvent);
  // The rail's event search is the calendar list's, so a selected event (or an open editor) takes
  // the rail over and the field goes with the list. The search results view keeps it.
  const railShowsSelectedEvent =
    location.pathname !== "/search" &&
    Boolean(railSelectedEvent ?? selectedEventId ?? editTarget);
  // A hold is not a provider event, so the rail gives it its own panel instead of the event
  // details; a floating popover keeps the rail as it is.
  const selectedHoldEvent =
    railSelectedEvent?.holdGroupId && !eventPopover
      ? railSelectedEvent
      : undefined;
  const popoverEvent =
    eventPopover && !pendingDeleteEventIds.has(eventPopover.eventId)
      ? (events.find((event) => event.id === eventPopover.eventId) ??
        (editTarget?.mode === "edit" &&
        editTarget.event.id === eventPopover.eventId
          ? editTarget.event
          : undefined))
      : undefined;
  const resolvedParticipantEvent = useEventParticipantNames({
    event: popoverEvent ?? contextPanelEvent,
    windowEvents: events,
    self: {
      email: sessionEmail,
      name: session.session?.name ?? null,
      image: profileImageUrl,
    },
  });
  const resolvedEditorEvent = useEventParticipantNames({
    event: editTarget?.mode === "edit" ? editTarget.event : undefined,
    windowEvents: events,
    self: {
      email: sessionEmail,
      name: session.session?.name ?? null,
      image: profileImageUrl,
    },
  });
  const resolvedContextPanelEvent = eventPopover
    ? contextPanelEvent
    : resolvedParticipantEvent;
  const seriesRuleEvent =
    popoverEvent ??
    (editTarget?.mode === "edit" ? editTarget.event : undefined) ??
    selectedEvent;
  const popoverSeriesQuery = useActionQuery(
    "get-event-series",
    { eventId: seriesRuleEvent?.id ?? "" },
    {
      enabled:
        isAuthenticated &&
        seriesRuleEvent?.provider === "google_calendar" &&
        Boolean(seriesRuleEvent.recurringEventId) &&
        !seriesRuleEvent.recurrence?.length,
      queryKeyScope: [sessionEmail],
      staleTime: CALENDAR_EVENT_WINDOW_STALE_MS,
    },
  );
  const adjacentInstanceEvent = popoverEvent ?? resolvedContextPanelEvent;
  const adjacentInstanceEnabled =
    isAuthenticated &&
    adjacentInstanceEvent?.provider === "google_calendar" &&
    Boolean(adjacentInstanceEvent.recurringEventId);
  const popoverInstanceBefore = useActionQuery(
    "get-adjacent-event-instance",
    { eventId: adjacentInstanceEvent?.id ?? "", direction: "before" },
    {
      enabled: adjacentInstanceEnabled,
      queryKeyScope: [sessionEmail],
      staleTime: CALENDAR_EVENT_WINDOW_STALE_MS,
    },
  );
  const popoverInstanceAfter = useActionQuery(
    "get-adjacent-event-instance",
    { eventId: adjacentInstanceEvent?.id ?? "", direction: "after" },
    {
      enabled: adjacentInstanceEnabled,
      queryKeyScope: [sessionEmail],
      staleTime: CALENDAR_EVENT_WINDOW_STALE_MS,
    },
  );
  const popoverSeriesRecurrence = popoverSeriesQuery.data?.recurrence;
  const contextPanelEventWithSeries = useMemo(() => {
    if (!resolvedContextPanelEvent?.recurringEventId) {
      return resolvedContextPanelEvent;
    }
    if (resolvedContextPanelEvent.recurrence?.length) {
      return resolvedContextPanelEvent;
    }
    if (!popoverSeriesRecurrence?.length) return resolvedContextPanelEvent;
    return {
      ...resolvedContextPanelEvent,
      recurrence: popoverSeriesRecurrence,
    };
  }, [resolvedContextPanelEvent, popoverSeriesRecurrence]);
  const editorSeriesRecurrence = (target: NonNullable<EditTarget>) =>
    target.mode === "edit" &&
    target.event.id === seriesRuleEvent?.id &&
    target.event.provider === "google_calendar" &&
    target.event.recurringEventId &&
    !target.event.recurrence?.length
      ? {
          pending: popoverSeriesQuery.isPending && !popoverSeriesQuery.isError,
          lines: popoverSeriesRecurrence ?? null,
        }
      : undefined;
  const popoverDetailsEvent = useMemo(() => {
    if (!popoverEvent) return undefined;
    const named = resolvedParticipantEvent ?? popoverEvent;
    return popoverSeriesRecurrence?.length
      ? { ...named, recurrence: popoverSeriesRecurrence }
      : named;
  }, [popoverEvent, resolvedParticipantEvent, popoverSeriesRecurrence]);
  const seriesNavigationEvent = eventPopover
    ? popoverDetailsEvent
    : contextPanelEventWithSeries;
  const seriesNavigationEnabled =
    isAuthenticated &&
    seriesNavigationEvent?.provider === "google_calendar" &&
    Boolean(seriesNavigationEvent.recurrence?.length);
  const eventPopoverAnchorRef = useCalendarEventPopoverAnchor({
    eventPopover,
    eventPopoverRef,
    setEventPopover,
    popoverEvent,
    pendingDeleteEventId: pendingDeleteEventIds.size
      ? [...pendingDeleteEventIds][0]!
      : null,
    selectedEventId,
  });
  const popoverCanEditEvent =
    popoverEvent !== undefined && canEditCalendarEvent(popoverEvent, calendars);
  useEffect(() => {
    if (
      !popoverEvent ||
      !popoverCanEditEvent ||
      eventPopoverEditableRef.current ||
      editTarget ||
      eventPopoverRef.current?.eventId !== popoverEvent.id
    )
      return;
    eventPopoverEditableRef.current = true;
    setEditTarget({ mode: "edit", event: popoverEvent });
  }, [popoverEvent, popoverCanEditEvent, editTarget]);
  const commitPopoverTitle = async (eventId: string) => {
    if (eventPopoverRef.current?.eventId !== eventId) return undefined;
    return popoverTitleFieldRef.current?.commit();
  };
  const {
    searchQueryText,
    searchEvents,
    searchHasMore,
    searchLimitReached,
    searchIncomplete,
    searchLoadingMore,
    searchLoading,
    searchError,
    loadMoreSearchResults,
    retrySearch,
  } = useDirectionalCalendarSearch(
    inputText.trim().length > 0 && inputText !== searchText
      ? inputText
      : queryForResults,
    searchRefreshKey,
    sessionEmail,
  );

  const refreshCalendar = () => refreshCalendarEventWindows(queryClient);
  const maintenanceMessage = t("calendarStudio.maintenanceMessage");
  const showMutationError = (error: unknown) => {
    if (isCalendarMaintenanceError(error)) {
      calendarMaintenanceStore.enterMaintenance();
    }
    setMutationError(
      calendarEventWriteErrorMessage(error, t) ??
        t("calendarStudio.changeFailed"),
    );
  };
  const refreshMutation = {
    onMutate: () => invalidateCalendarEventWindows(queryClient),
    onSuccess: () => {
      setSearchRefreshKey((key) => key + 1);
      setMutationError(null);
      void refreshCalendar();
    },
    onError: (error: unknown) => {
      showMutationError(error);
      void refreshCalendar();
    },
  };
  // A `503` from any calendar read is the same service-maintenance signal as a
  // failing write, so every action observer feeds the same store.
  useEffect(() => {
    const errors = [
      eventQuery.error,
      upcomingMeetingQuery.error,
      selectedEventQuery.error,
      conferencingSettingsQuery.error,
      calendarViewSettingsQuery.error,
    ];
    if (errors.some(isCalendarMaintenanceError)) {
      calendarMaintenanceStore.enterMaintenance();
    }
  }, [
    eventQuery.error,
    upcomingMeetingQuery.error,
    selectedEventQuery.error,
    conferencingSettingsQuery.error,
    calendarViewSettingsQuery.error,
  ]);
  const onEventMutationSuccess = (
    data: unknown,
    input: ManageEventInput,
    context: unknown,
  ) => {
    const owner =
      context && typeof context === "object" && "owner" in context
        ? context.owner
        : null;
    if (typeof owner !== "string" || owner !== sessionEmail) return;
    calendarSaveIndicatorStore.flash();
    const snapshots =
      context &&
      typeof context === "object" &&
      "snapshots" in context &&
      Array.isArray(context.snapshots)
        ? (context.snapshots as WindowSnapshot[])
        : [];
    let deletedOneEvent = false;
    let confirmedEventForRead: CalendarEvent | null = null;
    if (input.operation === "delete") {
      const truncated = confirmedTruncatedCalendarSeries(data);
      const deletedSeries = confirmedDeletedCalendarSeries(data);
      deletedOneEvent = !truncated && !deletedSeries && !input.recurrenceScope;
      const tombstonedIds = collectDeletedSeriesEventIds(
        queryClient,
        owner,
        input.eventId,
        deletedSeries,
        truncated,
      );
      recordDeletedEventTombstones(owner, tombstonedIds);
      if (truncated)
        truncateConfirmedCalendarEventWindows(
          queryClient,
          owner,
          input.eventId,
          truncated,
        );
      else
        deleteConfirmedCalendarEventWindows(
          queryClient,
          owner,
          input.eventId,
          deletedSeries,
        );
    } else if (
      // Every confirmed write goes into every cached window, not only time moves: the grid
      // repaints from the wide window on the next load, and a description-only edit left out of
      // it reopened with the old text, which the editor's next save then wrote back.
      !(input.operation === "update" && input.recurrenceScope) &&
      data &&
      typeof data === "object"
    ) {
      const confirmedEvent = data as CalendarEvent;
      if (
        typeof confirmedEvent.id === "string" &&
        confirmedEvent.id.length > 0
      ) {
        clearDeletedEventTombstones(owner, [confirmedEvent.id]);
      }
      const pendingCreateId =
        context && typeof context === "object" && "pendingCreateId" in context
          ? context.pendingCreateId
          : null;
      if (
        input.operation === "create" &&
        typeof pendingCreateId === "string" &&
        pendingCreateId !== confirmedEvent.id
      )
        deleteConfirmedCalendarEventWindows(
          queryClient,
          owner,
          pendingCreateId,
        );
      if (input.operation === "create" && typeof pendingCreateId === "string")
        setPendingPhoneCreate((current) =>
          current?.eventId === pendingCreateId
            ? { ...current, eventId: confirmedEvent.id, confirmed: true }
            : current,
        );
      if (
        input.operation === "update" &&
        typeof confirmedEvent.id === "string" &&
        confirmedEvent.id.length > 0 &&
        confirmedEvent.id !== input.eventId
      ) {
        deleteConfirmedCalendarEventWindows(queryClient, owner, input.eventId);
      }
      const openedEvent = snapshotEvent(snapshots, input.eventId);
      const currentEvent =
        input.operation === "update"
          ? queryClient
              .getQueryData<CalendarPayload>([
                "action",
                "list-events",
                eventReadRange,
                owner,
              ])
              ?.events.find((event) => event.id === input.eventId)
          : undefined;
      const titleOnlyUpdate =
        input.operation === "update" &&
        input.title !== undefined &&
        !input.recurrenceScope &&
        Object.keys(input).every((key) =>
          [
            "operation",
            "eventId",
            "title",
            "expectedTitles",
            "sendUpdates",
          ].includes(key),
        );
      const optimisticTitleEvent =
        titleOnlyUpdate && openedEvent
          ? {
              ...openedEvent,
              title: input.title,
              ...(input.title === ""
                ? { titleMissing: true }
                : openedEvent.titleMissing === true
                  ? { titleMissing: false }
                  : {}),
            }
          : undefined;
      const cacheMatchesOptimisticTitle =
        optimisticTitleEvent !== undefined &&
        currentEvent !== undefined &&
        confirmedEvent.id === input.eventId &&
        confirmedEvent.title === input.title &&
        JSON.stringify(currentEvent) === JSON.stringify(optimisticTitleEvent);
      const confirmedEventForWindow = cacheMatchesOptimisticTitle
        ? { ...currentEvent, ...confirmedEvent }
        : confirmedEvent;
      const eventChangedWhilePending =
        openedEvent &&
        currentEvent &&
        JSON.stringify(currentEvent) !== JSON.stringify(openedEvent) &&
        JSON.stringify(currentEvent) !== JSON.stringify(confirmedEvent) &&
        !cacheMatchesOptimisticTitle;
      if (!eventChangedWhilePending) {
        upsertCalendarEventWindows(
          queryClient,
          owner,
          confirmedEventForWindow,
          primaryTimeZoneId,
        );
        confirmedEventForRead = confirmedEventForWindow;
      }
    }
    if (input.operation === "update" && input.selfResponseStatus) {
      const responseStatus = input.selfResponseStatus;
      queryClient.setQueriesData<CalendarPayload>(
        { queryKey: ["action", "list-events"] },
        (current) =>
          current
            ? {
                ...current,
                events: current.events.map((event) => {
                  const sameSeries =
                    input.responseScope === "all" &&
                    event.calendarId ===
                      (data as CalendarEvent | undefined)?.calendarId &&
                    (event.recurringEventId ?? event.id) ===
                      ((data as CalendarEvent | undefined)?.recurringEventId ??
                        input.eventId);
                  if (event.id !== input.eventId && !sameSeries) return event;
                  return {
                    ...event,
                    responseStatus,
                    ...(event.attendees
                      ? {
                          attendees: event.attendees.map((attendee) =>
                            attendee.self
                              ? { ...attendee, responseStatus }
                              : attendee,
                          ),
                        }
                      : {}),
                  };
                }),
              }
            : current,
      );
      invalidatePersistedCalendarEventWindowsAfterWrite();
      setMutationError(null);
      return;
    }
    invalidatePersistedCalendarEventWindowsAfterWrite();
    setMutationError(null);
    if (document.visibilityState !== "visible") return;
    // Series writes must still read: the provider expands and re-ids their occurrences.
    const confirmed =
      confirmedEventForRead ??
      (data && typeof data === "object" ? (data as CalendarEvent) : null);
    if (
      input.operation === "delete"
        ? deletedOneEvent &&
          confirmedDeletionPaintedInWindow(
            queryClient,
            owner,
            eventReadRange,
            input.eventId,
          )
        : confirmed !== null &&
          !input.recurrence &&
          (input.operation === "create" || !input.recurrenceScope) &&
          confirmedEditPaintedInWindow(
            queryClient,
            owner,
            eventReadRange,
            input.operation === "create" ? confirmed.id : input.eventId,
            confirmed,
          )
    )
      return;
    markOtherCalendarEventWindowsIncomplete(queryClient, owner, range);
    setConfirmedReadWindow({ owner, ...range });
    void invalidateForegroundActionQueries(
      queryClient,
      {
        queryKey: ["action", "list-events", range, owner],
        exact: true,
        refetchType: "all",
      },
      true,
      { cancelRefetch: false },
    );
  };
  const optimisticallyDeleteEvents = (
    owner: string,
    eventIds: readonly string[],
    recurrenceScope?: "all" | "following",
  ): string[] => {
    const tombstoned = new Set<string>();
    for (const eventId of eventIds) {
      const { deletedSeries, truncatedSeries } =
        resolveOptimisticSeriesDeleteScope(
          queryClient,
          owner,
          eventId,
          recurrenceScope,
        );
      for (const id of collectDeletedSeriesEventIds(
        queryClient,
        owner,
        eventId,
        deletedSeries,
        truncatedSeries,
      ))
        tombstoned.add(id);
      if (truncatedSeries)
        truncateConfirmedCalendarEventWindows(
          queryClient,
          owner,
          eventId,
          truncatedSeries,
        );
      else
        deleteConfirmedCalendarEventWindows(
          queryClient,
          owner,
          eventId,
          deletedSeries,
        );
    }
    const ids = [...tombstoned];
    recordDeletedEventTombstones(owner, ids);
    return ids;
  };
  const eventMutationOptions = {
    maintenanceMessage,
    skipActionQueryInvalidation: true,
    timeoutMs: CALENDAR_PROVIDER_WRITE_TIMEOUT_MS,
    onMutate: async (input: ManageEventInput) => {
      trackEventWritePending(input, 1);
      const pendingCreateId =
        input.operation === "create" && sessionEmail
          ? ((input.eventId !== undefined
              ? appEventIdForClientId(input.calendarId, input.eventId)
              : null) ??
            (input.clientMutationId !== undefined
              ? await localEventIdForClientMutation(
                  sessionEmail,
                  input.clientMutationId,
                )
              : `pending-create:${crypto.randomUUID()}`))
          : null;
      if (input.operation === "create" && sessionEmail && pendingCreateId) {
        if (
          mobileSidebar &&
          editTarget?.mode === "create" &&
          input.clientMutationId !== undefined &&
          input.clientMutationId ===
            draftClientMutationId(editTarget, () => crypto.randomUUID())
        ) {
          setPendingPhoneCreate({
            target: editTarget,
            owner: sessionEmail,
            eventId: pendingCreateId,
          });
        }
        paintPendingCreatedEvent(
          queryClient,
          sessionEmail,
          input,
          pendingCreateId,
          primaryTimeZoneId,
        );
      }
      const snapshots = captureWindowSnapshots(queryClient);
      if (
        input.operation === "update" &&
        input.title !== undefined &&
        input.eventId &&
        !input.recurrenceScope &&
        sessionEmail
      ) {
        queryClient.setQueriesData<CalendarPayload>(
          {
            queryKey: ["action", "list-events"],
            predicate: (query) => query.queryKey[3] === sessionEmail,
          },
          (current) =>
            current
              ? {
                  ...current,
                  events: current.events.map((event) =>
                    event.id === input.eventId
                      ? {
                          ...event,
                          title: input.title ?? "",
                          ...(input.title === ""
                            ? { titleMissing: true }
                            : event.titleMissing === true
                              ? { titleMissing: false }
                              : {}),
                        }
                      : event,
                  ),
                }
              : current,
        );
      }
      const tombstonedIds =
        input.operation === "delete" && sessionEmail && input.eventId
          ? optimisticallyDeleteEvents(
              sessionEmail,
              [input.eventId],
              input.recurrenceScope,
            )
          : [];
      return {
        owner: sessionEmail,
        snapshots,
        tombstonedIds,
        pendingCreateId,
      };
    },
    onError: (error: unknown, input: ManageEventInput, context: unknown) => {
      if (isProviderWritePendingError(error)) return;
      if (
        input.operation === "create" &&
        input.eventId !== undefined &&
        appEventIdForClientId(input.calendarId, input.eventId) !== null &&
        isUncertainWriteError(error)
      )
        return;
      const mutationContext = context as
        | {
            owner?: string | null;
            snapshots?: WindowSnapshot[];
            tombstonedIds?: string[];
            pendingCreateId?: string | null;
          }
        | undefined;
      if (
        input.operation === "delete" &&
        typeof mutationContext?.owner === "string"
      ) {
        const idsToClear = mutationContext.tombstonedIds?.length
          ? mutationContext.tombstonedIds
          : input.eventId
            ? [input.eventId]
            : [];
        if (idsToClear.length > 0)
          clearDeletedEventTombstones(mutationContext.owner, idsToClear);
      }
      const snapshots = mutationContext?.snapshots;
      const rollbackEventIds =
        input.operation === "create"
          ? [mutationContext?.pendingCreateId]
          : [input.eventId];
      restoreWindowEventSnapshots(
        queryClient,
        snapshots ?? [],
        rollbackEventIds.filter(
          (id): id is string => typeof id === "string" && id.length > 0,
        ),
      );
      if (
        input.operation === "create" &&
        typeof mutationContext?.owner === "string" &&
        typeof mutationContext.pendingCreateId === "string"
      )
        deleteConfirmedCalendarEventWindows(
          queryClient,
          mutationContext.owner,
          mutationContext.pendingCreateId,
        );
      if (
        input.operation === "create" &&
        typeof mutationContext?.pendingCreateId === "string"
      )
        setPendingPhoneCreate((current) =>
          current?.eventId === mutationContext.pendingCreateId ? null : current,
        );
      const guestEvent =
        input.operation === "update"
          ? snapshotEvent(snapshots, input.eventId)
          : null;
      if (isGuestEditRefusal(guestEvent, error)) {
        setGuestEditFailedEvent(guestEvent);
        return;
      }
      if (isCalendarEventTitleConflict(error)) {
        invalidatePersistedCalendarEventWindows();
        void refreshCalendar();
        void selectedEventQuery.refetch();
      }
      showMutationError(error);
    },
    onSuccess: onEventMutationSuccess,
    onSettled: (_data: unknown, _error: unknown, input: ManageEventInput) =>
      trackEventWritePending(input, -1),
  };
  useEffect(() => {
    const onProgress = (event: Event) => {
      const progress = (event as CustomEvent<CalendarProviderWriteProgress>)
        .detail;
      const id = "provider-write:" + progress.id;
      if (progress.status === "completed")
        sonnerToast.success(t("providerWrites.completed"), { id });
      else if (progress.status === "failed" || progress.status === "uncertain")
        sonnerToast.error(t("providerWrites.uncertain"), { id });
      else if (progress.stoppedWaiting)
        sonnerToast(t("providerWrites.queued"), {
          id,
          duration: Number.POSITIVE_INFINITY,
          closeButton: true,
          action: {
            label: t("calendarStudio.retry"),
            onClick: () => {
              void refreshCalendarEventWindows(queryClient);
            },
          },
        });
      else sonnerToast.loading(t("providerWrites.queued"), { id });
    };
    window.addEventListener(CALENDAR_PROVIDER_WRITE_PROGRESS, onProgress);
    return () =>
      window.removeEventListener(CALENDAR_PROVIDER_WRITE_PROGRESS, onProgress);
  }, [t, queryClient]);
  const eventWriteQueueRef = useRef<CalendarEventWriteQueue | null>(null);
  const getEventWriteQueue = () => {
    if (!eventWriteQueueRef.current) {
      eventWriteQueueRef.current = createCalendarEventWriteQueue();
    }
    return eventWriteQueueRef.current;
  };
  useEffect(
    () =>
      registerSignOutCleanup(async () => {
        const title = eventPopoverRef.current
          ? await popoverTitleFieldRef.current?.commit()
          : undefined;
        if (title === null || !(await editorBeforeCloseRef.current()))
          throw new Error("Pending calendar edit could not be saved");
        await getEventWriteQueue().idle();
      }),
    [],
  );
  const ownEventTitlesRef = useRef<ReturnType<
    typeof createOwnEventTitleHistory
  > | null>(null);
  const withOwnEventTitles = (input: ManageEventInput) => {
    ownEventTitlesRef.current ??= createOwnEventTitleHistory(
      EVENT_TITLE_EXPECTATION_LIMIT,
    );
    return ownEventTitlesRef.current(input);
  };
  const eventMutation = useCalendarActionMutation<unknown, ManageEventInput>(
    "manage-event",
    eventMutationOptions,
  );
  const draftApprovalMutation = useCalendarActionMutation<
    {
      results?: Array<{
        ok: boolean;
        message?: string;
        result?: {
          results?: Array<{ ok: boolean; error?: { message?: string } }>;
        };
      }>;
    },
    CalendarDraftReviewRef & { discard?: boolean }
  >("confirm-calendar-draft");
  const failedSaveRetriesRef = useRef<ReturnType<
    typeof createCalendarFailedSaveRetries
  > | null>(null);
  const getFailedSaveRetries = () => {
    failedSaveRetriesRef.current ??= createCalendarFailedSaveRetries(
      (toastId) => sonnerToast.dismiss(toastId),
    );
    return failedSaveRetriesRef.current;
  };
  useEffect(
    () => () => failedSaveRetriesRef.current?.withdrawAll(),
    [sessionEmail],
  );
  const mutateEventSerialized = (input: ManageEventInput) => {
    const write = withOwnEventTitles(input);
    const writeKey =
      write.operation === "create"
        ? (write.eventId ?? write.clientMutationId)
        : write.eventId;
    if (writeKey) getFailedSaveRetries().noteWrite(writeKey);
    return getEventWriteQueue().enqueue(
      write.eventId ? [write.eventId] : [],
      () => eventMutation.mutateAsync(write),
    );
  };
  // One write for a multi-selection: partial failure comes back per event, so a rollback of the
  // whole window on a per-event failure would resurrect the events that did delete.
  const onBatchDeleteSuccess = (
    data: BatchDeleteResult,
    input: BatchDeleteInput,
    context: unknown,
  ) => {
    const mutationContext = context as
      | { owner?: string | null; snapshots?: WindowSnapshot[] }
      | undefined;
    const owner = mutationContext?.owner ?? null;
    if (typeof owner !== "string" || owner !== sessionEmail) return;
    const failed = data.results.filter((entry) => !entry.ok);
    if (failed.length > 0) {
      clearDeletedEventTombstones(
        owner,
        failed.map((entry) => entry.eventId),
      );
      for (const entry of failed) {
        const restored = snapshotEvent(
          mutationContext?.snapshots,
          entry.eventId,
        );
        if (restored) {
          upsertCalendarEventWindows(
            queryClient,
            owner,
            restored,
            primaryTimeZoneId,
          );
        }
      }
    }
    const confirmed = data.results.filter((entry) => entry.ok);
    if (!confirmed.length) return;
    calendarSaveIndicatorStore.flash();
    let paintedAll = !input.recurrenceScope;
    for (const entry of confirmed) {
      const truncated = confirmedTruncatedCalendarSeries(entry);
      const deletedSeries = confirmedDeletedCalendarSeries(entry);
      if (truncated || deletedSeries) paintedAll = false;
      const tombstonedIds = collectDeletedSeriesEventIds(
        queryClient,
        owner,
        entry.eventId,
        deletedSeries,
        truncated,
      );
      recordDeletedEventTombstones(owner, tombstonedIds);
      if (truncated)
        truncateConfirmedCalendarEventWindows(
          queryClient,
          owner,
          entry.eventId,
          truncated,
        );
      else
        deleteConfirmedCalendarEventWindows(
          queryClient,
          owner,
          entry.eventId,
          deletedSeries,
        );
    }
    invalidatePersistedCalendarEventWindowsAfterWrite();
    setMutationError(null);
    if (document.visibilityState !== "visible") return;
    if (
      paintedAll &&
      confirmed.every((entry) =>
        confirmedDeletionPaintedInWindow(
          queryClient,
          owner,
          eventReadRange,
          entry.eventId,
        ),
      )
    )
      return;
    markOtherCalendarEventWindowsIncomplete(queryClient, owner, range);
    setConfirmedReadWindow({ owner, ...range });
    void invalidateForegroundActionQueries(
      queryClient,
      {
        queryKey: ["action", "list-events", range, owner],
        exact: true,
        refetchType: "all",
      },
      true,
      { cancelRefetch: false },
    );
  };
  const eventBatchDeleteMutation = useCalendarActionMutation<
    BatchDeleteResult,
    BatchDeleteInput
  >("manage-event", {
    maintenanceMessage,
    skipActionQueryInvalidation: true,
    onMutate: async (input: BatchDeleteInput) => {
      const snapshots = captureWindowSnapshots(queryClient);
      const tombstonedIds =
        sessionEmail && input.eventIds.length > 0
          ? optimisticallyDeleteEvents(
              sessionEmail,
              input.eventIds,
              input.recurrenceScope,
            )
          : [];
      return {
        owner: sessionEmail,
        snapshots,
        tombstonedIds,
      };
    },
    onSuccess: onBatchDeleteSuccess,
    onError: (_error: unknown, input: BatchDeleteInput, context: unknown) => {
      const mutationContext = context as
        | {
            owner?: string | null;
            snapshots?: WindowSnapshot[];
            tombstonedIds?: string[];
          }
        | undefined;
      if (typeof mutationContext?.owner === "string") {
        const idsToClear = mutationContext.tombstonedIds?.length
          ? mutationContext.tombstonedIds
          : input.eventIds;
        if (idsToClear.length > 0)
          clearDeletedEventTombstones(mutationContext.owner, idsToClear);
      }
      if (mutationContext?.snapshots)
        restoreWindowSnapshots(queryClient, mutationContext.snapshots);
    },
  });
  // An uncertain create skipped onError's rollback, so the readback repaints from the provider
  // whether or not the event exists.
  const readBackCreatedEvent = async (eventId: string) => {
    const read = await callInteractiveAction<{
      outcome: "found" | "cancelled" | "not-found";
      event: CalendarEvent | null;
    }>("get-calendar-event", { eventId }, { method: "GET" });
    invalidatePersistedCalendarEventWindows();
    void refreshCalendar();
    if (read.outcome !== "found" && sessionEmail) {
      deleteConfirmedCalendarEventWindows(queryClient, sessionEmail, eventId);
      persistCalendarEventWindowsNow();
    }
    return read.outcome === "found" ? read.event : null;
  };
  const eventCopyMutation = useCalendarActionMutation<
    unknown,
    ManageEventInput
  >("manage-event", {
    ...eventMutationOptions,
    onMutate: async (input: ManageEventInput) => {
      trackEventWritePending(input, 1);
      return {
        owner: sessionEmail,
        snapshots: captureWindowSnapshots(queryClient),
      };
    },
    onError: (error: unknown, input: ManageEventInput, context: unknown) => {
      if (
        input.operation === "create" &&
        input.eventId !== undefined &&
        appEventIdForClientId(input.calendarId, input.eventId) !== null &&
        isUncertainWriteError(error)
      )
        return;
      const mutationContext = context as
        | {
            owner?: string | null;
            snapshots?: WindowSnapshot[];
            pendingCreateId?: string | null;
          }
        | undefined;
      const pendingCreateId = mutationContext?.pendingCreateId;
      if (typeof pendingCreateId === "string" && pendingCreateId.length > 0) {
        restoreWindowEventSnapshots(
          queryClient,
          mutationContext?.snapshots ?? [],
          [pendingCreateId],
        );
        if (typeof mutationContext?.owner === "string")
          deleteConfirmedCalendarEventWindows(
            queryClient,
            mutationContext.owner,
            pendingCreateId,
          );
      }
    },
  });
  const [pendingGuestInvite, setPendingGuestInvite] = useState<{
    event: CalendarEvent;
    email: string;
    actor: string;
  } | null>(null);
  const [guestInviteOpen, setGuestInviteOpen] = useState(false);
  const [guestInviteError, setGuestInviteError] = useState<string | null>(null);
  const [guestInviteResetKey, setGuestInviteResetKey] = useState(0);
  const [editorDiscardKey, setEditorDiscardKey] = useState(0);
  const guestInviteActor = useRef(sessionEmail);
  guestInviteActor.current = sessionEmail;
  useEffect(() => {
    setPendingGuestInvite(null);
    setGuestInviteOpen(false);
  }, [sessionEmail]);
  const guestInviteMutation = useCalendarActionMutation<
    CalendarEvent,
    { eventId: string; emails: string[]; sendUpdates: "all" | "externalOnly" }
  >("invite-event-participants", { ...refreshMutation, maintenanceMessage });
  const inviteEventParticipant = async (
    event: CalendarEvent,
    email: string,
  ) => {
    if (
      !sessionEmail ||
      guestInviteMutation.isPending ||
      !canInviteToCalendarEvent(event, calendars)
    )
      throw new Error("Event invitation permission changed.");
    setPendingGuestInvite({ event, email, actor: sessionEmail });
    setGuestInviteError(null);
    setGuestInviteOpen(true);
    return false as const;
  };
  const sendGuestInvitation = async (sendUpdates: "all" | "externalOnly") => {
    const pending = pendingGuestInvite;
    if (
      !pending ||
      pending.actor !== sessionEmail ||
      guestInviteMutation.isPending
    )
      return;
    setGuestInviteError(null);
    try {
      await guestInviteMutation.mutateAsync({
        eventId: pending.event.id,
        emails: [pending.email],
        sendUpdates,
      });
      if (guestInviteActor.current === pending.actor) {
        setPendingGuestInvite((current) =>
          current === pending ? null : current,
        );
        setGuestInviteOpen(false);
      }
    } catch (error) {
      if (guestInviteActor.current === pending.actor) {
        setGuestInviteError(
          calendarEventWriteErrorMessage(error, t) ??
            t("calendarStudio.changeFailed"),
        );
        setGuestInviteOpen(true);
      }
    }
  };
  const eventTitleMutation = useCalendarActionMutation<
    unknown,
    ManageEventInput
  >("manage-event", {
    ...eventMutationOptions,
    scope: { id: "calendar-event-title-updates" },
  });
  const mutateEventTitleSerialized = (input: ManageEventInput) => {
    const write = withOwnEventTitles(input);
    return getEventWriteQueue().enqueue(
      write.eventId ? [write.eventId] : [],
      () => eventTitleMutation.mutateAsync(write),
    );
  };
  const batchDeleteEventsSerialized = (input: BatchDeleteInput) =>
    getEventWriteQueue().enqueue(input.eventIds, () =>
      eventBatchDeleteMutation.mutateAsync(input),
    );
  const eventBlockMutation = useCalendarActionMutation<
    unknown,
    ManageEventBlockInput
  >("manage-event-block", { ...refreshMutation, maintenanceMessage });
  const visibilityMutation = useCalendarActionMutation<
    unknown,
    { updates: CalendarVisibilityUpdate[] }
  >("set-calendar-visibility", { maintenanceMessage });
  const visibilityOwnerRef = useRef(sessionEmail);
  const visibilityGenerationRef = useRef(0);
  const visibilityQueueRef = useRef<{
    owner: string;
    queue: VisibilityQueue;
    tail: Promise<void>;
  } | null>(null);
  useEffect(
    () =>
      observePendingVisibility(queryClient, () =>
        calendarStudioActiveRef.current ? visibilityQueueRef.current : null,
      ),
    [queryClient],
  );
  if (visibilityOwnerRef.current !== sessionEmail) {
    visibilityOwnerRef.current = sessionEmail;
    visibilityGenerationRef.current += 1;
    visibilityQueueRef.current = null;
  }
  useEffect(
    () => () => {
      visibilityGenerationRef.current += 1;
    },
    [],
  );
  const calendarMutation = useCalendarActionMutation<
    unknown,
    ManageCalendarInput
  >("manage-calendar", { ...refreshMutation, maintenanceMessage });
  // The controller owns the list's optimistic removal, its revert and both
  // toasts, so this mutation only re-reads the list after the write lands.
  const removeCalendarFromListMutation = useCalendarActionMutation<
    unknown,
    { calendarId: string }
  >("remove-calendar-from-list", {
    maintenanceMessage,
    onSuccess: () => {
      setMutationError(null);
      void refreshCalendar();
    },
  });
  const disconnectCalendarAccountMutation = useCalendarActionMutation<
    unknown,
    { connectionId: string }
  >("disconnect-calendar-account", {
    maintenanceMessage,
    onSuccess: () => {
      setMutationError(null);
      void googleConnectionQuery.refetch();
      void refreshCalendar();
    },
  });
  const calendarViewSettingsMutationRef =
    useRef<CalendarViewSettingsMutationHandle>(null);
  const conferencingSettingsMutation = useCalendarActionMutation<
    unknown,
    CalendarConferencingSettingsUpdate
  >("update-conferencing-settings");
  const userProfileMutation = useCalendarActionMutation<
    unknown,
    { name: string }
  >("update-user-profile");

  const { updateCalendarViewSettings, resolveTimeZoneChangePrompt } =
    useCalendarStudioSettingsController({
      sessionEmail,
      isAuthenticated,
      hasCalendarData,
      primaryCalendarTimeZoneId,
      calendarViewSettingsQuery,
      calendarViewSettings,
      calendarSettingsOwnerRef,
      calendarDaysPerPeriodSyncRef,
      calendarStudioActiveRef,
      calendarViewSettingsMutationRef,
      promptedSystemTimeZoneRef,
      resolvedSystemTimeZoneRef,
      recordedSystemTimeZoneRef,
      systemZonePromptMutationRef,
      defaultGridViewRef,
      mode,
      settingsLoadedForEmail,
      accountTimeZoneId,
      localTimeZoneId,
      isAppActive,
      systemContextRevision,
      timeZoneChangePrompt,
      setCalendarViewSettings,
      setLocalCollapsedAccountIds,
      setAccountTimeZoneId,
      setTemporaryTimeZoneId,
      setSettingsLoadedForEmail,
      setPendingMonthDateSelection,
      setTimeZoneChangePrompt,
      setMutationError,
      queryClient,
      t,
      navigateToSettings,
    });

  const calendarViewSettingsRef = useRef(calendarViewSettings);
  calendarViewSettingsRef.current = calendarViewSettings;
  const updateCalendarViewSettingsRef = useRef(updateCalendarViewSettings);
  updateCalendarViewSettingsRef.current = updateCalendarViewSettings;

  useEffect(() => {
    setRecentLocationsPersister((places) => {
      updateCalendarViewSettingsRef.current({ recentPlaces: places });
    });
    return () => setRecentLocationsPersister(null);
  }, []);

  const setCalendarTheme = useCallback(
    (next: string) => {
      if (!isCalendarInterfaceTheme(next)) return;
      setTheme(next);
      updateCalendarViewSettings({ interfaceTheme: next });
    },
    [setTheme, updateCalendarViewSettings],
  );

  // The interface theme in a persisted read predates the last local choice, so
  // only a read that landed after this mount may drive next-themes; a restored
  // value would overwrite the pre-paint theme from storage and flash.
  const setThemeRef = useRef(setTheme);
  setThemeRef.current = setTheme;
  const settledInterfaceTheme = calendarViewSettingsQuery.isFetchedAfterMount
    ? calendarViewSettingsQuery.data?.interfaceTheme
    : undefined;
  useEffect(() => {
    if (!isAuthenticated || !settledInterfaceTheme) return;
    setThemeRef.current(settledInterfaceTheme);
  }, [isAuthenticated, settledInterfaceTheme]);

  // Explain a flash that lands on a hidden weekend day, and offer a way back.
  // Without it the picked day never appears on screen and the flash is silent.
  useEffect(() => {
    const notice = calendarHiddenWeekendNotice(
      calendarFlashDateKey,
      hiddenWeekdays,
      () => calendarViewSettingsRef.current,
    );
    if (!notice) return;
    const { date } = notice;
    const format = (options: Intl.DateTimeFormatOptions) =>
      cachedDateTimeFormat(calendarPreferredLocale(), options).format(date);
    sonnerToast.info(t("calendarStudio.weekendsHiddenTitle"), {
      description: t("calendarStudio.weekendsHiddenMessage", {
        date: format({ month: "long", day: "numeric" }),
        day: format({ weekday: "long" }),
      }),
      action: {
        label: t("calendarStudio.showWeekends"),
        onClick: () => {
          // Read from the ref, so settings changed while the notice was open
          // are kept instead of being overwritten by the notice's snapshot.
          updateCalendarViewSettingsRef.current(notice.showWeekends());
          sonnerToast.info(t("calendarStudio.hideWeekends"), {
            description: t("calendarStudio.hideWeekendsMessage", {
              shortcut: calendarPlatformShortcutText(
                t("calendarStudio.weekendsShortcutHint"),
              ),
            }),
          });
        },
      },
    });
    // The weekday set only changes when its contents change, which the key
    // captures; the flash key is what moves when a new date is picked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarFlashDateKey, hiddenWeekdaysKey]);

  const inviteSuggestions = useInviteSuggestions({
    enabled: Boolean(sessionEmail) && !calendarViewSettings.dismissedInviteCard,
    ownerEmail: sessionEmail ?? "",
    ownEmails: [],
  });
  const checklistReopenRevisionRef = useRef(0);
  const checklistSave = useCalendarWelcomeChecklistSave(
    calendarSettingsOwnerRef.current,
    async (patch) => {
      const owner = calendarSettingsOwnerRef.current;
      const controller = calendarViewSettingsMutationRef.current;
      if (!controller || controller.ownerEmail !== owner.email)
        throw new CalendarSettingsWriteCancelledError();
      const reopenRevision = checklistReopenRevisionRef.current;
      const saved = await controller.mutateAsync(patch);
      if (
        !calendarStudioActiveRef.current ||
        calendarSettingsOwnerRef.current !== owner
      )
        throw new CalendarSettingsWriteCancelledError();
      setCalendarViewSettings((current) =>
        mergeSavedWelcomeChecklist(
          current,
          saved,
          checklistReopenRevisionRef.current !== reopenRevision,
        ),
      );
      void calendarViewSettingsQuery.refetch();
    },
  );

  const effectiveChecklist = effectiveWelcomeChecklist(
    calendarViewSettings,
    checklistSave.pending,
  );
  const [welcomeChecklistReopened, setWelcomeChecklistReopened] =
    useState(false);
  const welcomeChecklistReady =
    isAuthenticated &&
    Boolean(sessionEmail) &&
    hasCalendarData &&
    settingsLoadedForEmail === sessionEmail &&
    !viewSettingsPending;
  const welcomeChecklistDotVisible =
    isWelcomeChecklistOutstanding(
      effectiveChecklist.completedWelcomeChecklistIds,
    ) && !effectiveChecklist.dismissedWelcomeChecklist;

  const updateSidebarAwareSettings = (patch: Partial<CalendarViewSettings>) => {
    if (
      !(mobileSidebar || paneHidesSidebar) ||
      patch.sidebarVisible === undefined
    ) {
      updateCalendarViewSettings(patch);
      return;
    }
    const { sidebarVisible, ...otherSettings } = patch;
    if (mobileSidebar) setMobileSidebarVisible(sidebarVisible);
    else setPaneSidebarReveal(sidebarVisible);
    if (Object.keys(otherSettings).length)
      updateCalendarViewSettings(otherSettings);
  };
  const effectiveViewSettings = {
    ...calendarViewSettings,
    sidebarVisible: leftRailVisible,
  };

  const allDaySectionVisible = !calendarViewSettings.collapseAllDaySection;
  const setAllDaySectionVisible: Dispatch<SetStateAction<boolean>> = (
    value,
  ) => {
    const visible =
      typeof value === "function" ? value(allDaySectionVisible) : value;
    updateCalendarViewSettings({ collapseAllDaySection: !visible });
  };

  useEffect(() => {
    const tabId = getBrowserTabId();
    setBrowserTabId(tabId);
  }, []);

  const openAgentDraftRef = useRef<
    (request: CalendarAgentDraftRequest) => void
  >(() => {});
  // Stable identity: the navigation state is compared shallowly and rewritten on any change.
  const agentPendingChanges = useMemo(
    () =>
      buildPendingChangeStates([
        ...pendingRecurringMoves,
        ...pendingGuestMoves,
      ]),
    [pendingRecurringMoves, pendingGuestMoves],
  );
  const openAgentDraftReviewRef = useRef<
    (review: CalendarDraftReviewRef, view?: CalendarViewMode) => void
  >(() => undefined);
  const pendingDraftReviewRef = useRef<CalendarDraftReviewRef | null>(null);
  const closeAgentDraftsRef = useRef<(ids: string[]) => void>(() => undefined);

  useEffect(() => {
    // Initial date and view normalization must not replace a Settings or
    // Shortcuts navigation while its route data is still loading.
    if (settingsRouteActive || pendingDialogNavigation.current) return;
    if (resolvedLocation.fromPath) return;
    if (searchNavigationPendingRef.current) {
      if (location.pathname !== "/search") return;
      searchNavigationPendingRef.current = false;
    }
    const hasValidDate = parseDateKey(searchParams.get("date")) !== null;
    const currentView = searchParams.get("view");
    const hasValidView = isCalendarViewMode(currentView);
    if (
      !hasValidView &&
      (session.status === "loading" ||
        (sessionEmail &&
          settingsLoadedForEmail !== sessionEmail &&
          !calendarViewSettingsQuery.isError))
    )
      return;
    if (!hasValidDate && waitingForInitialDateZone) return;
    const awaitingEventDate =
      !hasValidDate && Boolean(pathEventId) && pathEventId !== "create";
    if (awaitingEventDate && hasValidView) return;
    if (!hasValidDate || !hasValidView) {
      const next = new URLSearchParams(searchParams);
      if (!hasValidDate && !awaitingEventDate)
        next.set("date", selectedDateKey);
      if (!hasValidView)
        next.set(
          "view",
          calendarOpeningView(calendarViewSettings.gridView, openingDays),
        );
      setSearchParams(next, {
        replace: true,
        state: shortcutsOpen
          ? location.state
          : hasValidDate && location.state?.forcePeriodStartDate === true
            ? { alignWeekDate: selectedDateKey }
            : null,
      });
    }
  }, [
    location.pathname,
    location.state,
    shortcutsOpen,
    searchParams,
    selectedDateKey,
    setSearchParams,
    settingsRouteActive,
    resolvedLocation.fromPath,
    session.status,
    sessionEmail,
    settingsLoadedForEmail,
    waitingForInitialDateZone,
    pathEventId,
    calendarViewSettings.gridView,
    openingDays,
    calendarViewSettingsQuery.isError,
  ]);

  const openDefaultCreateRef = useRef<() => void>(() => {});
  const captureEditorOpener = useEditorFocusReturn(
    Boolean(editTarget),
    Boolean(selectedEventId) || gridLoading,
  );
  const [createPending, setCreatePending] = useState(false);
  const [createPreview, setCreatePreview] = useState<{ title: string } | null>(
    null,
  );
  const [pendingAgentDraft, setPendingAgentDraft] =
    useState<CalendarAgentDraftRequest | null>(null);
  const copiedEventsRef = useRef<{
    events: CalendarEvent[];
    text: string;
  } | null>(null);
  const [copiedEventCount, setCopiedEventCount] = useState(0);
  const clipboardWriteSequenceRef = useRef(0);
  const clipboardOwnerRef = useRef(sessionEmail);
  if (clipboardOwnerRef.current !== sessionEmail) {
    clipboardOwnerRef.current = sessionEmail;
    copiedEventsRef.current = null;
    setCopiedEventCount(0);
    clipboardWriteSequenceRef.current += 1;
  }
  const requestSelectionDeleteRef = useRef<
    (events: CalendarEvent[], sendUpdates?: EventDeletionNotice) => void
  >(() => {});
  const commitPendingDeleteOnLeaveRef = useRef<() => void>(() => {});
  const undoLastPendingDeleteRef = useRef<(() => boolean) | null>(null);
  const undoLastAutosavedCreateRef = useRef<() => boolean>(() => false);
  const openedEventTitleRef = useRef<{
    eventId: string;
    title: string;
  } | null>(null);
  const lastCommittedTitleUndoRef = useRef<ReturnType<
    typeof committedTitleUndo
  > | null>(null);
  useEffect(() => {
    if (editTarget?.mode === "edit") {
      if (openedEventTitleRef.current?.eventId !== editTarget.event.id) {
        openedEventTitleRef.current = {
          eventId: editTarget.event.id,
          title: editTarget.event.title,
        };
      }
      return;
    }
    if (!editTarget) openedEventTitleRef.current = null;
  }, [editTarget]);
  useEffect(() => {
    const onPageHide = () => commitPendingDeleteOnLeaveRef.current();
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, []);
  useEffect(() => {
    const onNewEvent = () => openDefaultCreateRef.current();
    const onSearch = () => openSearch();
    const onCommandMenu = openCommandMenu;
    const onOpenSettings = () => {
      if (activeTab === "agent") setSettingsAgentOpen(true);
      navigateToSettings();
    };
    const onOpenAgent = () => {
      void openAgentPanel();
    };
    const onOpenSettingsPage = (event: Event) => {
      event.preventDefault();
      if (activeTab === "agent") setSettingsAgentOpen(true);
      const page = (event as CustomEvent<{ page?: string }>).detail?.page;
      const sectionByPage: Partial<Record<string, CalendarSettingsSection>> = {
        "calendar-general": "general",
        "calendar-menu-bar": "menu-bar",
        "calendar-profile": "profile",
        "calendar-notifications": "notifications",
        "calendar-conferencing": "conferencing",
        "calendar-accounts": "calendar-account",
        "calendar-account": "calendar-account",
        "calendar-workspaces": "calendar-workspaces",
        "calendar-workspace": "calendar-workspace",
      };
      navigateToSettings(sectionByPage[page ?? ""] ?? "general");
    };
    window.addEventListener("calendar-studio:new-event", onNewEvent);
    window.addEventListener("calendar-studio:search", onSearch);
    window.addEventListener("calendar-studio:command-menu", onCommandMenu);
    window.addEventListener("agent-panel:open", onOpenAgent);
    window.addEventListener("agent-panel:open-settings", onOpenSettings);
    window.addEventListener(OPEN_SETTINGS_PAGE_EVENT, onOpenSettingsPage, true);
    return () => {
      window.removeEventListener("calendar-studio:new-event", onNewEvent);
      window.removeEventListener("calendar-studio:search", onSearch);
      window.removeEventListener("calendar-studio:command-menu", onCommandMenu);
      window.removeEventListener("agent-panel:open", onOpenAgent);
      window.removeEventListener("agent-panel:open-settings", onOpenSettings);
      window.removeEventListener(
        OPEN_SETTINGS_PAGE_EVENT,
        onOpenSettingsPage,
        true,
      );
    };
  }, [
    navigateToSettings,
    openSearch,
    selectedDate,
    activeTab,
    openAgentPanel,
    openCommandMenu,
  ]);

  const openMeetWith = () => {
    if (mode === "month") {
      showMonthViewRoadblockToast({
        message: monthViewRoadblockMessage("meetWith", t),
        onShowWeekView: () => updateUrl({ view: "week" }),
        translate: t,
      });
      return;
    }
    const focusMeetWith = () => {
      if (!leftRailVisible)
        updateSidebarAwareSettings({ sidebarVisible: true });
      document
        .querySelector<HTMLInputElement>(".calendar-sidebar-meet-with input")
        ?.focus();
      setMeetWithFocusRequest((request) => request + 1);
    };
    if (isSchedulingPanelOpen) {
      void confirmLeaveSchedulingDraft().then((leave) => {
        if (!leave) return;
        updateUrl({ panel: null, schedulingLinkId: null });
        focusMeetWith();
      });
      return;
    }
    focusMeetWith();
  };
  useEffect(() => {
    if (!meetWithFocusRequest || !leftRailVisible) return;
    const timer = window.setTimeout(() => {
      document
        .querySelector<HTMLInputElement>(".calendar-sidebar-meet-with input")
        ?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [meetWithFocusRequest, leftRailVisible]);
  const openMeetWithDraftRef = useRef<
    (attendees: CalendarEventAttendeeInput[]) => Promise<void>
  >(() => Promise.resolve());
  const appliedMeetWithRef = useRef<string | null>(null);
  useEffect(() => {
    const emails = [
      ...new Set(
        searchParams
          .getAll("meetWith")
          .map((email) => email.trim())
          .filter(Boolean),
      ),
    ];
    if (!emails.length) {
      appliedMeetWithRef.current = null;
      return;
    }
    if (!hasCalendarData || contactsPending) return;
    const next = new URLSearchParams(searchParams);
    next.delete("meetWith");
    setSearchParams(next, { replace: true });
    const appliedKey = emails
      .map((email) => email.toLowerCase())
      .sort()
      .join(",");
    if (appliedMeetWithRef.current === appliedKey) return;
    appliedMeetWithRef.current = appliedKey;
    if (!leftRailVisible) updateSidebarAwareSettings({ sidebarVisible: true });
    if (mode === "month") {
      showMonthViewRoadblockToast({
        message: monthViewRoadblockMessage("meetWith", t),
        onShowWeekView: () => updateUrl({ view: "week" }),
        translate: t,
      });
      return;
    }
    // Enter the participant flow with the address instead of only seeding the
    // search box, so the deep link does not need a second selection.
    void openMeetWithDraftRef.current(
      emails.map((email) => {
        const known = directoryPeople.find(
          (person) => person.email.toLowerCase() === email.toLowerCase(),
        );
        return known?.displayName
          ? { email, displayName: known.displayName }
          : { email };
      }),
    );
  }, [
    hasCalendarData,
    contactsPending,
    directoryPeople,
    leftRailVisible,
    mode,
    searchParams,
    setSearchParams,
    selectedDate,
    t,
  ]);
  // The `/feedback` deep link canonicalises to `/home?feedback=1`; deriving the
  // dialog's open state from the URL keeps it visible across the Home
  // canonicalisation that runs right after the boundary resolves.
  const feedbackDeepLink = searchParams.get("feedback") === "1";
  const setFeedbackOpenFromUser = useCallback(
    (open: boolean) => {
      setFeedbackOpen(open);
      if (!open && feedbackDeepLink) {
        const next = new URLSearchParams(searchParams);
        next.delete("feedback");
        setSearchParams(next, { replace: true });
      }
    },
    [feedbackDeepLink, searchParams, setSearchParams],
  );

  const applyHoldDeletePlan = (plan: ReturnType<typeof holdDeletePlan>) => {
    setGroupSelection(null);
    updateUrl({ eventId: null });
    void Promise.all([
      ...plan.updates.map((update) => updateHoldGroup(update)),
      ...plan.deletes.map((id) => removeHoldGroup(id)),
    ]).catch((error: unknown) => {
      const message =
        actionErrorMessage(error) ?? t("calendarStudio.changeFailed");
      setMutationError(message);
      sonnerToast.error(message);
    });
  };
  const deleteHolds = (holds: CalendarEvent[]) =>
    applyHoldDeletePlan(holdDeletePlan(holds, holdGroups));
  const undoLastCommittedTitleEdit = (): boolean => {
    const undo = lastCommittedTitleUndoRef.current;
    if (!undo) return false;
    const activeElement = document.activeElement;
    if (
      activeElement instanceof HTMLInputElement &&
      activeElement.classList.contains("calendar-event-editor-title") &&
      activeElement.value !== undo.savedTitle
    )
      return false;
    lastCommittedTitleUndoRef.current = null;
    setMutationError(null);
    void mutateEventSerialized({
      operation: "update",
      eventId: undo.eventId,
      title: undo.title,
      ...(undo.recurrenceScope
        ? { recurrenceScope: undo.recurrenceScope }
        : {}),
    })
      .then(() => sonnerToast(t("calendarStudio.eventUpdated")))
      .catch((error: unknown) =>
        setMutationError(
          actionErrorMessage(error) ?? t("calendarStudio.changeFailed"),
        ),
      );
    return true;
  };
  useCalendarKeyboardController(
    () => ({
      activeTab,
      editTarget,
      eventPopover,
      mode,
      selectedDate,
      primaryTimeZoneId,
      selectedEventId,
      popoverEvent,
      calendars,
      commandOpen:
        typeof document !== "undefined" &&
        document.querySelector(
          ".calendar-command-menu[role='dialog'][data-state='open']",
        ) !== null,
      shortcutsOpen,
      addCalendarAccountOpen,
      addWorkspaceOpen,
      datePickerOpen,
      saveGuestsOpen,
      timeZoneChangePrompt,
      toggleTheme: () =>
        setCalendarTheme(resolvedTheme === "dark" ? "light" : "dark"),
      openSearch,
      escapeSearch: location.pathname === "/search" ? exitSearch : undefined,
      closeMobilePanel: () => {
        setMobilePanelOpen(false);
        setPaneContextPanelReveal(false);
      },
      openMeetWith,
      navigateEvent: (direction) => {
        if (groupSelection && groupSelection.length > 1) return;
        const now = new Date();
        const today = dateKeyAtTimeZone(now, primaryTimeZoneId);
        const anchors = Array.from(
          document.querySelectorAll<HTMLElement>(
            ".calendar-event[data-event-id], .calendar-month-event[data-event-id]",
          ),
        ).filter((element) => element.getClientRects().length > 0);
        const layoutOrder = Object.fromEntries(
          anchors.map((element) => [
            element.dataset.eventId!,
            element.getBoundingClientRect().x,
          ]),
        );
        const target = adjacentVisibleEvent({
          events: visibleEvents,
          selectedIds:
            groupSelection ??
            (eventPopover?.eventId || selectedEventId
              ? [eventPopover?.eventId ?? selectedEventId!]
              : []),
          direction,
          layoutOrder,
          showWeekends: calendarViewSettings.showWeekends,
          periodLength: visibleDateRange.length,
          displayedDays: visibleDateRange,
          timeZone: primaryTimeZoneId,
          referenceTime: visibleDateRange.some((day) => dateKey(day) === today)
            ? now
            : firstVisibleDate,
        });
        if (!target) return;
        const anchor = anchors.find(
          (element) => element.dataset.eventId === target.id,
        );
        if (anchor) {
          anchor.scrollIntoView({ block: "nearest", inline: "nearest" });
          void openEventPopover(target, anchor, { keepGridFocus: true });
        }
      },
      showTeammateCalendar: () => {
        if (teammateReadCalendarId !== null) {
          window.dispatchEvent(new Event(CALENDAR_PEOPLE_SEARCH_EVENT));
        } else {
          sonnerToast.warning(t("calendarStudio.noTeammateCalendarTitle"), {
            description: t("calendarStudio.noTeammateCalendarMessage"),
          });
        }
      },
      openAgent: agentCardEnabled ? () => void openAgentPanel() : undefined,
      navigateToSettings,
      closeSettingsRoute: () => {
        void navigate(readSettingsReturnPath() ?? "/home", { replace: true });
      },
      openFeedback: feedbackEntry,
      detailsRailVisible,
      toggleDetailsRail,
      copySelectedEvents: (copied, cut) => {
        void (cut
          ? clipboardController.cut(copied)
          : clipboardController.copy(copied));
      },
      duplicateEvents: (duplicated) => createEventCopies(duplicated, null),
      deleteSelectedEvents: (eventsToDelete, requestedSendUpdates) =>
        requestSelectionDeleteRef.current(eventsToDelete, requestedSendUpdates),
      deleteSelectedHolds: deleteHolds,
      onDeleteRefused: (eventCount) => {
        const blocked = calendarEventDeletionBlockedToast(t, eventCount);
        sonnerToast.warning(blocked.title, {
          id: blocked.id,
          description: blocked.message,
        });
      },
      onResponseStatusChangeRefused: (eventCount) => {
        const blocked = calendarEventResponseStatusBlockedToast(t, eventCount);
        sonnerToast.warning(blocked.title, {
          id: blocked.id,
          description: blocked.message,
        });
      },
      selectedEvent,
      selectedEvents:
        groupSelection === null
          ? selectedEvent
            ? [selectedEvent]
            : []
          : groupSelection.map((id) => events.find((event) => event.id === id)),
      upcomingEvent: upcomingMeeting,
      calendarViewSettings: effectiveViewSettings,
      closeSchedulingPanel: requestCloseSchedulingPanel,
      schedulingPanelVisible:
        showSchedulingManager ||
        (isSchedulingPanelOpen &&
          detailsRailVisible &&
          activeTab === "current"),
      updateCalendarViewSettings: updateSidebarAwareSettings,
      openShortcutHelp,
      closeEventPopoverRef,
      openEventEditorRef,
      openGridTimeZonePicker,
      returnFromTemporaryTimeZone:
        temporaryTimeZoneId && !isSchedulingPanelOpen
          ? () => setTemporaryTimeZoneId(null)
          : undefined,
      hideTeammateCalendars: teammateOverlays.showing
        ? teammateOverlays.clear
        : undefined,
      onToggleParticipantOverlays: participantOverlayControls?.toggle,
      navigateDate: jumpToDate,
      onViewChange: switchCalendarView,
      goPrevious,
      goNext,
      setAllDaySectionVisible,
      editorBeforeCloseRef,
      eventSelectionIntentRef,
      setEditTarget,
      updateUrl,
      setDatePickerOpen,
      openDefaultCreateRef,
      openSchedulingPanelRef,
      goNextWeek,
      goPreviousWeek,
      canEditCalendarEvent,
      canRespondToCalendarEvent,
      respondToEvent: (event, status) => void respondToEvent(event, status),
      undoLastChange: () =>
        runCalendarUndo(
          undoLastPendingDeleteRef.current,
          undoLastAutosavedCreateRef.current,
          undoLastCommittedTitleEdit,
        ),
      undoCommittedTitleEdit: undoLastCommittedTitleEdit,
    }),
    [
      activeTab,
      agentCardEnabled,
      openAgentTab,
      editTarget,
      eventPopover,
      mode,
      selectedDate,
      searchParams,
      detailsRailVisible,
      selectedEventId,
      popoverEvent,
      calendars,
      shortcutsOpen,
      addCalendarAccountOpen,
      addWorkspaceOpen,
      datePickerOpen,
      saveGuestsOpen,
      timeZoneChangePrompt,
      temporaryTimeZoneId,
      isSchedulingPanelOpen,
      openSearch,
      navigateToSettings,
      navigate,
      feedbackEntry,
      selectedEvent,
      groupSelection,
      events,
      upcomingMeeting,
      calendarViewSettings.showWeekends,
      calendarViewSettings.todayAction,
      leftRailVisible,
      mobileSidebar,
      resolvedTheme,
      setCalendarTheme,
      updateCalendarViewSettings,
    ],
  );

  const latestPeriod = () => {
    const pending = pendingCalendarHrefRef.current;
    if (!pending) return { mode, selectedDate, alignDateToStart };
    const target = new URL(pending, "http://calendar.invalid");
    const location = readCalendarLocation(target.pathname, target.search);
    const pendingDate = parseDateKey(location.date);
    if (!location.view || !pendingDate) {
      return { mode, selectedDate, alignDateToStart };
    }
    return {
      mode: location.view,
      selectedDate: pendingDate,
      alignDateToStart: alignedDateKeyRef.current === dateKey(pendingDate),
    };
  };
  const viewSwitchDate = (view: CalendarViewMode, date?: Date) => {
    const period = latestPeriod();
    return calendarViewSwitchDate({
      from: {
        mode: period.mode,
        date: period.selectedDate,
        alignDateToStart: period.alignDateToStart,
      },
      view,
      date: date ?? period.selectedDate,
      fitPeriod: date === undefined,
      today:
        parseDateKey(dateKeyAtTimeZone(new Date(), primaryTimeZoneId)) ??
        new Date(),
      weekStartsOn: calendarViewSettings.weekStartsOn,
      showWeekends: calendarViewSettings.showWeekends,
      hiddenWeekdays,
    });
  };

  const updateUrl = (
    patch: {
      date?: string;
      view?: CalendarViewMode;
      eventId?: string | null;
      panel?: "scheduling" | null;
      schedulingLinkId?: string | null;
      schedulingCreate?: "one_off" | "recurring";
      clearSearch?: boolean;
      agentThreadId?: string;
      clearAgentThread?: boolean;
      persistPeriod?: boolean;
    },
    options?: {
      leaveCreatePage?: boolean;
      preserveSchedulingPanel?: boolean;
      replace?: boolean;
    },
  ) => {
    const replace = options?.replace === true;
    const publishDestination = (href: string | null) => {
      if (href) agentNavigationPublishRef.current?.(href);
    };
    if (patch.view && !patch.date) {
      const view = calendarChosenView(patch.view, hiddenWeekdays);
      const date = viewSwitchDate(view);
      patch = { ...patch, view };
      if (dateKey(date) !== dateKey(latestPeriod().selectedDate)) {
        patch = { ...patch, date: dateKey(date), persistPeriod: true };
      }
    }
    if (patch.date || patch.view) setPendingMonthDateSelection(null);
    if (patch.view && patch.view !== "month") {
      defaultGridViewRef.current = patch.view;
    }
    const daysPerPeriod = calendarDaysPerPeriodToPersist({
      patch,
      isAuthenticated,
      sessionEmail,
      settingsOwnerEmail: calendarSettingsOwnerRef.current.email,
      settingsLoadedForEmail,
      currentDaysPerPeriod: calendarViewSettings.daysPerPeriod,
    });
    if (settingsLoadedForEmail === sessionEmail && sessionEmail && patch.view) {
      updateCalendarViewSettings({
        ...(daysPerPeriod !== null ? { daysPerPeriod } : {}),
        gridView: patch.view === "month" ? "month" : "default",
      });
    } else if (daysPerPeriod !== null) {
      updateCalendarViewSettings({ daysPerPeriod });
    }
    // A navigation this shell started may not have committed yet (route data
    // still loading). Patch that address, not the one it is replacing, or a
    // second update -- a save settling, a close -- undoes the first.
    // Closing a create whose page has not committed yet cancels it: the close
    // patches the page the create was opened from, carrying any view or date
    // the user switched to while the create was pending.
    const pendingHref = pendingCalendarHrefRef.current;
    const pendingParsed = pendingHref
      ? new URL(pendingHref, "http://calendar.invalid")
      : null;
    const cancelsPendingCreate =
      pendingParsed?.pathname === "/event/create" &&
      location.pathname !== "/event/create" &&
      patch.eventId === null;
    const pendingUrl = cancelsPendingCreate ? null : pendingParsed;
    if (cancelsPendingCreate && pendingParsed) {
      const pendingCreate = readCalendarLocation(
        pendingParsed.pathname,
        pendingParsed.search,
      );
      patch = {
        ...patch,
        ...(pendingCreate.view && pendingCreate.view !== resolvedLocation.view
          ? { view: normalizeViewMode(pendingCreate.view) }
          : {}),
        ...(pendingCreate.date && pendingCreate.date !== resolvedLocation.date
          ? { date: pendingCreate.date }
          : {}),
      };
    }
    const basePathname = pendingUrl?.pathname ?? location.pathname;
    const baseLocation = pendingUrl
      ? readCalendarLocation(pendingUrl.pathname, pendingUrl.search)
      : resolvedLocation;
    const baseEventPage =
      /^\/event\/[^/]+$/.test(basePathname) && basePathname !== "/event/create";
    const baseEventId = pendingUrl
      ? baseEventPage
        ? decodeURIComponent(basePathname.slice("/event/".length))
        : undefined
      : pathEventId;
    const next = new URLSearchParams(pendingUrl?.search ?? searchParams);
    if (patch.clearSearch) next.delete("q");
    if (patch.clearAgentThread) next.delete(CALENDAR_AGENT_THREAD_PARAM);
    if (patch.agentThreadId) {
      next.set(CALENDAR_AGENT_THREAD_PARAM, patch.agentThreadId);
    }
    if (patch.date) next.set("date", patch.date);
    if (patch.view) next.set("view", patch.view);
    if ("eventId" in patch) {
      if (!options?.preserveSchedulingPanel) {
        next.delete("panel");
        next.delete("schedulingLinkId");
      }
      if (patch.eventId === null) next.delete("eventId");
      else if (patch.eventId) next.set("eventId", patch.eventId);
    }
    if (patch.schedulingCreate) {
      next.set("schedulingCreate", patch.schedulingCreate);
    } else if (
      "panel" in patch ||
      "schedulingLinkId" in patch ||
      ("eventId" in patch && !options?.preserveSchedulingPanel)
    ) {
      next.delete("schedulingCreate");
    }
    if (patch.panel === null) {
      next.delete("panel");
      next.delete("schedulingLinkId");
    } else if (patch.panel) {
      next.set("panel", patch.panel);
      next.delete("eventId");
    }
    if (patch.schedulingLinkId === null) next.delete("schedulingLinkId");
    else if (patch.schedulingLinkId)
      next.set("schedulingLinkId", patch.schedulingLinkId);

    const targetView = patch.view ?? normalizeViewMode(baseLocation.view);
    const targetDate =
      patch.date ?? dateKey(parseDateKey(baseLocation.date) ?? new Date());
    const historyState =
      alignedDateKeyRef.current === targetDate
        ? { alignWeekDate: targetDate }
        : null;
    // The event page carries its event in the path, so keep that shape: a new
    // selection moves to that event's own page, clearing it (or opening the
    // scheduling panel, which replaces the event) leaves for the calendar, and
    // any other patch -- a view or date change -- keeps the event page and the
    // event it names, which is what the query model does with `?eventId=`.
    const useDatePath =
      baseLocation.fromPath ||
      (calendarYearFromPath(basePathname) !== null &&
        (patch.view !== undefined ||
          patch.date !== undefined ||
          !!patch.eventId));
    const pathHref = useDatePath
      ? calendarDatePath(targetView, targetDate)
      : null;
    const eventSelectionHref =
      useDatePath && "eventId" in patch && patch.eventId
        ? calendarEventSelectionHref(
            patch.eventId,
            next.toString(),
            targetDate,
            targetView,
          )
        : null;
    if (
      baseEventPage ||
      (basePathname === "/event/create" &&
        (patch.eventId === null || options?.leaveCreatePage === true))
    ) {
      const requestedEventId = "eventId" in patch ? patch.eventId : undefined;
      const clearsEvent =
        requestedEventId === null ||
        (patch.panel !== undefined && patch.panel !== null);
      const nextEventId = clearsEvent
        ? undefined
        : (requestedEventId ?? baseEventId);
      next.delete("eventId");
      const query = next.toString();
      const base = clearsEvent ? "/" : `/event/${nextEventId}`;
      const tabletCreatedEventId =
        portraitTabletEditor &&
        basePathname === "/event/create" &&
        options?.leaveCreatePage
          ? nextEventId
          : undefined;
      pendingCalendarHrefRef.current = `${base}${query ? `?${query}` : ""}`;
      const openingConfirmedCreate =
        basePathname === "/event/create" &&
        options?.leaveCreatePage === true &&
        Boolean(requestedEventId);
      publishDestination(pendingCalendarHrefRef.current);
      void navigate(pendingCalendarHrefRef.current, {
        replace,
        state: tabletCreatedEventId
          ? { ...historyState, tabletCreatedEventId }
          : historyState,
        ...(openingConfirmedCreate
          ? { defaultShouldRevalidate: false, preventScrollReset: true }
          : {}),
      });
    } else if (eventSelectionHref) {
      pendingCalendarHrefRef.current = eventSelectionHref;
      publishDestination(pendingCalendarHrefRef.current);
      void navigate(pendingCalendarHrefRef.current, {
        replace,
        state: historyState,
      });
    } else if (pathHref) {
      next.delete("view");
      const monthFirstDay = `${targetDate.slice(0, 8)}01`;
      if (targetView === "month" && targetDate !== monthFirstDay) {
        next.set("date", targetDate);
      } else {
        next.delete("date");
      }
      const query = next.toString();
      pendingCalendarHrefRef.current = `${pathHref}${query ? `?${query}` : ""}`;
      publishDestination(pendingCalendarHrefRef.current);
      void navigate(pendingCalendarHrefRef.current, {
        replace,
        state: historyState,
      });
    } else if (useDatePath) {
      // The target view has no date-path form (for example an N-day period), so
      // keep the view and date in the query and return to the query host.
      next.set("view", targetView);
      next.set("date", targetDate);
      const query = next.toString();
      pendingCalendarHrefRef.current = `/home${query ? `?${query}` : ""}`;
      publishDestination(pendingCalendarHrefRef.current);
      void navigate(pendingCalendarHrefRef.current, {
        replace,
        state: historyState,
      });
    } else {
      const query = next.toString();
      pendingCalendarHrefRef.current = `${basePathname}${query ? `?${query}` : ""}`;
      const refinesCreatePage =
        !pendingUrl &&
        basePathname === "/event/create" &&
        patch.eventId !== undefined &&
        patch.eventId !== null;
      if (pendingUrl) {
        publishDestination(pendingCalendarHrefRef.current);
        void navigate(pendingCalendarHrefRef.current, {
          replace,
          state: historyState,
        });
      } else {
        publishDestination(pendingCalendarHrefRef.current);
        setSearchParams(next, {
          replace: refinesCreatePage || replace,
          state: historyState,
        });
      }
    }
    // A selection that opens its event page can take a second of lazy work to
    // commit. Publish the target address now so an agent read right after the
    // click reports this event, not the grid selection it replaces.
    if (
      "eventId" in patch &&
      typeof patch.eventId === "string" &&
      patch.eventId &&
      pendingCalendarHrefRef.current
    ) {
      publishCalendarAgentUrl(pendingCalendarHrefRef.current);
    }
  };
  // A save settles after the request returns, by which time the user may have
  // changed view or date. Its navigation must patch the address as it is then,
  // not the one captured when the save started.
  const updateUrlRef = useRef(updateUrl);
  updateUrlRef.current = updateUrl;

  const closeMobileEvent = () => {
    eventSelectionIntentRef.current += 1;
    setMobilePanelOpen(false);
    setEditTarget(null);
    updateUrl({ eventId: null });
  };
  const dismissMobilePanel = () => {
    if (!railSelectedEvent && !selectedEventId && editTarget?.mode !== "edit") {
      setMobilePanelOpen(false);
      setCreatePreview(null);
      if (location.pathname === "/search") exitSearch();
      return;
    }
    if (editTarget?.mode !== "edit") {
      closeMobileEvent();
      return;
    }
    eventSelectionIntentRef.current += 1;
    const isCurrent = captureCalendarSelectionContext({
      eventSelectionContextRef,
      eventSelectionIntentRef,
      calendarStudioActiveRef,
    });
    void editorBeforeCloseRef.current().then((canClose) => {
      if (canClose && isCurrent()) closeMobileEvent();
    });
  };
  const dismissMobilePanelRef = useRef(dismissMobilePanel);
  dismissMobilePanelRef.current = dismissMobilePanel;
  useEffect(() => {
    const sheet = mobileRightRailRef.current;
    if (!mobileSidebar || !mobilePanelOpen || !sheet) return;
    return attachCalendarSheetSwipeDismiss(
      sheet,
      mobileRightBackdropRef.current,
      () => dismissMobilePanelRef.current(),
    );
  }, [mobileSidebar, mobilePanelOpen]);

  const openSchedulingPanel = async (
    linkId?: string | null,
    createLink: boolean | "one_off" | "recurring" = false,
  ) => {
    if (!schedulingLinksEnabled) return;
    if (createLink && mode === "month") {
      showMonthViewRoadblockToast({
        message: monthViewRoadblockMessage("scheduling", t),
        onShowWeekView: () => {
          setPendingMonthViewSchedulingCreate(
            createLink === true ? "one_off" : createLink,
          );
          updateUrl({ view: "week" });
        },
        translate: t,
      });
      return;
    }
    const intent = ++eventSelectionIntentRef.current;
    if (!(await closeEventPopoverRef.current(true))) return;
    if (editTarget && !(await editorBeforeCloseRef.current())) {
      return;
    }
    if (
      !calendarStudioActiveRef.current ||
      eventSelectionIntentRef.current !== intent
    ) {
      return;
    }
    setEditTarget(null);
    if (!createLink && !linkId) {
      setSchedulingCreateRequest(0);
      updateUrl({
        panel: "scheduling",
        schedulingLinkId: null,
        eventId: null,
        clearSearch: true,
      });
      return;
    }
    setDetailsRailVisible(true);
    setActiveTab("current");
    setMobilePanelOpen(true);
    updateUrl({
      panel: "scheduling",
      schedulingLinkId: linkId ?? null,
      ...(createLink && {
        schedulingCreate: createLink === true ? "one_off" : createLink,
      }),
      eventId: null,
      clearSearch: true,
    });
  };
  openSchedulingPanelRef.current = (createLink = false) =>
    openSchedulingPanel(null, createLink);

  useEffect(() => {
    if (!pendingMonthViewSchedulingCreate || mode === "month") return;
    const pendingCreate = pendingMonthViewSchedulingCreate;
    setPendingMonthViewSchedulingCreate(null);
    void openSchedulingPanelRef.current(pendingCreate);
  }, [mode, pendingMonthViewSchedulingCreate]);

  const eventPopoverController = createEventPopoverController({
    popover: eventPopoverRef,
    editable: eventPopoverEditableRef,
    commitTitle: commitPopoverTitle,
    beforeClose: editorBeforeCloseRef,
    setPopover: setEventPopover,
    clearEditor: () => setEditTarget(null),
    clearSelection: () => updateUrl({ eventId: null }),
    focusDetails: () =>
      setEventPopoverDetailsFocusRequest((request) => request + 1),
  });
  closeEventPopoverRef.current = eventPopoverController.close;

  const navigateDate = async (
    date: Date,
    alignToStart = false,
    view?: CalendarViewMode,
    expectedSelection?: {
      owner: { email: string | null };
      originDateKey: string;
      originMode: CalendarViewMode;
      originPathname: string;
    },
    fitPeriod = view !== undefined,
  ) => {
    const intent = ++eventSelectionIntentRef.current;
    setPendingMonthDateSelection(null);
    if (!(await closeEventPopoverRef.current(true))) {
      return;
    }
    if (editTarget && !(await editorBeforeCloseRef.current())) {
      return;
    }
    if (
      !calendarStudioActiveRef.current ||
      eventSelectionIntentRef.current !== intent
    ) {
      return;
    }
    if (expectedSelection) {
      const current = calendarNavigationRef.current;
      if (
        calendarSettingsOwnerRef.current !== expectedSelection.owner ||
        current.dateKey !== expectedSelection.originDateKey ||
        current.mode !== expectedSelection.originMode ||
        current.pathname !== expectedSelection.originPathname
      ) {
        return;
      }
    }
    const todayKey = dateKeyAtTimeZone(new Date(), primaryTimeZoneId);
    if (
      dateKey(date) === todayKey &&
      ((mobileSidebar &&
        (mode === "week" || (view !== undefined && alignToStart))) ||
        visibleDateRange.some((day) => dateKey(day) === todayKey))
    )
      setNowRevealRequest((request) => request + 1);
    const shown =
      fitPeriod && !alignToStart
        ? calendarPeriodStartFor({
            view: view ?? latestPeriod().mode,
            date,
            weekStartsOn: calendarViewSettings.weekStartsOn,
            showWeekends: calendarViewSettings.showWeekends,
            hiddenWeekdays,
          })
        : date;
    setEditTarget(null);
    setMiniMonthDate((current) =>
      sameCalendarMonth(current, shown) ? current : shown,
    );
    setAlignedDateKey(alignToStart ? dateKey(shown) : null);
    alignedDateKeyRef.current = alignToStart ? dateKey(shown) : null;
    phoneWeekRestartKeyRef.current = dateKey(shown);
    updateUrl(
      {
        date: dateKey(shown),
        eventId: null,
        ...(view === undefined ? {} : { view, persistPeriod: alignToStart }),
      },
      { preserveSchedulingPanel: true },
    );
    return true;
  };

  const switchCalendarView = (view: CalendarViewMode) => {
    if (
      mobileSidebar &&
      (view === "day" || view === "days-3" || view === "week")
    ) {
      const today = resolveInitialCalendarDate(undefined, primaryTimeZoneId);
      void navigateDate(today, true, view);
      return;
    }
    updateUrl({ view });
  };

  const openTasksPage = async (create = false) => {
    const intent = ++eventSelectionIntentRef.current;
    if (!(await closeEventPopoverRef.current(true))) return;
    if (editTarget && !(await editorBeforeCloseRef.current())) return;
    if (
      !calendarStudioActiveRef.current ||
      eventSelectionIntentRef.current !== intent
    )
      return;
    void navigate(create ? "/tasks/new" : "/tasks", {
      state: { calendarHref: location.pathname + location.search },
    });
  };

  const openYearOverview = async (year: number) => {
    setCompactScheduleOpen(false);
    if (overviewYear === year) return;
    const intent = ++eventSelectionIntentRef.current;
    if (!(await closeEventPopoverRef.current(true))) return;
    if (editTarget && !(await editorBeforeCloseRef.current())) return;
    if (
      !calendarStudioActiveRef.current ||
      eventSelectionIntentRef.current !== intent
    )
      return;
    setEditTarget(null);
    const path = calendarYearPath(year);
    agentNavigationPublishRef.current?.(path);
    void navigate(path);
  };

  const selectDateFromCalendar = (date: Date) => {
    if (mode !== "month") {
      void navigateDate(date);
      return;
    }

    let view = defaultGridViewRef.current;
    if (!view && sessionEmail && settingsLoadedForEmail === sessionEmail) {
      view = calendarViewAfterMonth(null, openingDays);
      defaultGridViewRef.current = view;
    }
    const owner = calendarSettingsOwnerRef.current;
    const expectedSelection = {
      owner,
      originDateKey: selectedDateKey,
      originMode: mode,
      originPathname: location.pathname,
    };
    if (view) {
      void navigateDate(date, false, view, expectedSelection);
      return;
    }
    if (calendarViewSettingsQuery.isError) {
      setMutationError(
        actionErrorMessage(calendarViewSettingsQuery.error) ??
          t("calendarStudio.changeFailed"),
      );
      return;
    }
    if (isAuthenticated && sessionEmail) {
      setPendingMonthDateSelection({
        date,
        ownerEmail: sessionEmail,
        originDateKey: selectedDateKey,
        originPathname: location.pathname,
      });
      return;
    }
    if (session.status === "unauthenticated") {
      view = calendarViewAfterMonth(
        null,
        tabletTimeGrid ? 2 : DEFAULT_CALENDAR_VIEW_SETTINGS.daysPerPeriod,
      );
      defaultGridViewRef.current = view;
      void navigateDate(date, false, view, expectedSelection);
      return;
    }
    setMutationError(t("calendarStudio.changeFailed"));
  };

  const jumpToDate = async (date: Date, alignToStart = false) => {
    await navigateDate(date, alignToStart, undefined, undefined, true);
  };

  const goToChosenDate = (date: Date) => {
    void jumpToDate(date);
    setCalendarGridFocusRequest((request) => request + 1);
    setCalendarFlashDateKey(dateKey(date));
  };

  const navigateDateRef = useRef(navigateDate);
  navigateDateRef.current = navigateDate;
  useCalendarIdleReturn(location.key, () => {
    if (editTarget || settingsRouteActive || overviewYear !== null) return;
    const target = calendarTodayNavigation(
      calendarViewSettings.todayAction,
      resolveInitialCalendarDate(undefined, primaryTimeZoneId),
    );
    if (location.pathname === "/search") {
      const today = dateKey(target.date);
      const params = new URLSearchParams(location.search);
      params.set("date", today);
      params.delete("eventId");
      setMiniMonthDate(target.date);
      void navigate(calendarSearchExitHref(params.toString()), {
        replace: true,
        state: target.alignDateToStart ? { alignWeekDate: today } : null,
      });
      return;
    }
    void jumpToDate(target.date, target.alignDateToStart).then(() =>
      setNowRevealRequest((request) => request + 1),
    );
  });
  useEffect(() => {
    const pending = pendingMonthDateSelection;
    if (!pending) return;
    const active =
      calendarStudioActiveRef.current &&
      !settingsRouteActive &&
      location.pathname !== "/search";
    const currentOwner =
      pending.ownerEmail === sessionEmail &&
      calendarSettingsOwnerRef.current.email === sessionEmail;
    const currentOrigin =
      pending.originDateKey === selectedDateKey &&
      pending.originPathname === location.pathname &&
      mode === "month";
    if (!active || !currentOwner || !currentOrigin) {
      setPendingMonthDateSelection(null);
      return;
    }
    if (calendarViewSettingsQuery.isError) {
      setPendingMonthDateSelection(null);
      setMutationError(
        actionErrorMessage(calendarViewSettingsQuery.error) ??
          t("calendarStudio.changeFailed"),
      );
      return;
    }
    if (!isAuthenticated || settingsLoadedForEmail !== sessionEmail) return;

    const view =
      defaultGridViewRef.current ?? calendarViewAfterMonth(null, openingDays);
    defaultGridViewRef.current = view;
    setPendingMonthDateSelection(null);
    void navigateDateRef.current(pending.date, false, view, {
      owner: calendarSettingsOwnerRef.current,
      originDateKey: pending.originDateKey,
      originMode: "month",
      originPathname: pending.originPathname,
    });
  }, [
    openingDays,
    calendarViewSettingsQuery.error,
    calendarViewSettingsQuery.isError,
    isAuthenticated,
    location.pathname,
    mode,
    pendingMonthDateSelection,
    selectedDateKey,
    sessionEmail,
    settingsRouteActive,
    settingsLoadedForEmail,
    t,
  ]);

  const openEditor = async (
    date = selectedDate,
    hour = 9,
    allDay = false,
    minute = 0,
    endMinute?: number,
    focus: FocusEditorTarget | null = "title",
    timeZoneId?: string,
    calendarId?: string,
    initialAttendees?: CalendarEventAttendeeInput[],
    agentDraft?: {
      approval?: CalendarAgentDraftRequest["draft"]["approval"];
      title?: string | undefined;
      location?: string | undefined;
      description?: string | undefined;
      endDate?: Date | undefined;
      view?: CalendarViewMode | undefined;
      restored?: true | undefined;
    },
    allDayEndDate?: Date,
  ) => {
    const isAgentDraft =
      agentDraft !== undefined && agentDraft.restored !== true;
    captureEditorOpener();
    preserveCreateDraftRef.current = false;
    if (maintenance) {
      setMutationError(t("calendarStudio.maintenanceMessage"));
      return;
    }
    // A create needs a calendar to create into. Without one — which is the state a failed or
    // rate-limited event read leaves — every entry point used to open the composer anyway and the
    // form could only fail on submit ("calendarId: Choose a calendar"). This primitive is where
    // all of them converge: the grid's click and drag, the keyboard's c, the toolbar and the
    // command menu. An explicitly targeted create is still allowed.
    if (calendars.length === 0 && !calendarId) {
      // The read that supplies the calendars failed: say why and retry instead of doing nothing.
      if (eventReadFailureReason) {
        refetchEventRead();
      }
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setMutationError(t("calendarStudio.offlineCreate"));
      sonnerToast.warning(t("calendarStudio.noInternetTitle"), {
        description: t("calendarStudio.offlineNoEditsMessage"),
      });
      return;
    }
    const intent = ++eventSelectionIntentRef.current;
    if (!(await closeEventPopoverRef.current(true))) return;
    if (editTarget && !(await editorBeforeCloseRef.current("switch"))) {
      return;
    }
    if (
      !calendarStudioActiveRef.current ||
      eventSelectionIntentRef.current !== intent
    ) {
      return;
    }
    setMutationError(null);
    if (!isAgentDraft) setActiveTab("current");
    setMobilePanelOpen(true);
    setEditTarget({
      mode: "create",
      ...(isAgentDraft ? { agentDraft: true as const } : {}),
      draftApproval: agentDraft?.approval,
      calendarId: calendarId ?? (defaultCalendarId || undefined),
      initialAttendees,
      date,
      hour,
      minute,
      endMinute,
      endDate: agentDraft?.endDate ?? allDayEndDate,
      initialTitle: agentDraft?.title,
      initialLocation: agentDraft?.location,
      initialDescription: agentDraft?.description,
      allDay,
      timeZoneId,
    });
    setTitleFocusRequest((request) => (focus === "title" ? request + 1 : 0));
    setCalendarFocusRequest((request) =>
      focus === "calendar" ? request + 1 : 0,
    );
    setAttendeeFocusRequest((request) =>
      focus === "attendee" ? request + 1 : 0,
    );
    setDescriptionFocusRequest((request) =>
      focus === "description" ? request + 1 : 0,
    );
    setRecurrenceFocusRequest((request) =>
      focus === "recurrence" ? request + 1 : 0,
    );
    setReminderFocusRequest((request) =>
      focus === "reminders" ? request + 1 : 0,
    );
    setConferencingFocusRequest((request) =>
      focus === "conferencing" ? request + 1 : 0,
    );
    setLinksFocusRequest((request) => (focus === "links" ? request + 1 : 0));
    const pendingHref = pendingCalendarHrefRef.current;
    const leavingCreate =
      pendingHref !== null && !pendingHref.startsWith("/event/create");
    if (
      location.pathname !== "/event/create" ||
      leavingCreate ||
      isAgentDraft
    ) {
      pendingCalendarHrefRef.current = calendarCreateHref(
        searchParams.toString(),
        {
          date: agentDraft ? dateKey(date) : selectedDateKey,
          view: agentDraft?.view ?? mode,
        },
      );
      navigate(pendingCalendarHrefRef.current);
    }
  };

  // The saved default calendar lives in the view settings. Their read gates the grid, but a restored
  // week is already painted and its create button live, so a press must wait until the fetched
  // settings are also what the state holds. A failed re-read after a default change would never
  // match the optimistic state, so an errored read stops holding the press.
  const createSettingsReady =
    !viewSettingsPending &&
    (calendarViewSettingsQuery.isError ||
      ((calendarViewSettingsQuery.data as CalendarViewSettings | undefined)
        ?.defaultCalendarId ?? null) ===
        (calendarViewSettings.defaultCalendarId ?? null));

  // The agent's draft opens the same unsaved create the grid makes, at the draft's own day in
  // the display zone; nothing is written until the user saves it.
  closeAgentDraftsRef.current = (ids) => {
    if (
      pendingDraftReviewRef.current &&
      ids.includes(pendingDraftReviewRef.current.reviewId)
    )
      pendingDraftReviewRef.current = null;
    if (
      editTarget?.mode !== "create" ||
      !editTarget.draftApproval ||
      !ids.includes(editTarget.draftApproval.reviewId)
    )
      return;
    setEditTarget(null);
    if (mobileSidebar) setMobilePanelOpen(false);
    updateUrl({ eventId: null }, { leaveCreatePage: true });
  };
  openAgentDraftReviewRef.current = (review, view) => {
    pendingDraftReviewRef.current = review;
    const source = eventSelectionContextRef.current;
    const selectionIntent = eventSelectionIntentRef.current;
    const isCurrent = () =>
      calendarStudioActiveRef.current &&
      pendingDraftReviewRef.current === review &&
      eventSelectionContextRef.current.owner === source.owner &&
      eventSelectionContextRef.current.locationKey === source.locationKey &&
      eventSelectionIntentRef.current === selectionIntent;
    void callInteractiveAction<CalendarDraftReview | null>(
      "get-calendar-draft-review",
      review,
      { method: "GET", uiOnly: true },
    ).then(
      (result) => {
        if (!isCurrent()) return;
        pendingDraftReviewRef.current = null;
        if (!result) return;
        const { reviewId, threadId, draft, summary } = result;
        openAgentDraftRef.current({
          draft: { ...draft, approval: { reviewId, threadId, summary } },
          view,
        });
      },
      (error: unknown) => {
        if (!isCurrent()) return;
        pendingDraftReviewRef.current = null;
        showMutationError(error);
      },
    );
  };
  openAgentDraftRef.current = ({ draft, view }) => {
    pendingDraftReviewRef.current = null;
    if (!draft.calendarId) {
      const gate = calendarCreateGate({
        calendarsLoaded: hasCalendarData,
        calendarCount: calendars.length,
        maintenance,
        readFailed: eventReadFailureReason !== undefined,
        settingsReady: createSettingsReady,
      });
      if (gate === "queue") {
        setPendingAgentDraft({ draft, view });
        return;
      }
    }
    const zone = primaryTimeZoneId;
    const day = (value: string) => parseDateKey(value.slice(0, 10));
    if (draft.allDay) {
      const date = day(draft.startAt);
      if (!date) return;
      void openEditor(
        date,
        9,
        true,
        0,
        undefined,
        draft.approval ? null : "title",
        zone,
        draft.calendarId,
        draft.attendees?.map((email) => ({ email })),
        {
          ...draft,
          endDate: allDayDraftEndDate(date, draft.endAt),
          view,
        },
      );
      return;
    }
    const start = new Date(draft.startAt);
    const end = new Date(draft.endAt);
    const date = parseDateKey(dateKeyAtTimeZone(start, zone));
    const endDate = parseDateKey(dateKeyAtTimeZone(end, zone));
    if (!date || !endDate) return;
    const startWall = wallTimeAt(start, zone);
    const endWall = wallTimeAt(end, zone);
    void openEditor(
      date,
      startWall.hour,
      false,
      startWall.minute,
      endWall.hour * 60 + endWall.minute,
      draft.approval ? null : "title",
      zone,
      draft.calendarId,
      draft.attendees?.map((email) => ({ email })),
      {
        ...draft,
        endDate: dateKey(endDate) === dateKey(date) ? undefined : endDate,
        view,
      },
    );
  };
  useEffect(() => {
    if (!pendingAgentDraft) return;
    if (!createSettingsReady) return;
    if (calendars.length === 0 && eventReadFailureReason === undefined) {
      if (hasCalendarData) setPendingAgentDraft(null);
      return;
    }
    const next = pendingAgentDraft;
    setPendingAgentDraft(null);
    openAgentDraftRef.current(next);
  }, [
    pendingAgentDraft,
    createSettingsReady,
    calendars.length,
    eventReadFailureReason,
    hasCalendarData,
  ]);

  const openDefaultCreate = (calendarId?: string) => {
    if (mobileSidebarOverlayOpen) setMobileSidebarVisible(false);
    const openCreateDraft = createEntryKeepsOpenDraft(editTarget)
      ? editTarget
      : null;
    if (openCreateDraft) {
      if (calendarId) {
        setDraftCalendarRequest({ target: openCreateDraft, calendarId });
        setActiveTab("current");
        setMobilePanelOpen(true);
        return Promise.resolve();
      }
      // A draft whose create is already committed to an in-flight write is saved; a new press
      // opens its own draft instead of reusing the saving one, whose completion would otherwise
      // move the address to that event and close the new draft.
      if (
        pendingCreateSubmitRef.current !== openCreateDraft &&
        !isEditorWritePending(openCreateDraft, pendingEventWriteCounts)
      ) {
        setTitleFocusRequest((request) => request + 1);
        return Promise.resolve();
      }
    }
    // The stored draft belongs to the saving create, so a replacement draft must not restore it.
    const replacingPendingCreate =
      openCreateDraft !== null &&
      pendingCreateSubmitRef.current === openCreateDraft;
    // Nothing to create into without a calendar, and a composer opened anyway can only fail on
    // submit ("Choose a calendar"). While the first read is still in flight the press is queued
    // and replayed when the list arrives; it is not dropped as if there were no calendars.
    if (!calendarId) {
      const gate = calendarCreateGate({
        calendarsLoaded: hasCalendarData,
        calendarCount: calendars.length,
        maintenance,
        readFailed: eventReadFailureReason !== undefined,
        settingsReady: createSettingsReady,
      });
      if (gate === "queue") {
        setCreatePending(true);
        setCreatePreview((current) => current ?? { title: "" });
        setActiveTab("current");
        if (mobileSidebar) setMobilePanelOpen(true);
        return Promise.resolve();
      }
      if (gate === "blocked" && calendars.length === 0) {
        return Promise.resolve();
      }
    }
    const previewTitle = createPreview?.title;
    if (createPreview) setCreatePreview(null);
    if (
      !replacingPendingCreate &&
      !calendarId &&
      location.pathname === "/event/create"
    ) {
      const stored = readCreateDraft(sessionEmail);
      const restored =
        stored.status === "ok" && stored.values
          ? restoreCreateDraft(stored.values, primaryTimeZoneId)
          : null;
      if (restored) {
        return openEditor(
          restored.date,
          restored.hour,
          restored.allDay,
          restored.minute,
          restored.endMinute,
          "title",
          restored.timeZoneId ?? primaryTimeZoneId,
          restored.calendarId,
          restored.attendees,
          {
            title: previewTitle || restored.title,
            location: restored.location,
            description: restored.description,
            endDate: restored.endDate,
            restored: true,
          },
        );
      }
    }
    const slot = defaultCreateSlot({
      now: new Date(),
      timeZone: primaryTimeZoneId,
      visibleDateKeys: visibleDateRange.map(dateKey),
      flashedDateKey: calendarFlashDateKey,
      anchorDateKey: selectedDateKey,
    });
    const date = parseDateKey(slot.dateKey);
    if (!date) throw new Error("Invalid default event date");
    return openEditor(
      date,
      slot.hour,
      false,
      slot.minute,
      undefined,
      "title",
      primaryTimeZoneId,
      calendarId,
      undefined,
      previewTitle && !replacingPendingCreate
        ? { title: previewTitle, restored: true }
        : undefined,
    );
  };
  openDefaultCreateRef.current = () => void openDefaultCreate();
  openMeetWithDraftRef.current = (attendees) => {
    if (meetWithDraft) {
      const merged = mergeMeetWithAttendees({
        draftAttendees: meetWithDraft.initialAttendees ?? [],
        editorEmails: editorSnapshot.getOpenValues()?.attendees ?? [],
        next: attendees,
      });
      setEditTarget({
        ...meetWithDraft,
        initialAttendees: merged,
      });
      setAttendeeFocusRequest((request) => request + 1);
      return Promise.resolve();
    }
    const slot = defaultCreateSlot({
      now: new Date(),
      timeZone: primaryTimeZoneId,
      visibleDateKeys: visibleDateRange.map(dateKey),
      flashedDateKey: calendarFlashDateKey,
      anchorDateKey: selectedDateKey,
    });
    const date = parseDateKey(slot.dateKey);
    if (!date) throw new Error("Invalid default event date");
    return openEditor(
      date,
      slot.hour,
      false,
      slot.minute,
      undefined,
      "attendee",
      primaryTimeZoneId,
      undefined,
      attendees,
    );
  };
  useEffect(() => {
    if (!createPending) return;
    if (!createSettingsReady) return;
    if (calendars.length === 0 && eventReadFailureReason === undefined) {
      // A list that loaded empty can never satisfy the press; drop it rather than stay busy.
      if (hasCalendarData) {
        setCreatePending(false);
        setCreatePreview(null);
      }
      return;
    }
    setCreatePending(false);
    // A failed read replays too: the gate then reports why and retries instead of staying silent.
    openDefaultCreateRef.current();
  }, [
    createPending,
    createSettingsReady,
    calendars.length,
    eventReadFailureReason,
    hasCalendarData,
  ]);
  useEffect(() => {
    if (editTarget) setCreatePreview(null);
  }, [editTarget]);
  useEffect(() => {
    if (mobileSidebar && !mobilePanelOpen) setCreatePreview(null);
  }, [mobileSidebar, mobilePanelOpen]);

  // `eventId` on the create page means its create already landed (the first autosave adds it and
  // keeps the editor here). A shell mounted on that address (a remount after a render error, a
  // reload) reopens that event's editor; a default draft there took every later edit into a
  // second, blank event.
  const createdEventRestoreRef = useRef(
    location.pathname === "/event/create" ? (selectedEventId ?? null) : null,
  );
  // A committed create whose draft left the page never writes its event id into that page's
  // address, so the address alone cannot bring the editor back. Remember which create page entry
  // each event belongs to and reopen it on the next visit to that entry.
  const createdEventByLocationKeyRef = useRef(new Map<string, string>());
  const editedCreateTargetRef = useRef<EditTarget>(null);
  const createPageLocationRef = useRef<{
    target: NonNullable<EditTarget>;
    key: string;
  } | null>(null);
  if (location.pathname === "/event/create" && editTarget) {
    createPageLocationRef.current = { target: editTarget, key: location.key };
  }
  const navigationType = useNavigationType();
  const createdEventRestoreKeyRef = useRef(location.key);
  if (createdEventRestoreKeyRef.current !== location.key) {
    createdEventRestoreKeyRef.current = location.key;
    if (navigationType === "POP" && location.pathname === "/event/create") {
      const restoreId =
        selectedEventId ??
        createdEventByLocationKeyRef.current.get(location.key);
      if (restoreId) createdEventRestoreRef.current = restoreId;
    }
  }
  const discardedCreateTargetsRef = useRef(
    new WeakSet<NonNullable<EditTarget>>(),
  );
  const pendingCreateConfirmationRef = useRef<{
    target: EditTarget;
    isCurrent: () => boolean;
  } | null>(null);
  const [autosavedCreateDraftId, setAutosavedCreateDraftId] = useState<
    string | null
  >(null);
  // An explicit Create on the create page commits the event and leaves the editor
  // open on it; that editor still needs its Save and Cancel controls, which the
  // autosaved-draft marker only covers until the draft is confirmed.
  const [committedCreateEventId, setCommittedCreateEventId] = useState<
    string | null
  >(null);
  useEffect(() => {
    if (editTarget === null) setCommittedCreateEventId(null);
  }, [editTarget]);
  const confirmAutosavedCreate = (eventId: string) => {
    if (autosavedCreateEventIdRef.current !== eventId) return;
    autosavedCreateEventIdRef.current = null;
    setAutosavedCreateDraftId(null);
    if (
      location.pathname === "/event/create" ||
      pendingCalendarHrefRef.current?.startsWith("/event/create?")
    )
      updateUrlRef.current(
        { eventId },
        { leaveCreatePage: true, replace: true },
      );
  };
  type CreatedEventHandoff = {
    sourceTarget: EditTarget;
    eventId: string;
  } | null;
  const [createdEventHandoff, setCreatedEventHandoffState] =
    useState<CreatedEventHandoff>(null);
  const createdEventHandoffRef = useRef<CreatedEventHandoff>(null);
  const setCreatedEventHandoff = (handoff: CreatedEventHandoff) => {
    createdEventHandoffRef.current = handoff;
    setCreatedEventHandoffState(handoff);
  };
  const keyboardSavedPhoneEditor =
    editTarget?.mode === "edit" &&
    editTarget.justCreated === true &&
    createdEventHandoff?.eventId === editTarget.event.id &&
    createdEventHandoff.sourceTarget === keepPhoneCreateOpenFor.current;
  const backedOutCreateEventIdRef = useRef<string | null>(null);
  const backedOutCreateDraftEventIdRef = useRef<string | null>(null);
  const selectedEventEditable =
    selectedEvent !== undefined &&
    canEditCalendarEvent(selectedEvent, calendars);
  useEffect(() => {
    const restoreId = createdEventRestoreRef.current;
    if (!restoreId) return;
    if (
      editTarget?.mode === "edit" ||
      eventPopover ||
      location.pathname !== "/event/create"
    ) {
      createdEventRestoreRef.current = null;
      return;
    }
    if (selectedEventId !== restoreId) {
      // A create that landed after its own page was left is not on the address yet; name it
      // there so the normal selection read supplies it. Any other address change is a different
      // selection and abandons the restore.
      if (
        selectedEventId === undefined &&
        createdEventByLocationKeyRef.current.get(location.key) === restoreId
      ) {
        updateUrlRef.current({ eventId: restoreId }, { replace: true });
      } else {
        createdEventRestoreRef.current = null;
      }
      return;
    }
    if (!selectedEvent || !hasCalendarData) {
      if (selectedEventGone) {
        createdEventByLocationKeyRef.current.delete(location.key);
        createdEventRestoreRef.current = null;
      }
      return;
    }
    createdEventRestoreRef.current = null;
    if (!selectedEventEditable) return;
    autosavedCreateEventIdRef.current = restoreId;
    setAutosavedCreateDraftId(restoreId);
    setActiveTab("current");
    setDetailsRailOverride(true);
    setMobilePanelOpen(true);
    if (editTarget) setEditorDiscardKey((value) => value + 1);
    setEditTarget({ mode: "edit", event: selectedEvent });
  }, [
    editTarget,
    eventPopover,
    location.pathname,
    selectedEventId,
    selectedEvent,
    hasCalendarData,
    selectedEventEditable,
  ]);

  // Back/Forward can leave the create page while its draft is open; the draft goes with the address.
  const preserveCreateDraftRef = useRef(false);
  const createRoutePathnameRef = useRef(location.pathname);
  if (createRoutePathnameRef.current !== location.pathname) {
    if (
      createRoutePathnameRef.current === "/event/create" &&
      editTarget?.mode === "create"
    ) {
      preserveCreateDraftRef.current = true;
    }
    createRoutePathnameRef.current = location.pathname;
  }
  const closeCreateDraftRef = useRef(() => {});
  undoLastAutosavedCreateRef.current = () => {
    const eventId = autosavedCreateEventIdRef.current;
    if (!eventId) {
      const currentTarget = eventSelectionContextRef.current.editTarget;
      if (
        currentTarget?.mode !== "create" ||
        !editorSnapshot.getOpenValues()?.title.trim()
      )
        return false;
      eventSelectionIntentRef.current += 1;
      setEditTarget(null);
      setMutationError(null);
      if (mobileSidebar) setMobilePanelOpen(false);
      updateUrl({ eventId: null });
      return true;
    }
    eventSelectionIntentRef.current += 1;
    autosavedCreateEventIdRef.current = null;
    setAutosavedCreateDraftId(null);
    setCreatedEventHandoff(null);
    const currentTarget = eventSelectionContextRef.current.editTarget;
    if (
      currentTarget?.mode === "create" ||
      (currentTarget?.mode === "edit" && currentTarget.event.id === eventId)
    ) {
      setEditTarget(null);
    }
    if (eventPopoverRef.current?.eventId === eventId) {
      eventPopoverRef.current = null;
      eventPopoverEditableRef.current = false;
      setEventPopover(null);
    }
    setMutationError(null);
    if (mobileSidebar) setMobilePanelOpen(false);
    void mutateEventSerialized({ operation: "delete", eventId }).catch(
      showMutationError,
    );
    if (selectedEventId === eventId) updateUrl({ eventId: null });
    return true;
  };
  closeCreateDraftRef.current = () => {
    if (
      editTarget?.mode === "edit" &&
      selectedEventId === editTarget.event.id &&
      autosavedCreateEventIdRef.current !== editTarget.event.id &&
      (!mobileSidebar || keyboardSavedPhoneEditor || portraitTabletEditor)
    )
      return;
    eventSelectionIntentRef.current += 1;
    const backedOutId = backedOutCreateEventIdRef.current;
    backedOutCreateEventIdRef.current = null;
    const discardId =
      editTarget?.mode === "edit" ? editTarget.event.id : backedOutId;
    const backsOutAutosavedCreate =
      Boolean(discardId) && autosavedCreateEventIdRef.current === discardId;
    if (discardId && backsOutAutosavedCreate) {
      autosavedCreateEventIdRef.current = null;
      backedOutCreateDraftEventIdRef.current = discardId;
      setAutosavedCreateDraftId(null);
      const values = editorSnapshot.getOpenValues();
      if (values) writeCreateDraft(sessionEmail, values);
      void mutateEventSerialized({
        operation: "delete",
        eventId: discardId,
      }).catch(showMutationError);
    }
    if (!editTarget) return;
    preserveCreateDraftRef.current =
      editTarget.mode === "create" || backsOutAutosavedCreate;
    setEditTarget(null);
    setMutationError(null);
    if (mobileSidebar) setMobilePanelOpen(false);
  };
  const closeCreateDraftPopover = async () => {
    const draft = eventSelectionContextRef.current.editTarget;
    if (draft?.mode !== "create") return;
    const intent = ++eventSelectionIntentRef.current;
    if (!(await editorBeforeCloseRef.current())) return;
    if (
      !calendarStudioActiveRef.current ||
      eventSelectionIntentRef.current !== intent ||
      eventSelectionContextRef.current.editTarget !== draft
    )
      return;
    setEditTarget(null);
    setMutationError(null);
    updateUrl({ eventId: null });
  };
  useDirectCreate({
    pathname: location.pathname,
    hasDraft: editTarget?.mode === "create" || Boolean(selectedEventId),
    omit:
      editTarget?.mode === "create" ||
      Boolean(location.state?.omitPlaceholderCreation) ||
      createdEventByLocationKeyRef.current.has(location.key),
    ready: hasCalendarData && calendars.length > 0,
    open: openDefaultCreateRef,
    close: closeCreateDraftRef,
  });

  // "Move view" steps to the neighbouring visible period. With no day hidden
  // that anchors to the period's first day; with days hidden it starts on the
  // first day the period still shows.
  const shiftWeekPeriod = (
    direction: -1 | 1,
    { selectedDate, alignDateToStart } = latestPeriod(),
  ) => {
    const weekDays = visibleDays(
      "week",
      selectedDate,
      calendarViewSettings.weekStartsOn,
    ).filter((day) => !hiddenWeekdays.includes(day.getDay()));
    const periodStart =
      alignDateToStart && !hiddenWeekdays.includes(selectedDate.getDay())
        ? selectedDate
        : weekDays[0];
    return addDays(periodStart ?? selectedDate, direction * 7);
  };

  const jumpWeekFromSelected = (direction: -1 | 1) => {
    const period = latestPeriod();
    if (period.mode === "week" && hiddenWeekdays.length !== 0) {
      return shiftWeekPeriod(direction, period);
    }
    const jumped = addDays(period.selectedDate, direction * 7);
    const dayCount = calendarDayCountFromViewMode(period.mode);
    return dayCount === null
      ? jumped
      : fitDayCountPeriodStart(
          jumped,
          dayCount,
          calendarViewSettings.weekStartsOn,
        );
  };

  const stepPeriod = (direction: -1 | 1) => {
    const period = latestPeriod();
    const { mode, selectedDate } = period;
    const next =
      mode === "month"
        ? new Date(
            selectedDate.getFullYear(),
            selectedDate.getMonth() + direction,
            1,
          )
        : mode === "week"
          ? mobileSidebar
            ? shiftVisibleDays(
                firstVisibleDate,
                direction * visibleDateRange.length,
                calendarViewSettings.showWeekends,
                hiddenWeekdays,
              )
            : shiftWeekPeriod(direction, period)
          : mode === "day"
            ? shiftVisibleDay(
                visibleDays(
                  "day",
                  selectedDate,
                  calendarViewSettings.weekStartsOn,
                  false,
                  calendarViewSettings.showWeekends,
                  hiddenWeekdays,
                )[0] ?? selectedDate,
                direction,
                calendarViewSettings.showWeekends,
                hiddenWeekdays,
              )
            : shiftVisibleDays(
                visibleDays(
                  mode,
                  selectedDate,
                  calendarViewSettings.weekStartsOn,
                  false,
                  calendarViewSettings.showWeekends,
                  hiddenWeekdays,
                )[0] ?? selectedDate,
                direction * (calendarDayCountFromViewMode(mode) ?? 1),
                calendarViewSettings.showWeekends,
                hiddenWeekdays,
              );
    void navigateDate(
      next,
      mode === "week" && period.alignDateToStart && !mobileSidebar,
    );
  };
  const goPrevious = () => stepPeriod(-1);
  const goNext = () => stepPeriod(1);

  const jumpWeek = (direction: -1 | 1) => {
    void navigateDate(jumpWeekFromSelected(direction)).catch((error) => {
      setMutationError(
        actionErrorMessage(error) ?? t("calendarStudio.changeFailed"),
      );
    });
  };
  const goPreviousWeek = () => jumpWeek(-1);
  const goNextWeek = () => jumpWeek(1);

  const saveCreatePage = createPageLocationRef.current;
  const saveSelectionContext = eventSelectionContextRef.current;
  const saveSelectionIntent = eventSelectionIntentRef.current;
  const {
    saveEvent: rawSaveEvent,
    saveEventAndSendGuestUpdates: rawSaveEventAndSendGuestUpdates,
    saveRsvpResponse,
  } = createCalendarEventSaveController({
    editTarget,
    calendars,
    selectedDate,
    displayTimeZone: primaryTimeZoneId,
    pendingEventSave,
    pendingRsvpResponseSave,
    settleGuestSaveRef,
    setMutationError,
    setPendingEventSave,
    setPendingRsvpResponseSave,
    setSaveGuestsOpen,
    setRsvpResponseOpen,
    setEditTarget,
    mutateEvent: (input) => mutateEventSerialized(input),
    readBackEvent: readBackCreatedEvent,
    isEditTargetCurrent: () =>
      calendarStudioActiveRef.current &&
      eventSelectionIntentRef.current === saveSelectionIntent &&
      eventSelectionContextRef.current.editTarget ===
        saveSelectionContext.editTarget &&
      eventSelectionContextRef.current.locationKey ===
        saveSelectionContext.locationKey &&
      eventSelectionContextRef.current.owner === saveSelectionContext.owner &&
      eventSelectionContextRef.current.activeTab ===
        saveSelectionContext.activeTab,
    isPendingCreateConfirmed: () => {
      const confirmation = pendingCreateConfirmationRef.current;
      return (
        confirmation !== null &&
        confirmation.target === editTarget &&
        confirmation.isCurrent()
      );
    },
    isCreateDraftDiscarded: () =>
      editTarget?.mode === "create" &&
      discardedCreateTargetsRef.current.has(editTarget),
    isCreateDraftCurrent: () =>
      calendarStudioActiveRef.current &&
      eventSelectionIntentRef.current === saveSelectionIntent &&
      eventSelectionContextRef.current.editTarget ===
        saveSelectionContext.editTarget &&
      eventSelectionContextRef.current.owner === saveSelectionContext.owner &&
      eventSelectionContextRef.current.activeTab ===
        saveSelectionContext.activeTab,
    isCreateInFloatingCard: () => createInPopoverRef.current,
    updateUrl: (patch, options) => updateUrlRef.current(patch, options),
    t,
    onCreateSaved: (event, autosave) => {
      if (portraitTabletEditor) setTitleFocusRequest(0);
      autosavedCreateEventIdRef.current = autosave ? event.id : null;
      setAutosavedCreateDraftId(autosave ? event.id : null);
      setCommittedCreateEventId(autosave ? null : event.id);
      const sourceTarget = saveSelectionContext.editTarget;
      if (
        mobileSidebar &&
        !portraitTabletEditor &&
        !autosave &&
        (sourceTarget === null ||
          keepPhoneCreateOpenFor.current !== sourceTarget)
      )
        setMobilePanelOpen(false);
      if (sourceTarget?.mode === "create") {
        setCreatedEventHandoff({ sourceTarget, eventId: event.id });
        const anchor = createPopoverAnchorRef.current;
        if (
          anchor &&
          !eventPopoverRef.current &&
          !detailsRailVisibleRef.current
        ) {
          const next = { eventId: event.id, anchor };
          eventPopoverRef.current = next;
          eventPopoverEditableRef.current = true;
          setEventPopover(next);
        }
      }
    },
    onCreateLeftBehind: (event) => {
      if (
        !saveCreatePage ||
        saveCreatePage.target !== saveSelectionContext.editTarget
      )
        return;
      const { key } = saveCreatePage;
      const current = eventSelectionContextRef.current;
      if (current.owner !== saveSelectionContext.owner) return;
      if (current.locationKey === key) {
        // Forward can reopen a placeholder before the save triggered by Back resolves.
        if (
          saveSelectionContext.locationKey === key ||
          current.activeTab !== saveSelectionContext.activeTab
        )
          return;
        const target = current.editTarget;
        if (
          target &&
          (target.mode !== "create" ||
            target.agentDraft ||
            editedCreateTargetRef.current === target)
        )
          return;
        createdEventRestoreRef.current = event.id;
        updateUrlRef.current({ eventId: event.id }, { replace: true });
      } else {
        createdEventByLocationKeyRef.current.set(key, event.id);
      }
    },
    onEventSaved: (event) => confirmAutosavedCreate(event.id),
    announceGuestSave: ({ invite, sendUpdates, participantName }) => {
      const toast = calendarGuestSaveToast({
        invite,
        sendUpdates,
        t,
        ...(participantName ? { participantName } : {}),
      });
      sonnerToast(toast.title, { description: toast.description });
    },
    announceRsvpSave: ({ status, organizerName }) => {
      const answerToast = calendarRsvpAnswerToast({
        status,
        ...(organizerName ? { organizerName } : {}),
        t,
      });
      sonnerToast(answerToast.title, {
        description: answerToast.description,
        position: "bottom-right",
        closeButton: true,
      });
    },
    watchNextEventWrite: (eventId) =>
      getFailedSaveRetries().watchNextWrite(eventId),
    announceSaveFailure: ({ mode, message, retry }) => {
      if (
        mode === "create" &&
        saveSelectionContext.editTarget?.mode === "create" &&
        eventSelectionContextRef.current.editTarget ===
          saveSelectionContext.editTarget
      )
        setFailedCreatePreviewTarget(saveSelectionContext.editTarget);
      const title = t(
        mode === "edit"
          ? "calendarStudio.updatingEventFailed"
          : "calendarStudio.creatingEventFailed",
      );
      const target = saveSelectionContext.editTarget;
      const isOpenEdit =
        target?.mode === "edit" &&
        calendarStudioActiveRef.current &&
        eventSelectionContextRef.current.editTarget === target;
      if (target && !isOpenEdit && editFailureToasts.current.has(target))
        return;
      const showFailureToast = (
        options: Parameters<typeof sonnerToast.error>[1],
      ) => {
        const id = sonnerToast.error(title, options);
        if (isOpenEdit) {
          const previous = editFailureToasts.current.get(target);
          if (previous !== undefined && previous !== id)
            sonnerToast.dismiss(previous);
          editFailureToasts.current.set(target, id);
        }
        return id;
      };
      if (!retry) {
        showFailureToast({ description: message });
        return;
      }
      getFailedSaveRetries().offer(retry.eventId, () =>
        showFailureToast({
          description: message,
          duration: Number.POSITIVE_INFINITY,
          closeButton: true,
          action: {
            label: t("calendarStudio.retry"),
            onClick: () => {
              calendarMaintenanceStore.allowNextWrite();
              retry.run();
            },
          },
        }),
      );
    },
  });

  const offlineSaveWarning = () => {
    const message = t("calendarStudio.offlineNoEditsMessage");
    setMutationError(editTarget?.mode === "create" ? null : message);
    warnCalendarOfflineSave(t("calendarStudio.noInternetTitle"), message);
  };
  const isOffline = () => typeof navigator !== "undefined" && !navigator.onLine;
  const saveEvent = async (...args: Parameters<typeof rawSaveEvent>) => {
    if (maintenance) {
      setMutationError(t("calendarStudio.maintenanceMessage"));
      return false;
    }
    if (isOffline()) {
      offlineSaveWarning();
      return false;
    }
    if (args[0].availabilityHold) {
      if (args[3]) return false;
      const input = calendarHoldDraftInput(
        args[0],
        t("calendarStudio.availabilityHold"),
        primaryTimeZoneId,
      );
      if (!input) {
        setMutationError(t("calendarStudio.eventDatesRequired"));
        return false;
      }
      const optimisticId = `pending-${crypto.randomUUID()}`;
      setOptimisticHoldGroups((current) => [
        ...current,
        optimisticCalendarHoldGroup(input, optimisticId),
      ]);
      try {
        const saved = await createHoldGroup(input);
        setOptimisticHoldGroups((current) =>
          current.map((group) => (group.id === optimisticId ? saved : group)),
        );
        setEditTarget(null);
        updateUrl(
          {
            date: dateKeyAtTimeZone(
              new Date(args[0].startAt),
              primaryTimeZoneId,
            ),
            eventId: null,
          },
          { leaveCreatePage: true },
        );
        return true;
      } catch (error) {
        setOptimisticHoldGroups((current) =>
          current.filter((group) => group.id !== optimisticId),
        );
        setMutationError(
          actionErrorMessage(error) ??
            t("calendarStudio.availabilityCreationFailed"),
        );
        return false;
      }
    }
    const saved = await rawSaveEvent(...args);
    if (saved && editTarget?.mode === "edit") {
      const opened = openedEventTitleRef.current;
      const values = args[0];
      if (
        opened?.eventId === editTarget.event.id &&
        typeof values.title === "string"
      ) {
        const undo = committedTitleUndo({
          eventId: editTarget.event.id,
          openedTitle: opened.title,
          savedTitle: values.title,
          saved,
        });
        if (undo) lastCommittedTitleUndoRef.current = undo;
      }
    }
    return saved;
  };
  const saveEventAndSendGuestUpdates = async (
    ...args: Parameters<typeof rawSaveEventAndSendGuestUpdates>
  ) => {
    if (maintenance) {
      setMutationError(t("calendarStudio.maintenanceMessage"));
      return;
    }
    if (isOffline()) {
      offlineSaveWarning();
      return;
    }
    return rawSaveEventAndSendGuestUpdates(...args);
  };

  const [recurringDelete, setRecurringDelete] = useState<{
    event: CalendarEvent;
    sendUpdates?: EventDeletionNotice;
  } | null>(null);
  const [batchDelete, setBatchDelete] = useState<{
    events: CalendarEvent[];
  } | null>(null);
  const batchDeleteHasGuests = Boolean(
    batchDelete?.events.some((event) =>
      event.attendees?.some((attendee) => !attendee.self && !attendee.resource),
    ),
  );
  const deleteEventInput = (
    eventId: string,
    sendUpdates?: EventDeletionNotice,
    recurrenceScope?: "all" | "following",
  ) => ({
    operation: "delete" as const,
    eventId,
    ...(sendUpdates ? { sendUpdates } : {}),
    ...(recurrenceScope ? { recurrenceScope } : {}),
  });
  const {
    stageDelete: stageEventDelete,
    stageDeleteBatch,
    commitPendingOnLeave,
    undoLastPending,
  } = createCalendarEventDeletionController({
    pending: pendingDeleteRef,
    sequence: pendingDeleteSequence,
    canWrite: (event) =>
      !calendarMaintenanceStore.isMaintenance() &&
      eventSelectionContextRef.current.owner === sessionEmail &&
      canWriteCalendarEvent(event, deletionCalendarsRef.current),
    deleteEvent: (eventId, sendUpdates, recurrenceScope) =>
      mutateEventSerialized(
        deleteEventInput(eventId, sendUpdates, recurrenceScope),
      ),
    // The person staged this delete on the visible page; the page is already
    // hidden when it leaves, and a foreground-only Google gate refuses a write
    // without the interactive header or the UI capability cookie.
    deleteEvents: (eventIds, sendUpdates, recurrenceScope) =>
      batchDeleteEventsSerialized({
        operation: "delete",
        eventIds,
        ...(sendUpdates ? { sendUpdates } : {}),
        ...(recurrenceScope ? { recurrenceScope } : {}),
      }),
    deleteEventOnLeave: (eventId, sendUpdates, recurrenceScope) => {
      const input = deleteEventInput(eventId, sendUpdates, recurrenceScope);
      return tryCallActionKeepalive("manage-event", input, {
        headers: {
          "X-Agent-Native-Interactive": "1",
          "X-Provider-Mutation-Id": calendarProviderMutationId(input),
        },
      });
    },
    resolveStagedEventIds: (events, recurrenceScope) => {
      if (!recurrenceScope || !sessionEmail)
        return events.map((event) => event.id);
      const ids = new Set<string>();
      for (const event of events) {
        const scope = resolveOptimisticSeriesDeleteScope(
          queryClient,
          sessionEmail,
          event.id,
          recurrenceScope,
        );
        for (const id of collectDeletedSeriesEventIds(
          queryClient,
          sessionEmail,
          event.id,
          scope.deletedSeries,
          scope.truncatedSeries,
        ))
          ids.add(id);
      }
      return [...ids];
    },
    setPendingDeleteEventIds,
    setMutationError,
    translate: t,
    onLeaveSuccess: (event, result, sendUpdates, recurrenceScope) => {
      if (!sessionEmail) return;
      onEventMutationSuccess(
        result,
        deleteEventInput(event.id, sendUpdates, recurrenceScope),
        { owner: sessionEmail },
      );
    },
    onLeaveFailure: (_event, _error, stagedEventIds) => {
      if (!sessionEmail) return;
      clearDeletedEventTombstones(sessionEmail, stagedEventIds);
      invalidatePersistedCalendarEventWindows();
      void refreshCalendar();
    },
    // A staged delete leaves its event at once; Undo brings the selection back.
    onStaged: (events, stagedEventIds) => {
      deleteClickThroughPending.current = true;
      // Public's prepare is fire-and-forget; a failed mint only costs the unload
      // path, and a timed commit mints again.
      prepareUiActionCapability();
      // What is open decides, read live: the address, the popover and the editor can
      // name different ids, and a render-captured address would leave the editor up.
      const openEditor = eventSelectionContextRef.current.editTarget;
      const openIds = [
        selectedEventIdRef.current,
        eventPopoverRef.current?.eventId,
        openEditor?.mode === "edit" ? openEditor.event.id : undefined,
      ];
      const stagedIds = stagedEventIds ?? events.map((event) => event.id);
      if (
        events.length !== 1 ||
        !openIds.some((id) => typeof id === "string" && stagedIds.includes(id))
      )
        return;
      setGroupSelection(null);
      setEditTarget(null);
      if (
        compactSearchDetails &&
        compactSearchEventIdRef.current === events[0]?.id
      ) {
        setMobilePanelOpen(false);
      }
      const popoverEventId = eventPopoverRef.current?.eventId;
      if (popoverEventId && stagedIds.includes(popoverEventId)) {
        const save = eventPopoverController.closeForDelete();
        const [event] = events;
        if (event && save && openEditor?.mode === "edit")
          restoreDeletedEditsRef.current.set(event.id, async () => {
            if (!(await save())) setEditTarget(openEditor);
          });
      } else void closeEventPopoverRef.current();
      updateUrl({ eventId: null });
    },
    onUndone: ([event, ...rest]) => {
      if (!event || rest.length !== 0) return;
      undoneEventRef.current = event;
      if (
        compactSearchDetails &&
        compactSearchEventIdRef.current === event.id
      ) {
        setMobilePanelOpen(true);
      }
      updateUrl({ eventId: event.id });
      const restoreEdits = restoreDeletedEditsRef.current.get(event.id);
      restoreDeletedEditsRef.current.delete(event.id);
      void restoreEdits?.();
    },
    onDeleted: (event, result) => {
      restoreDeletedEditsRef.current.delete(event.id);
      if (
        !calendarStudioActiveRef.current ||
        eventSelectionContextRef.current.owner !== sessionEmail
      )
        return;
      const series = confirmedDeletedCalendarSeries(result);
      const truncated = confirmedTruncatedCalendarSeries(result);
      const deleted = (candidate: CalendarEvent | undefined) => {
        if (!candidate) return false;
        if (candidate.id === event.id) return true;
        if (
          truncated &&
          candidate.calendarId === truncated.calendarId &&
          candidate.recurringEventId === truncated.recurringEventId
        ) {
          const candidateStart = candidate.originalStartAt ?? candidate.startAt;
          if (
            candidateStart &&
            Date.parse(candidateStart) >=
              Date.parse(truncated.fromOriginalStartAt)
          )
            return true;
        }
        return Boolean(
          series &&
          (candidate.id === series.eventId ||
            (candidate.calendarId === series.calendarId &&
              (candidate.recurringEventId === series.recurringEventId ||
                (!candidate.recurringEventId &&
                  candidate.providerEventId === series.recurringEventId)))),
        );
      };
      const deletedId = (id: string | undefined | null) =>
        Boolean(
          id &&
          (id === event.id ||
            id === series?.eventId ||
            (id === deletionSelectionRef.current?.id &&
              deleted(deletionSelectionRef.current))),
        );
      if (deletedId(eventPopoverRef.current?.eventId)) {
        eventPopoverRef.current = null;
        eventPopoverEditableRef.current = false;
        setEventPopover(null);
      }
      setEditTarget((target) =>
        target?.mode === "edit" && deleted(target.event) ? null : target,
      );
      setSearchParams((current) => {
        const eventId = current.get("eventId");
        if (!eventId || !deletedId(eventId)) return current;
        deletedSelectionRef.current = { owner: sessionEmail, eventId };
        const next = new URLSearchParams(current);
        next.delete("eventId");
        return next;
      });
    },
  });
  const stageDelete = (
    event: CalendarEvent,
    requestedSendUpdates?: EventDeletionNotice,
  ) => {
    const sendUpdates = effectiveEventDeletionNotice(
      [event],
      requestedSendUpdates,
    );
    if (calendarMaintenanceStore.isMaintenance()) {
      setMutationError(maintenanceMessage);
      return;
    }
    if (
      askBeforeDeleting(event) &&
      (!sendUpdates ||
        (Boolean(event.recurrence?.length) && !event.recurringEventId))
    ) {
      setRecurringDelete({
        event,
        ...(sendUpdates ? { sendUpdates } : {}),
      });
    } else stageEventDelete(event, sendUpdates);
  };
  const requestSelectionDelete = (
    eventsToDelete: CalendarEvent[],
    requestedSendUpdates?: EventDeletionNotice,
  ) => {
    const [only] = eventsToDelete;
    if (only && eventsToDelete.length === 1) {
      stageDelete(only, requestedSendUpdates);
      return;
    }
    const sendUpdates = effectiveEventDeletionNotice(
      eventsToDelete,
      requestedSendUpdates,
    );
    if (!sendUpdates && eventsToDelete.some(askBeforeDeleting)) {
      setBatchDelete({ events: [...eventsToDelete] });
      return;
    }
    stageDeleteBatch(eventsToDelete, sendUpdates);
  };
  requestSelectionDeleteRef.current = requestSelectionDelete;
  commitPendingDeleteOnLeaveRef.current = commitPendingOnLeave;
  undoLastPendingDeleteRef.current = undoLastPending;

  const {
    writeCalendarVisibility,
    toggleCalendar,
    ensureSearchEventCalendarVisible,
  } = createCalendarVisibilityController({
    sessionEmail,
    calendars,
    queryClient,
    calendarStudioActiveRef,
    visibilityOwnerRef,
    visibilityGenerationRef,
    visibilityQueueRef,
    writeVisibility: (updates) => visibilityMutation.mutateAsync({ updates }),
    setMutationError,
    t,
  });

  const changeCalendarColor = createCalendarColorController({
    queryClient,
    updateCalendar: (input) => calendarMutation.mutateAsync(input),
    setMutationError,
    t,
    reconnect: (connectionId) => {
      const connection = googleConnection?.connections.find(
        (candidate) => candidate.id === connectionId,
      );
      if (connection) void connectGoogleCalendar(connection);
    },
  });

  const removeCalendarFromList = createCalendarRemoveFromListController({
    queryClient,
    removeCalendar: (input) =>
      removeCalendarFromListMutation.mutateAsync(input),
    setMutationError,
    t,
  });

  const toggleDetailsRail = () => {
    if (isMeetWithMode || (paneHidesContextPanel && !onEventPage)) return;
    if (onEventPage) {
      updateUrl({ panel: null, eventId: null });
      return;
    }
    const intent = ++eventSelectionIntentRef.current;
    const context = eventSelectionContextRef.current;
    void (async () => {
      if (detailsRailVisible && editTarget?.mode === "edit") {
        if (!(await editorBeforeCloseRef.current())) return;
        if (
          !calendarStudioActiveRef.current ||
          eventSelectionIntentRef.current !== intent ||
          eventSelectionContextRef.current.editTarget !== context.editTarget ||
          eventSelectionContextRef.current.locationKey !==
            context.locationKey ||
          eventSelectionContextRef.current.owner !== context.owner ||
          eventSelectionContextRef.current.activeTab !== context.activeTab ||
          detailsRailVisibleRef.current !== detailsRailVisible
        )
          return;
        setEditTarget(null);
      }
      if (!detailsRailVisible && eventPopoverRef.current) {
        const selection = eventPopoverRef.current;
        if (!(await closeEventPopoverRef.current(true))) return;
        if (eventSelectionIntentRef.current !== intent) return;
        selectedEventAnchorRef.current = selection;
      }
      const selection = selectedEventAnchorRef.current;
      const selectedAnchor =
        selection &&
        selection.eventId === selectedEvent?.id &&
        selection.anchor.isConnected
          ? selection.anchor
          : selectedEvent
            ? [
                ...document.querySelectorAll<HTMLElement>(
                  "[data-event-id]:not([data-calendar-swipe-pane][inert] *)",
                ),
              ].find(
                (candidate) =>
                  candidate.dataset.eventId === selectedEvent.id &&
                  candidate.getClientRects().length > 0,
              )
            : undefined;
      if (
        detailsRailVisible &&
        (!editTarget || editTarget.mode === "edit") &&
        selectedEvent &&
        selectedAnchor
      ) {
        const next = {
          eventId: selectedEvent.id,
          anchor: selectedAnchor,
        };
        eventPopoverRef.current = next;
        const canEdit = canEditCalendarEvent(selectedEvent, calendars);
        eventPopoverEditableRef.current = canEdit;
        setEditTarget(null);
        requestEditorFocus(null);
        setEventPopover(next);
      }
      const nextVisible = !detailsRailVisible;
      setDetailsRailVisible(nextVisible);
      writeContextPanelPreference(nextVisible);
    })();
  };

  const createEventCopies = (
    sources: CalendarEvent[],
    targetDay: string | null,
    targetMinute?: number,
  ) => {
    if (calendarMaintenanceStore.isMaintenance()) {
      setMutationError(maintenanceMessage);
      return;
    }
    if (isOffline()) {
      offlineSaveWarning();
      return;
    }
    const copyTarget = { calendars, defaultCalendarId };
    const plannedInputs =
      targetDay !== null && targetMinute !== undefined
        ? eventCopyInputsAtSlot(
            sources,
            { day: targetDay, minute: targetMinute },
            primaryTimeZoneId,
            copyTarget,
          )
        : eventCopyInputs(sources, targetDay, primaryTimeZoneId, copyTarget);
    if (!plannedInputs) {
      setMutationError(t("calendarStudio.changeFailed"));
      return;
    }
    const targetCalendars = sources.map(
      (source) =>
        resolveCopyTargetCalendar(source, calendars, defaultCalendarId) ??
        undefined,
    );
    const inputs = plannedInputs.map((input, index) =>
      withClientEventId(
        input,
        targetCalendars[index]?.provider ?? sources[index]?.provider,
      ),
    );
    setMutationError(null);
    // Only an occurrence of a repeat series counts: the copy drops the repeat rule,
    // so the confirmation is about the rule not coming along (see
    // calendar-event-duplicate-copy.ts).
    const seriesOccurrenceCount = sources.filter(
      (event) => event.recurringEventId,
    ).length;
    const owner = sessionEmail;
    const temporaryIds = inputs.map(
      () => `${OPTIMISTIC_COPY_ID_PREFIX}${crypto.randomUUID()}`,
    );
    if (owner) {
      inputs.forEach((input, index) => {
        const source = sources[index];
        if (!source) return;
        upsertCalendarEventWindows(
          queryClient,
          owner,
          optimisticEventCopy(
            source,
            input,
            temporaryIds[index]!,
            primaryTimeZoneId,
            targetCalendars[index],
          ),
          primaryTimeZoneId,
        );
      });
      if (inputs.length === 1) updateUrl({ eventId: temporaryIds[0]! });
    }
    const dropTemporary = (id: string) => {
      if (owner) deleteConfirmedCalendarEventWindows(queryClient, owner, id);
    };
    // A response can land before the render that shows the temporary selection, while the
    // address is still waiting to commit; that pending address counts as the selection.
    const isSelected = (id: string) =>
      selectedEventIdRef.current === id ||
      Boolean(pendingCalendarHrefRef.current?.includes(id));
    void (async () => {
      const outcomes = await Promise.allSettled(
        inputs.map(async (input, index) => {
          const temporaryId = temporaryIds[index]!;
          try {
            let saved: unknown;
            try {
              saved = await eventCopyMutation.mutateAsync(input);
            } catch (error) {
              const appEventId = input.eventId
                ? appEventIdForClientId(input.calendarId, input.eventId)
                : null;
              if (!appEventId || !isUncertainWriteError(error)) throw error;
              let found: CalendarEvent | null;
              try {
                found = await readBackCreatedEvent(appEventId);
              } catch {
                throw Object.assign(
                  new Error(t("calendarStudio.createUnconfirmed")),
                  { actionMessage: t("calendarStudio.createUnconfirmed") },
                );
              }
              if (!found) throw error;
              saved = found;
            }
            const realId =
              saved && typeof saved === "object" && "id" in saved
                ? saved.id
                : undefined;
            if (
              inputs.length === 1 &&
              typeof realId === "string" &&
              isSelected(temporaryId)
            )
              updateUrl({ eventId: realId });
          } catch (error) {
            if (isSelected(temporaryId)) updateUrl({ eventId: null });
            throw error;
          } finally {
            dropTemporary(temporaryId);
          }
        }),
      );
      const failure = outcomes.find(
        (outcome): outcome is PromiseRejectedResult =>
          outcome.status === "rejected",
      );
      if (outcomes.some((outcome) => outcome.status === "fulfilled")) {
        const duplicateToast = calendarEventDuplicateToast(t, {
          seriesOccurrenceCount,
        });
        if (duplicateToast) {
          sonnerToast(duplicateToast.title, {
            description: duplicateToast.message,
          });
        }
      }
      if (failure) {
        const message =
          actionErrorMessage(failure.reason) ??
          t("calendarStudio.changeFailed");
        setMutationError(message);
        sonnerToast.error(message);
      }
    })();
  };
  // Every paste path resolves the clipboard through this one place, so a read
  // that invalidates the remembered copy also clears the advertised paste
  // count, and a stale read cannot disable a newer copy.
  const resolveCopiedEventsForPaste = (
    copied: { events: CalendarEvent[]; text: string },
    text: string,
  ) => {
    const { events, invalidated } = resolvePastedEvents(
      copiedEventsRef,
      text,
      copied,
    );
    if (invalidated) setCopiedEventCount(0);
    return events;
  };
  // A copied hold pastes as a time range added to its availability; anything else pastes as an
  // event copy.
  const pasteResolvedEvents = (
    events: CalendarEvent[],
    target: { day: string; minute?: number },
  ) => {
    if (isOffline()) {
      offlineSaveWarning();
      return;
    }
    const { holds, others } = splitCopiedHolds(events);
    if (holds.length > 0) {
      const updates = holdPasteUpdates(
        holds,
        holdGroups,
        target.minute === undefined
          ? { day: target.day }
          : { day: target.day, minute: target.minute },
        primaryTimeZoneId,
      );
      if (!updates) {
        setMutationError(t("calendarStudio.changeFailed"));
      } else {
        void Promise.all(
          updates.map((update) =>
            updateHoldGroup({ id: update.id, timeRanges: update.timeRanges }),
          ),
        ).catch((error: unknown) => {
          const message =
            actionErrorMessage(error) ?? t("calendarStudio.changeFailed");
          setMutationError(message);
          sonnerToast.error(message);
        });
      }
    }
    if (others.length > 0) {
      createEventCopies(others, target.day, target.minute);
    }
  };
  const pasteCopiedEventsAt = (date: Date, minute: number) => {
    const copied = copiedEventsRef.current;
    if (!copied) return;
    void Promise.resolve()
      .then(() => navigator.clipboard.readText())
      .then((text) => {
        const events = resolveCopiedEventsForPaste(copied, text);
        if (!events) return;
        pasteResolvedEvents(events, { day: dateKey(date), minute });
      })
      .catch(() => {
        if (copiedEventsRef.current !== copied) return;
        pasteResolvedEvents(copied.events, { day: dateKey(date), minute });
      });
  };
  const canCopyEvent = (event: CalendarEvent) =>
    event.id !== CREATE_PLACEHOLDER_EVENT_ID && canCopyCalendarEvent(event);
  const clipboardOwner = sessionEmail;
  const clipboardController = createCalendarClipboardController({
    sequence: clipboardWriteSequenceRef,
    // Same locale and hour cycle the grid prints, so a copied event reads the way the person sees it.
    copyFormat: {
      locale: dateQueryLocale,
      hourCycle: timeFormatHourCycle,
      timeZone: primaryTimeZoneId,
    },
    writeText: (text) => navigator.clipboard.writeText(text),
    remember: (copied, text) => {
      copiedEventsRef.current = { events: copied, text };
      setCopiedEventCount(copied.length);
    },
    stageCut: (events) => stageDeleteBatch(events, undefined, undefined, "cut"),
    announceCopy: (copied) => {
      if (copied.length > 1) {
        sonnerToast(
          t("calendarStudio.eventsCopiedToClipboard", {
            count: copied.length,
          }),
        );
        return;
      }
      const title = copied[0]?.title;
      sonnerToast(
        t("calendarStudio.eventCopiedToClipboard"),
        title
          ? { description: t("calendarStudio.copiedEventTitle", { title }) }
          : undefined,
      );
    },
    reportError: () => {
      const message = t("calendarStudio.copyFailed");
      setMutationError(message);
      sonnerToast.error(message);
    },
    captureCurrent: () => {
      const isCurrent = captureCalendarSelectionContext({
        eventSelectionContextRef,
        eventSelectionIntentRef,
        calendarStudioActiveRef,
      });
      return () => clipboardOwnerRef.current === clipboardOwner && isCurrent();
    },
    canCopy: canCopyEvent,
    canCut: (event) => canEditCalendarEvent(event, calendars),
  });
  const copyEventToClipboard = (event: CalendarEvent) => {
    void clipboardController.copy([event]);
  };
  const cutEventToClipboard = (event: CalendarEvent) => {
    void clipboardController.cut([event]);
  };
  const pasteCopiedEventsRef = useRef<(event: ClipboardEvent) => void>(
    () => {},
  );
  pasteCopiedEventsRef.current = (event) => {
    const copied = copiedEventsRef.current;
    const target = event.target;
    if (
      !copied ||
      settingsRouteActive ||
      (target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)))
    ) {
      return;
    }
    const events = resolveCopiedEventsForPaste(
      copied,
      event.clipboardData?.getData("text/plain") ?? "",
    );
    if (!events) return;
    event.preventDefault();
    pasteResolvedEvents(events, { day: selectedDateKey });
  };
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) =>
      pasteCopiedEventsRef.current(event);
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, []);

  const requestEditorFocus = (target: FocusEditorTarget | null) => {
    setTitleFocusRequest((request) => (target === "title" ? request + 1 : 0));
    setCalendarFocusRequest((request) =>
      target === "calendar" ? request + 1 : 0,
    );
    setAttendeeFocusRequest((request) =>
      target === "attendee" ? request + 1 : 0,
    );
    // The rail's description and location rows open the editor asking for this
    // target; without the branch the request stayed 0 and the caret never moved.
    // These two requests are not cleared by later targets: the click that opens
    // the editor can also run the row's own selection path, and resetting here
    // wiped the request before the editor mounted.
    setDescriptionFocusRequest((request) =>
      target === "description" ? request + 1 : request,
    );
    setLocationFocusRequest((request) =>
      target === "location" ? request + 1 : 0,
    );
    setDateFocusRequest((request) => (target === "date" ? request + 1 : 0));
    setEndFocusRequest((request) => (target === "end" ? request + 1 : 0));
    setAllDayFocusRequest((request) => (target === "allDay" ? request + 1 : 0));
    setTimeZoneFocusRequest((request) =>
      target === "timeZone" ? request + 1 : 0,
    );
    setTimeFocusRequest((request) =>
      target === "time" || target === "start" ? request + 1 : request,
    );
    setRecurrenceFocusRequest((request) =>
      target === "recurrence" ? request + 1 : request,
    );
    setReminderFocusRequest((request) =>
      target === "reminders" ? request + 1 : 0,
    );
    setConferencingFocusRequest((request) =>
      target === "conferencing" ? request + 1 : request,
    );
    setLinksFocusRequest((request) =>
      target === "links" ? request + 1 : request,
    );
  };

  const eventSelectionDate = (event: CalendarEvent) =>
    selectionDate(
      event,
      dateKey(getEventStartDate(event, primaryTimeZoneId)),
      selectedDateKey,
      range,
      primaryTimeZoneId,
    );

  const {
    captureEventReplacementSelection,
    openEventEditor,
    selectAgendaEvent,
    selectSearchEvent,
    openEventPopover,
    openEventPopoverEditor,
  } = createCalendarEventSelectionController({
    eventSelectionIntentRef,
    eventSelectionContextRef,
    calendarStudioActiveRef,
    selectedEventAnchorRef,
    eventPopoverRef,
    eventPopoverEditableRef,
    closeEventPopoverRef,
    editorBeforeCloseRef,
    detailsRailVisibleRef,
    detailsRailVisible,
    editTarget,
    calendars,
    commitPopoverTitle,
    setDetailsRailVisible,
    setActiveTab,
    setEditTarget,
    setEventPopover,
    setMobilePanelOpen,
    requestEditorFocus,
    eventSelectionDate,
    updateUrl,
    ensureSearchEventCalendarVisible,
    captureEditorOpener,
    beforeChangePanel: confirmLeaveSchedulingDraft,
    navigateToSearchEvent: (event, switchDate) => {
      const revealInCalendar =
        compactSearchDetails && location.pathname === "/search";
      const search = new URLSearchParams(calendarViewSearch);
      if (revealInCalendar) {
        search.delete("q");
        compactSearchEventIdRef.current = event.id;
      }
      const changeDate =
        switchDate ||
        revealInCalendar ||
        eventSelectionDate(event) !== selectedDateKey;
      const eventDate = getEventStartDate(event, primaryTimeZoneId);
      const gridDate =
        revealInCalendar && portraitPhone && mode === "week" && !event.allDay
          ? addDays(eventDate, 1)
          : eventDate;
      const revealDate = calendarSearchRevealDate({
        eventDate: dateKey(gridDate),
        selectedDateKey,
        changeDate,
      });
      const stripStart =
        revealInCalendar && mode === "week" ? revealDate : undefined;
      if (stripStart) phoneWeekRestartKeyRef.current = stripStart;
      navigate(
        calendarEventFromSearchHref(search.toString(), {
          date: revealDate,
          id: event.id,
        }),
        {
          state: {
            selectedSearchEvent: event,
            alignWeekDate: changeDate ? stripStart : searchAlignedDate,
          },
        },
      );
    },
  });
  // An event already open in the floating panel is edited there; the docked
  // editor would dock a panel the person keeps floating.
  const openSelectedEventEditor = (
    event: CalendarEvent,
    focus?: FocusEditorTarget,
  ) => {
    const popover = eventPopoverRef.current;
    return popover?.eventId === event.id
      ? openEventPopoverEditor(event, popover.anchor, focus)
      : openEventEditor(event, focus);
  };
  openEventEditorRef.current = openSelectedEventEditor;

  // A reload or browser Back lands on an event address without a click, so the panel follows the
  // address: it opens the event the URL names (in-app selections push, and open their own panel).
  const revealedQueryEventIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    const queryEventId = searchParams.get("eventId") ?? undefined;
    if (!queryEventId) {
      const previousEventId = revealedQueryEventIdRef.current;
      revealedQueryEventIdRef.current = undefined;
      if (!previousEventId || previousEventId === selectedEventId) return;
      if (
        navigationType === "POP" &&
        autosavedCreateEventIdRef.current === previousEventId
      )
        backedOutCreateEventIdRef.current = previousEventId;
      if (eventPopoverRef.current?.eventId === previousEventId) {
        eventPopoverRef.current = null;
        eventPopoverEditableRef.current = false;
        setEventPopover(null);
      }
      setEditTarget((target) =>
        target?.mode === "edit" && target.event.id === previousEventId
          ? null
          : target,
      );
      return;
    }
    backedOutCreateEventIdRef.current = null;
    if (revealedQueryEventIdRef.current === queryEventId) return;
    if (!selectedEvent || selectedEvent.id !== queryEventId) return;
    revealedQueryEventIdRef.current = queryEventId;
    if (
      agentThreadId ||
      eventPopover?.eventId === queryEventId ||
      eventPopoverRef.current?.eventId === queryEventId ||
      (editTarget?.mode === "edit" && editTarget.event.id === queryEventId) ||
      (!mobileSidebar && paneHidesContextPanel && !onEventPage)
    )
      return;
    setDetailsRailVisible(true);
    setActiveTab("current");
    setMobilePanelOpen(true);
  }, [
    searchParams,
    navigationType,
    selectedEventId,
    selectedEvent,
    agentThreadId,
    eventPopover,
    editTarget,
    mobileSidebar,
    paneHidesContextPanel,
    onEventPage,
  ]);
  const visitedLocationKeyRef = useRef(location.key);
  const groupSelectionLocationKeyRef = useRef(location.key);
  useEffect(() => {
    if (groupSelectionLocationKeyRef.current === location.key) return;
    groupSelectionLocationKeyRef.current = location.key;
    if (navigationType !== "POP") return;
    const next = readCalendarGroupSelection(location.search);
    setGroupSelectionState((current) => {
      if (current === null && next === null) return current;
      if (
        current !== null &&
        next !== null &&
        current.length === next.length &&
        current.every((id, index) => id === next[index])
      )
        return current;
      return next;
    });
  }, [location.key, location.search, navigationType]);
  useEffect(() => {
    if (visitedLocationKeyRef.current === location.key) return;
    visitedLocationKeyRef.current = location.key;
    if (navigationType !== "POP") return;
    const draftAddress = location.pathname === "/event/create";
    const openEditEvent = editTarget?.mode === "edit";
    const openCreateDraft =
      editTarget?.mode === "create" &&
      !draftAddress &&
      !isMeetWithMode &&
      !editTarget.agentDraft;
    if (
      selectedEventId ||
      agentThreadId ||
      (!eventPopover && !openEditEvent && !openCreateDraft)
    )
      return;
    const intent = ++eventSelectionIntentRef.current;
    void (async () => {
      if (eventPopover && !(await closeEventPopoverRef.current(true))) return;
      if (editTarget && !(await editorBeforeCloseRef.current())) return;
      if (
        !calendarStudioActiveRef.current ||
        eventSelectionIntentRef.current !== intent
      )
        return;
      setEditTarget(null);
    })();
  }, [
    navigationType,
    location.key,
    location.pathname,
    selectedEventId,
    agentThreadId,
    eventPopover,
    editTarget,
    isMeetWithMode,
  ]);
  const tabletCreatedEventId = location.state?.tabletCreatedEventId;
  const addressPanelHandledKeyRef = useRef<string | null>(null);
  // A deep link whose single-event read showed the Try again error keeps the
  // detail panel when the retry answers, instead of jumping into the editor.
  const detailReadRetriedKeyRef = useRef<string | null>(null);
  if (selectedEventQuery.isError || selectedEventQuery.failureCount > 0)
    detailReadRetriedKeyRef.current = location.key;
  useEffect(() => {
    const restoreTabletEditor =
      portraitTabletEditor &&
      Boolean(selectedEventId) &&
      tabletCreatedEventId === selectedEventId;
    if (navigationType !== "POP" && !restoreTabletEditor) return;
    if (addressPanelHandledKeyRef.current === location.key) return;
    // An address that names an agent thread asked for the agent panel; the event stays selected beside it.
    if (
      location.pathname === "/event/create" ||
      !selectedEventId ||
      agentThreadId
    ) {
      addressPanelHandledKeyRef.current = location.key;
      return;
    }
    // Editability needs the calendar list, which can arrive after the event itself.
    if (
      !hasCalendarData ||
      !selectedEvent ||
      selectedEvent.id !== selectedEventId
    )
      return;
    addressPanelHandledKeyRef.current = location.key;
    if (detailReadRetriedKeyRef.current === location.key) {
      setDetailsRailVisible(true);
      setActiveTab("current");
      setMobilePanelOpen(true);
      return;
    }
    if (
      eventPopover?.eventId === selectedEventId ||
      editTarget?.mode === "create" ||
      (editTarget?.mode === "edit" && editTarget.event.id === selectedEventId)
    )
      return;
    if (restoreTabletEditor && selectedEventEditable) {
      setTitleFocusRequest(0);
      setActiveTab("current");
      setMobilePanelOpen(true);
      setEditTarget({ mode: "edit", event: selectedEvent, justCreated: true });
      return;
    }
    void openEventEditor(selectedEvent, null, { preserveAddress: true });
  }, [
    portraitTabletEditor,
    tabletCreatedEventId,
    selectedEventEditable,
    navigationType,
    location.key,
    location.pathname,
    selectedEventId,
    selectedEvent,
    hasCalendarData,
    agentThreadId,
    eventPopover,
    editTarget,
  ]);

  const createEventAddressHandledKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (navigationType !== "POP") return;
    if (location.pathname !== "/event/create" || !selectedEventId) return;
    if (createEventAddressHandledKeyRef.current === location.key) return;
    if (
      !hasCalendarData ||
      !selectedEvent ||
      selectedEvent.id !== selectedEventId
    )
      return;
    if (
      editTarget?.mode === "edit" &&
      editTarget.event.id === selectedEventId
    ) {
      createEventAddressHandledKeyRef.current = location.key;
      return;
    }
    if (editTarget?.mode === "create" && editTarget.agentDraft) {
      createEventAddressHandledKeyRef.current = location.key;
      return;
    }
    if (!selectedEventEditable) return;
    createEventAddressHandledKeyRef.current = location.key;
    if (editTarget?.mode === "create")
      setEditorDiscardKey((value) => value + 1);
    setDetailsRailVisible(true);
    setActiveTab("current");
    setMobilePanelOpen(true);
    setEditTarget({ mode: "edit", event: selectedEvent });
  }, [
    navigationType,
    location.key,
    location.pathname,
    selectedEventId,
    selectedEvent,
    selectedEventEditable,
    hasCalendarData,
    editTarget,
  ]);

  const commandMenuPopKeyRef = useRef(location.key);
  useEffect(() => {
    if (commandMenuPopKeyRef.current === location.key) return;
    commandMenuPopKeyRef.current = location.key;
    if (navigationType !== "POP") return;
    dismissCommandMenu();
    setCommandReturnToSettings(null);
  }, [location.key, navigationType]);

  const writeInlineEventUpdate = async (
    event: CalendarEvent,
    fields: CalendarInlineUpdate,
    decision?: CalendarInlineDecision,
  ) => {
    const { transparency, visibility, ...otherFields } = fields;
    const openedTitle = event.titleMissing ? "" : event.title;
    setMutationError(null);
    try {
      const saved = await mutateEventTitleSerialized({
        operation: "update",
        eventId: event.id,
        ...otherFields,
        ...(transparency !== undefined ? { transparency } : {}),
        ...(visibility !== undefined ? { visibility } : {}),
        ...(decision ? { sendUpdates: decision.sendUpdates } : {}),
        ...(decision &&
        decision.scope !== "single" &&
        event.eventType !== "birthday"
          ? { recurrenceScope: decision.scope }
          : fields.title !== undefined
            ? { expectedTitles: [event.titleMissing ? "" : event.title] }
            : {}),
      });
      if (typeof fields.title === "string") {
        const undo = committedTitleUndo({
          eventId: event.id,
          openedTitle,
          savedTitle: fields.title,
          saved: true,
          ...(decision && decision.scope !== "single"
            ? { recurrenceScope: decision.scope }
            : {}),
        });
        if (undo) lastCommittedTitleUndoRef.current = undo;
      }
      queryClient.setQueriesData<CalendarPayload>(
        { queryKey: ["action", "list-events"] },
        (current) =>
          current
            ? {
                ...current,
                events: current.events.map((item) =>
                  item.id === event.id ||
                  (decision?.scope === "all" &&
                    item.calendarId === event.calendarId &&
                    ((item.recurringEventId ?? item.id) ===
                      (event.recurringEventId ?? event.id) ||
                      item.id === (saved as CalendarEvent).id))
                    ? {
                        ...item,
                        ...otherFields,
                        ...(transparency !== undefined ? { transparency } : {}),
                        ...(visibility !== undefined ? { visibility } : {}),
                      }
                    : item,
                ),
              }
            : current,
      );
      return true;
    } catch (error) {
      setMutationError(
        calendarEventWriteErrorMessage(error, t) ??
          t("calendarStudio.changeFailed"),
      );
      return false;
    }
  };

  const commitInlineEventUpdate = async (
    event: CalendarEvent,
    fields: CalendarInlineUpdate,
  ) => {
    if (!canEditCalendarEvent(event, calendars) || event.readOnly === true)
      return false;
    return commitInlineFields(event, fields);
  };

  const updateEventFields = (
    event: CalendarEvent,
    fields: CalendarEventFieldUpdate,
  ) => commitInlineEventUpdate(event, fields);

  const updateEventTitle = async (event: CalendarEvent, title: string) => {
    const nextTitle = title.trim();
    const currentTitle = event.titleMissing ? "" : event.title;
    if (nextTitle === currentTitle) return true;
    return (
      (await commitInlineEventUpdate(event, { title: nextTitle })) !== false
    );
  };

  const goToAdjacentInstance = async (
    event: CalendarEvent | null | undefined,
  ) => {
    if (!event) return;
    navigate(
      calendarEventFromSearchHref(calendarViewSearch, {
        date: dateKey(getEventStartDate(event, primaryTimeZoneId)),
        id: event.id,
      }),
      { state: { selectedSearchEvent: event } },
    );
    void ensureSearchEventCalendarVisible(event);
    const deadline = Date.now() + 3000;
    let anchor: HTMLElement | null = null;
    while (!anchor && Date.now() < deadline) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      anchor = document.querySelector<HTMLElement>(
        `[data-event-id="${CSS.escape(event.id)}"]:not([data-calendar-swipe-pane][inert] *)`,
      );
    }
    if (anchor) {
      anchor.scrollIntoView({ block: "nearest", inline: "nearest" });
      await openEventPopover(event, anchor);
    } else {
      await selectSearchEvent(event, true);
    }
  };

  const respondToEvent = async (
    event: CalendarEvent,
    responseStatus: "accepted" | "declined" | "tentative",
    responseComment?: string,
    scope?: "single" | "all",
    source: "respond" | "edit-note" = "respond",
  ) => {
    if (!canRespondToCalendarEvent(event, calendars)) return false;
    const attendees = event.attendees;
    if (!attendees) return false;
    const selfAttendee = attendees.find((attendee) => attendee.self);
    // Editing the note is an explicit request to open the dialog even when the
    // answer and the note are unchanged, so it is not subject to the no-op
    // guard a plain answer click is.
    if (
      !selfAttendee ||
      (source !== "edit-note" &&
        !shouldUpdateRsvp(selfAttendee.responseStatus, responseStatus) &&
        responseComment === undefined)
    )
      return false;
    if (
      scope === undefined &&
      shouldAskWhereResponseApplies(
        calendarData?.events ?? [],
        event,
        responseComment !== undefined && responseComment.length > 0,
        source,
        responseStatus,
      )
    ) {
      setPendingRsvpResponseSave({
        revision: nextRsvpResponseRevision(),
        event,
        selfResponseStatus: responseStatus,
        source,
        eventTitle: event.title,
        ...(calendarRsvpOrganizerName(event)
          ? { organizerName: calendarRsvpOrganizerName(event) as string }
          : {}),
        ...(responseComment
          ? { initialNote: responseComment }
          : selfAttendee.comment
            ? { initialNote: selfAttendee.comment }
            : {}),
      });
      setRsvpResponseOpen(true);
      return true;
    }
    const rollback = await updateCachedRsvp(
      queryClient,
      event.id,
      responseStatus,
      scope === "all" ? "all" : "single",
    );
    try {
      await mutateEventSerialized(
        scope !== undefined
          ? confirmedRsvpResponseInput(event, {
              status: responseStatus,
              scope,
              note: responseComment ?? "",
            })
          : {
              operation: "update",
              eventId: event.id,
              selfResponseStatus: responseStatus,
              ...(responseComment !== undefined
                ? { selfResponseComment: responseComment }
                : {}),
              sendUpdates: "none",
            },
      );
      rollback.commit();
      const answerToast = calendarRsvpAnswerToast({
        status: responseStatus,
        organizerName: calendarRsvpOrganizerName(event),
        t,
      });
      sonnerToast(answerToast.title, {
        description: answerToast.description,
        position: "bottom-right",
        closeButton: true,
      });
      if (
        shouldDeselectAfterRsvp(
          calendarViewSettings.showDeclinedEvents,
          responseStatus,
        )
      ) {
        void closeEventPopoverRef.current();
        setGroupSelection(null);
        if (selectedEventIdRef.current === event.id)
          updateUrl({ eventId: null });
      }
      return true;
    } catch (error) {
      rollback();
      sonnerToast.error(
        actionErrorMessage(error) ?? t("calendarStudio.changeFailed"),
      );
      return false;
    }
  };

  const editRsvpResponseNote = (event: CalendarEvent) => {
    const answer = rsvpNoteEditAnswer(event);
    if (!answer) return;
    void respondToEvent(event, answer, undefined, undefined, "edit-note");
  };

  const setEventAvailability = async (
    event: CalendarEvent,
    transparency: "opaque" | "transparent",
  ) => {
    if (!canWriteCalendarEvent(event, calendars)) return;
    setMutationError(null);
    try {
      await mutateEventSerialized({
        operation: "update",
        eventId: event.id,
        transparency,
      });
    } catch (error) {
      setMutationError(
        actionErrorMessage(error) ?? t("calendarStudio.changeFailed"),
      );
    }
  };

  const blockEventOnCalendar = (
    event: CalendarEvent,
    destinationCalendarId: string,
    scope: EventBlockScope,
    details: EventBlockDetails,
  ) => {
    if (
      !blockingDestinations.some(
        (destination) => destination.id === destinationCalendarId,
      )
    ) {
      setMutationError(t("calendarStudio.blockDestinationUnavailable"));
      return;
    }
    if (event.calendarId === destinationCalendarId) {
      setMutationError(t("calendarStudio.chooseDifferentBlockCalendar"));
      return;
    }
    setMutationError(null);
    eventBlockMutation.mutate(
      {
        operation: "block",
        eventId: event.id,
        destinationCalendarId,
        scope,
        details,
      },
      {
        onSuccess: (result: unknown) => {
          const destination = blockingDestinations.find(
            (candidate) => candidate.id === destinationCalendarId,
          );
          // The rule is persisted before the copies are attempted, and the action returns normally with counts
          // even when every copy failed. Read them instead of assuming success (CEN-calendar-2-044).
          const outcome = classifyCalendarBlockResult(result);
          if (outcome.kind === "failed") {
            sonnerToast.error(t("calendarStudio.eventBlockFailed"), {
              description: t("calendarStudio.eventBlockFailedMessage"),
            });
            return;
          }
          if (outcome.kind === "partial") {
            sonnerToast.warning(t("calendarStudio.eventBlockIncomplete"), {
              description: t("calendarStudio.eventBlockIncompleteMessage", {
                failed: outcome.failed,
              }),
            });
            return;
          }
          if (outcome.kind === "unknown") {
            sonnerToast.error(t("calendarStudio.eventBlockFailed"), {
              description: t("calendarStudio.eventBlockFailedMessage"),
            });
            return;
          }
          sonnerToast.success(
            destination
              ? t("calendarStudio.eventBlockedOnNamed", {
                  calendar: destination.name,
                })
              : t("calendarStudio.eventBlockedOnCalendar"),
            {
              // Source eventBlockingTitle carries the appearance message
              // (eventDetailAppearanceMessage / eventBusyAppearanceMessage).
              description: t(
                details === "busy-only"
                  ? "calendarStudio.eventBlockedBusyMessage"
                  : "calendarStudio.eventBlockedDetailsMessage",
              ),
            },
          );
        },
      },
    );
  };

  const removeEventBlock = (
    event: CalendarEvent,
    destinationCalendarId: string,
  ) => {
    if (
      !blockingDestinations.some(
        (destination) => destination.id === destinationCalendarId,
      )
    ) {
      setMutationError(t("calendarStudio.blockDestinationUnavailable"));
      return;
    }
    setMutationError(null);
    eventBlockMutation.mutate(
      {
        operation: "remove",
        eventId: event.id,
        destinationCalendarId,
        scope: "this-event",
      },
      {
        onSuccess: () => {
          const destination = blockingDestinations.find(
            (candidate) => candidate.id === destinationCalendarId,
          );
          sonnerToast.success(
            destination
              ? t("calendarStudio.eventUnblockedFromNamed", {
                  calendar: destination.name,
                })
              : t("calendarStudio.eventUnblockedOnCalendar"),
            {
              // Source unblockEventToast.message.
              description: t("calendarStudio.eventUnblockedMessage"),
            },
          );
        },
      },
    );
  };

  const joinMeetingWithToast = (
    event: CalendarEvent | undefined,
    url: string,
  ) => {
    let provider: string | undefined;
    try {
      provider = meetingProviderName(url);
    } catch {
      provider = undefined;
    }
    sonnerToast.info(
      provider
        ? t("calendarStudio.joiningProviderMeetingTitle", { provider })
        : t("calendarStudio.joiningMeetingTitle"),
      event ? { description: `“${event.title}”` } : undefined,
    );
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const goToSeriesNeighbor = async (direction: SeriesDirection) => {
    if (!selectedEvent?.recurringEventId) return;
    setMutationError(null);
    const isCurrent = captureCalendarSelectionContext({
      eventSelectionContextRef,
      eventSelectionIntentRef,
      calendarStudioActiveRef,
    });
    try {
      const payload = await callInteractiveAction<{
        event: CalendarEvent | null;
      }>(
        "get-adjacent-event-instance",
        {
          eventId: selectedEvent.id,
          direction: direction === "next" ? "after" : "before",
        },
        { method: "GET" },
      );
      if (!isCurrent()) return;
      if (payload.event) {
        await goToAdjacentInstance(payload.event);
      } else {
        sonnerToast.warning(
          t("calendarStudio.repeatEventInstanceDeletedTitle"),
          {
            description: t("calendarStudio.repeatEventInstanceDeletedMessage"),
          },
        );
      }
    } catch (error) {
      if (!isCurrent()) return;
      setMutationError(
        actionErrorMessage(error) ?? t("calendarStudio.seriesLookupFailed"),
      );
    }
  };

  const setEventColor = async (
    event: CalendarEvent,
    colorId: GoogleEventColorId | null,
  ) => {
    if (!canWriteCalendarEvent(event, calendars)) {
      return;
    }
    setMutationError(null);
    try {
      await mutateEventSerialized({
        operation: "update",
        eventId: event.id,
        colorId,
      });
    } catch (error) {
      setMutationError(
        actionErrorMessage(error) ?? t("calendarStudio.changeFailed"),
      );
    }
  };

  const setEventType = async (
    events: CalendarEvent[],
    eventType: CalendarEventUpdateType,
  ) => {
    const writable = events.filter((event) =>
      canWriteCalendarEvent(event, calendars),
    );
    if (writable.length === 0) return;
    setMutationError(null);
    try {
      for (const event of writable) {
        await mutateEventSerialized({
          operation: "update",
          eventId: event.id,
          eventType,
        });
      }
    } catch (error) {
      setMutationError(
        actionErrorMessage(error) ?? t("calendarStudio.changeFailed"),
      );
    }
  };

  const persistEventMove = async (
    event: CalendarEvent,
    startAt: string,
    endAt: string,
    sendUpdates?: "all" | "externalOnly",
    recurrenceScope?: "all" | "following",
    allDay?: boolean,
    resizeAnchor?: HTMLElement,
  ) => {
    if (!canWriteCalendarEvent(event, calendars))
      return t("calendarStudio.changeFailed");
    const isCurrent = captureCalendarSelectionContext({
      eventSelectionContextRef,
      eventSelectionIntentRef,
      calendarStudioActiveRef,
    });
    const finishReplacementSelection = captureEventReplacementSelection(
      event.id,
      selectedEventId === event.id,
    );
    setMutationError(null);
    const queryKey = ["action", "list-events"] as const;
    await queryClient.cancelQueries({ queryKey });
    const previousQueries = queryClient.getQueriesData<CalendarPayload>({
      queryKey,
    });
    const movedFields = movedEventFields(
      event,
      startAt,
      endAt,
      primaryTimeZoneId,
      allDay,
    );
    queryClient.setQueriesData<CalendarPayload>({ queryKey }, (current) => {
      if (!current) return current;
      let changed = false;
      const nextEvents = current.events.map((currentEvent) => {
        if (currentEvent.id !== event.id) return currentEvent;
        changed = true;
        return { ...currentEvent, ...movedFields };
      });
      return changed ? { ...current, events: nextEvents } : current;
    });

    const turn = moveWriteTurnRef.current;
    let releaseTurn: () => void = () => {};
    moveWriteTurnRef.current = new Promise<void>((resolve) => {
      releaseTurn = resolve;
    });
    try {
      await turn;
      const saved = await mutateEventSerialized({
        operation: "update",
        eventId: event.id,
        startAt,
        endAt,
        ...(allDay !== undefined && allDay !== event.allDay
          ? {
              allDay,
              ...(!allDay && !event.startTimeZone && !event.endTimeZone
                ? { timeZone: primaryTimeZoneId }
                : {}),
              ...(event.provider === "google_calendar" &&
              (allDay ||
                calendars.find((calendar) => calendar.id === event.calendarId)
                  ?.defaultReminders !== undefined)
                ? { remindersUseDefault: !allDay }
                : {}),
            }
          : {}),
        ...(sendUpdates ? { sendUpdates } : {}),
        ...(recurrenceScope ? { recurrenceScope } : {}),
      }).finally(releaseTurn);
      if (
        saved &&
        typeof saved === "object" &&
        "id" in saved &&
        typeof saved.id === "string" &&
        "calendarId" in saved &&
        saved.calendarId === event.calendarId
      ) {
        const savedEvent = saved as CalendarEvent;
        if (recurrenceScope === "following")
          finishReplacementSelection(savedEvent);
        if (
          resizeAnchor?.isConnected &&
          eventPopoverRef.current?.eventId !== savedEvent.id &&
          isCurrent()
        ) {
          void openEventPopover(savedEvent, resizeAnchor, {
            keepGridFocus: true,
            anchoredPopover: eventPanelFloats,
          });
        }
      }
      return true;
    } catch (error) {
      for (const [key, previous] of previousQueries) {
        const previousEvent = previous?.events.find(
          (candidate) => candidate.id === event.id,
        );
        if (!previousEvent) continue;
        queryClient.setQueryData<CalendarPayload>(key, (current) => {
          if (!current) return current;
          let changed = false;
          const nextEvents = current.events.map((currentEvent) => {
            if (
              currentEvent.id !== event.id ||
              currentEvent.startAt !== startAt ||
              currentEvent.endAt !== endAt
            ) {
              return currentEvent;
            }
            changed = true;
            return {
              ...currentEvent,
              startAt: previousEvent.startAt,
              endAt: previousEvent.endAt,
              allDay: previousEvent.allDay,
              startDate: previousEvent.startDate,
              endDate: previousEvent.endDate,
            };
          });
          return changed
            ? markCalendarEventWindowIncomplete({
                ...current,
                events: nextEvents,
              })
            : current;
        });
      }
      setMutationError(null);
      const message =
        calendarEventWriteErrorMessage(error, t) ??
        t("calendarStudio.changeFailed");
      if (sendUpdates === undefined)
        sonnerToast.error(message, { id: "calendar-event-move-failed" });
      return message;
    }
  };

  const moveEventAfterRecurrence = (
    event: CalendarEvent,
    startAt: string,
    endAt: string,
    recurrenceScope?: "all" | "following",
    allDay?: boolean,
    resizeAnchor?: HTMLElement,
  ) => {
    if (
      event.provider === "google_calendar" &&
      event.organizerSelf &&
      event.attendees?.some((attendee) => !attendee.self && !attendee.resource)
    ) {
      setPendingGuestMoves((moves) => [
        ...moves,
        {
          event,
          startAt,
          endAt,
          ...(recurrenceScope === undefined ? {} : { recurrenceScope }),
          ...(allDay === undefined ? {} : { allDay }),
          ...(resizeAnchor === undefined ? {} : { resizeAnchor }),
        },
      ]);
      return;
    }
    void persistEventMove(
      event,
      startAt,
      endAt,
      undefined,
      recurrenceScope,
      allDay,
      resizeAnchor,
    );
  };

  const moveEvent = (
    event: CalendarEvent,
    startAt: string,
    endAt: string,
    allDay?: boolean,
    resizeAnchor?: HTMLElement,
  ) => {
    if (event.id === CREATE_PLACEHOLDER_EVENT_ID) {
      previewDraftTime(event, startAt, endAt, allDay);
      return;
    }
    if (!canWriteCalendarEvent(event, calendars)) return;
    if (isOffline()) {
      offlineSaveWarning();
      return;
    }
    // A whole-series event has no occurrence id: moving the series chip moves every occurrence,
    // so the write carries the series scope instead of being refused as an unscoped series move.
    if (!event.recurringEventId && event.recurrence?.length) {
      moveEventAfterRecurrence(
        event,
        startAt,
        endAt,
        "all",
        allDay,
        resizeAnchor,
      );
      return;
    }
    if (
      event.recurringEventId &&
      !(
        groupSelection &&
        groupSelection.length > 1 &&
        groupSelection.includes(event.id)
      )
    ) {
      const dayChange =
        (allDay !== undefined && allDay !== event.allDay) ||
        recurringMoveChangesDay(event, startAt, endAt, primaryTimeZoneId);
      if (
        event.provider === "google_calendar" &&
        event.organizerSelf &&
        event.attendees?.some(
          (attendee) => !attendee.self && !attendee.resource,
        )
      ) {
        setPendingGuestMoves((moves) => [
          ...moves,
          {
            event,
            startAt,
            endAt,
            recurring: true,
            dayChange,
            ...(allDay === undefined ? {} : { allDay }),
            ...(resizeAnchor === undefined ? {} : { resizeAnchor }),
          },
        ]);
        return;
      }
      setPendingRecurringMoves((moves) => [
        ...moves,
        {
          event,
          startAt,
          endAt,
          dayChange,
          ...(allDay === undefined ? {} : { allDay }),
          ...(resizeAnchor === undefined ? {} : { resizeAnchor }),
        },
      ]);
      return;
    }
    moveEventAfterRecurrence(
      event,
      startAt,
      endAt,
      undefined,
      allDay,
      resizeAnchor,
    );
  };

  const removeEvent = (event: CalendarEvent) => {
    if (!canWriteCalendarEvent(event, calendars)) {
      const blocked = calendarEventDeletionBlockedToast(t, 1);
      sonnerToast.warning(blocked.title, {
        id: blocked.id,
        description: blocked.message,
      });
      return;
    }
    stageDelete(event);
  };

  const displayedSearchEvents = searchEvents.filter(
    (event) => !pendingDeleteEventIds.has(event.id),
  );
  const rangeTitle = getRangeTitle(
    mode === "month"
      ? mostVisibleMonth(firstVisibleDate, calendarViewSettings.weekStartsOn)
      : calendarPeriodTitleDate(
          visibleDateRange,
          calendarViewSettings.showWeekends,
          new Date(),
          hiddenWeekdays,
        ),
  );
  const pageTitle = settingsRouteActive
    ? t(
        calendarSettingsPageTitleKey(location.pathname, {
          entry: calendarSettingsEntryFromState(location.state),
          hash: location.hash,
          search: location.search,
        }),
        {
          defaultValue: t(CALENDAR_SETTINGS_DEFAULT_TITLE_KEY, {
            defaultValue: "Settings",
          }),
        },
      )
    : mode === "month"
      ? formatCalendarMonthTitle(
          mostVisibleMonth(firstVisibleDate, calendarViewSettings.weekStartsOn),
          t,
        )
      : formatCalendarPeriodTitle(firstVisibleDate, lastVisibleDate, t);
  useCalendarDocumentTitle({
    pathname: location.pathname,
    searchQuery: searchText,
    fallbackTitle: onEventPage
      ? calendarEventPageTitle(selectedEvent, pageTitle)
      : pageTitle,
    t,
  });
  // Typed text the route has not caught up with (the debounce, or a navigation still loading) already
  // shows the searching state, so feedback never waits on the router.
  const searchInputPending =
    inputText.trim().length > 0 && inputText !== searchText;
  const showSearchResults = calendarSearchResultsVisible({
    pathname: location.pathname,
    query: searchQueryText,
    inputPending: searchInputPending,
    eventSelected: Boolean(selectedEventId),
  });
  const showCompactSearchDetails =
    compactSearchDetails &&
    Boolean(railSelectedEvent) &&
    compactSearchEventIdRef.current === selectedEventId &&
    !editTarget;
  const backToSearchButton =
    searchText && location.pathname !== "/search" && selectedEventId ? (
      <ButtonBase
        className="calendar-details-back-to-search"
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => {
          void navigate(calendarBackToSearchHref(location.search), {
            state: searchAlignedDate
              ? { alignWeekDate: searchAlignedDate }
              : null,
          });
        }}
      >
        <IconChevronLeft size={14} aria-hidden="true" />
        {t("calendarStudio.search")}
      </ButtonBase>
    ) : null;
  const {
    persistableCalendarAccountIds,
    collapsedSidebarGroupIds,
    sidebarCalendarGroups,
    settingsCalendarAccounts,
    settingsCalendarAccount,
  } = deriveCalendarSidebarAccounts({
    calendars,
    googleConnections: googleConnection?.connections,
    localCollapsedAccountIds,
    collapsedCalendarAccountIds:
      calendarViewSettings.collapsedCalendarAccountIds,
    calendarOrderByAccount: calendarViewSettings.calendarOrderByAccount,
    settingsCalendarAccountId,
    calendarAccountNames: calendarViewSettings.calendarAccountNames,
    primaryAccountEmail: sessionEmail,
  });
  const sidebarMenuCalendars = sidebarCalendarGroups.flatMap(
    (group) => group.calendars,
  );
  const rowVisibility = useCalendarRowVisibility(
    sidebarMenuCalendars,
    toggleCalendar,
    (error) =>
      sonnerToast.error(
        actionErrorMessage(error) ?? t("calendarStudio.changeFailed"),
      ),
  );
  const sidebarBlockingDestinations = sidebarMenuCalendars.filter(
    (calendar) =>
      calendar.writeCapable &&
      calendar.visibilityGroup !== "participant" &&
      !calendar.temporary &&
      !calendar.pinned &&
      calendar.markerKind !== "feed",
  );
  const requestRemoveCalendar = (calendar: CalendarSource) => {
    setRemoveFromListTarget(calendar);
  };
  const calendarMenus: Record<string, CalendarRowMenuData> = {};
  for (const entry of settingsCalendarAccount?.calendars ?? []) {
    const calendar = calendars.find((item) => item.id === entry.id);
    if (!calendar) continue;
    const sidebarCalendar = sidebarMenuCalendars.find(
      (item) => item.id === calendar.id,
    );
    const { exclusiveActionLabel, toggleExclusiveVisibility } =
      rowVisibility.forCalendar(calendar);
    const settingsHref = googleCalendarSettingsHref(calendar);
    const actions = getCalendarSidebarMenuActions({
      hasMultipleCalendars: sidebarMenuCalendars.length > 1,
      canMakeDefault:
        calendar.visibilityGroup !== "participant" &&
        !sidebarCalendar?.temporary &&
        !sidebarCalendar?.pinned,
      isDefault: calendar.id === defaultCalendarId,
      writeCapable: entry.writeCapable === true,
      exclusiveActionLabel,
      onMakeDefault: () =>
        updateCalendarViewSettings({ defaultCalendarId: calendar.id }),
      onShowOnlyCalendar: () => void toggleExclusiveVisibility(),
      canRemoveFromList: calendar.visibilityGroup !== "participant",
      removeFromListBlocked: calendar.primary === true,
      onRemoveFromList: () => requestRemoveCalendar(calendar),
      ...(settingsHref ? { settingsHref } : {}),
      onOpenSettings: (href) =>
        window.open(href, "_blank", "noopener,noreferrer"),
    });
    const colorFor = (color: typeof calendar.color) =>
      calendarColorLabel(t, color);
    calendarMenus[calendar.id] = {
      disabled: rowVisibility.restoringVisibilityCalendarId !== null,
      actions,
      ...(sidebarCalendar?.canChangeColor !== false &&
      !sidebarCalendar?.temporary &&
      !sidebarCalendar?.pinned
        ? {
            color: {
              selected: calendar.color,
              label: t("calendarStudio.color"),
              getColorLabel: colorFor,
              onSelect: (color) => void changeCalendarColor(calendar, color),
            },
          }
        : {}),
      ...(calendar.visibilityGroup !== "participant" &&
      sidebarCalendar?.markerKind !== "feed"
        ? {
            blocking: {
              label: t("calendarStudio.eventBlockingOnCalendar"),
              ...calendarRowBlocking(
                calendar,
                sidebarBlockingDestinations,
                blockRules,
              ),
            },
          }
        : {}),
    };
  }
  const commandSelection =
    groupSelection === null
      ? selectedEvent
        ? [selectedEvent]
        : []
      : groupSelection
          .map((id) => events.find((event) => event.id === id))
          .filter((event): event is CalendarEvent => event !== undefined);
  const exportSelection =
    groupSelection === null
      ? commandSelection
      : groupSelection.map((id) => events.find((event) => event.id === id));
  const { available: exportReady } =
    useCalendarExportAvailability(exportSelection);
  const copyCommandSelection = () => {
    void clipboardController.copy(commandSelection);
  };
  const commandAdapterInput = (): Parameters<
    typeof createCalendarCommandAdapter
  >[0] => ({
    t,
    setTheme: setCalendarTheme,
    ...(resolvedTheme === undefined ? {} : { resolvedTheme }),
    ...(theme === undefined ? {} : { theme }),
    mode,
    selectedEvent,
    ...(createPlaceholder && !createPlaceholder.allDay
      ? {
          selectedRange: {
            start: new Date(createPlaceholder.startAt),
            end: new Date(createPlaceholder.endAt),
          },
        }
      : {}),
    selectedEvents: commandSelection,
    exportReady,
    upcomingMeeting,
    selectedDate,
    primaryTimeZoneId,
    isDateInView: (date, options) => {
      const key = dateKeyAtTimeZone(date, primaryTimeZoneId);
      if (!visibleDateRange.some((day) => dateKey(day) === key)) return false;
      if (options?.vertically === false || mode === "month") return true;
      const scroll = document.querySelector<HTMLElement>(
        ".calendar-grid-scroll",
      );
      if (!scroll) return false;
      const position = calendarGridTimeTop(
        scroll,
        wallTimeAt(date, primaryTimeZoneId),
      );
      return (
        position !== null &&
        position >= scroll.scrollTop &&
        position <= scroll.scrollTop + calendarHourViewportHeight(scroll)
      );
    },
    goToSelection: (date) => {
      setMiniMonthDate(date);
      alignedDateKeyRef.current = null;
      setAlignedDateKey(null);
      updateUrl({ date: dateKeyAtTimeZone(date, primaryTimeZoneId) });
      setCalendarGridFocusRequest((request) => request + 1);
      const scroll = document.querySelector<HTMLElement>(
        ".calendar-grid-scroll",
      );
      if (scroll && !selectedEvent?.allDay) {
        const position = calendarGridTimeTop(
          scroll,
          wallTimeAt(date, primaryTimeZoneId),
        );
        if (position !== null) scroll.scrollTop = position;
      }
    },
    openEditor,
    openDefaultCreate,
    openSchedulingPanel,
    setDatePickerOpen,
    openFeedback: feedbackEntry,
    onGoToDate: goToChosenDate,
    calendarViewSettings: effectiveViewSettings,
    navigateDate: jumpToDate,
    goNextWeek,
    goNext,
    goPreviousWeek,
    goPrevious,
    openSearch,
    openMeetWith,
    onMeetWithPerson: (person) => {
      if (mode === "month") {
        showMonthViewRoadblockToast({
          message: monthViewRoadblockMessage("meetWith", t),
          onShowWeekView: () => updateUrl({ view: "week" }),
          translate: t,
        });
        return;
      }
      void openMeetWithDraftRef.current([
        {
          email: person.email,
          ...(person.displayName ? { displayName: person.displayName } : {}),
        },
      ]);
    },
    openGridTimeZonePicker,
    updateCalendarViewSettings: updateSidebarAwareSettings,
    accountTimeZoneId,
    setTemporaryTimeZoneId,
    setAllDaySectionVisible,
    canShowAllDayToggle: canShowAllDayToggle(
      visibleEvents,
      visibleDateRange,
      primaryTimeZoneId,
    ),
    updateUrl,
    openShortcutHelp,
    showingShortcutHelp: shortcutsOpen,
    onSelectAll: requestSelectAllEvents,
    setAddCalendarAccountOpen,
    calendarAccountId: settingsCalendarAccounts[0]?.id,
    navigateToSettings,
    calendars,
    events,
    toggleCalendar,
    people: directoryPeople,
    canShowTeammateCalendars: teammateReadCalendarId !== null,
    isMeetingWith: isMeetWithMode,
    isSchedulingPanelOpen,
    showingTeammateOverlays: teammateOverlays.showing,
    showTeammateCalendar: teammateOverlays.add,
    hideTeammateCalendars: teammateOverlays.clear,
    openEventEditor: openSelectedEventEditor,
    temporaryTimeZoneId,
    setEventColor,
    setEventType,
    onCopySelectedEvents: copyCommandSelection,
    ...(sessionEmail && editTarget === null
      ? {
          onExportSelectedEvent: (events: CalendarEvent[]) => {
            const [event] = events;
            if (!event) return;
            const isCurrent = captureCalendarSelectionContext({
              eventSelectionContextRef,
              eventSelectionIntentRef,
              calendarStudioActiveRef,
            });
            const errorMessage = t("calendarStudio.snapshotExportFailed");
            const download = () => {
              void import("@/components/calendars/calendar-snapshot-download")
                .then(
                  ({ downloadCalendarSnapshot, downloadCalendarSnapshots }) =>
                    events.length === 1
                      ? downloadCalendarSnapshot({
                          event,
                          ownerEmail: sessionEmail,
                          isCurrent,
                          errorMessage,
                        })
                      : downloadCalendarSnapshots({
                          events,
                          ownerEmail: sessionEmail,
                          isCurrent,
                          errorMessage,
                        }),
                )
                .catch(() => {
                  if (isCurrent())
                    sonnerToast.error(errorMessage, {
                      action: {
                        label: t("calendarStudio.retry"),
                        onClick: download,
                      },
                    });
                });
            };
            download();
          },
        }
      : {}),
    onGoToPreviousSeriesEvent: () => {
      void goToSeriesNeighbor("previous");
    },
    onGoToNextSeriesEvent: () => {
      void goToSeriesNeighbor("next");
    },
    onCutSelectedEvents: () => {
      void clipboardController.cut(commandSelection);
    },
    onPasteCopiedEvents: () => {
      const copied = copiedEventsRef.current;
      if (!copied) return;
      void Promise.resolve()
        .then(() => navigator.clipboard.readText())
        .then((text) => {
          const events = resolveCopiedEventsForPaste(copied, text);
          if (events) pasteResolvedEvents(events, { day: selectedDateKey });
        })
        .catch(() => {
          if (copiedEventsRef.current !== copied) return;
          pasteResolvedEvents(copied.events, { day: selectedDateKey });
        });
    },
    copiedEventCount,
    onDuplicateSelectedEvents: () => createEventCopies(commandSelection, null),
    onDeleteSelectedHold: (hold) => {
      if (hold.holdGroupId)
        applyHoldDeletePlan({ updates: [], deletes: [hold.holdGroupId] });
    },
    onDeleteSelectedEvents: () => requestSelectionDelete(commandSelection),
  });
  const getCommandMenu = () => {
    const { commandLabels, commandRegistry } = createCalendarCommandAdapter(
      commandAdapterInput(),
    );
    return {
      commands: [
        ...commandRegistry.commands.map((command) =>
          command.id === "travelToTimeZone"
            ? { ...command, submenu: travelTimeZoneSubmenu }
            : command,
        ),
        ...(skinCommand
          ? [{ id: "switchSkin", group: "app" as const, ...skinCommand }]
          : []),
        ...(modsCommand
          ? [{ id: "switchMods", group: "app" as const, ...modsCommand }]
          : []),
      ],
      labels: commandLabels,
      getRootDynamicCommands: commandRegistry.getRootDynamicCommands,
    };
  };
  const getShortcutHelpSections = () =>
    createCalendarShortcutHelpSections(
      {
        sections: {
          general: t("calendarStudio.shortcutHelpGeneralSection"),
          selectedMeeting: t(
            "calendarStudio.shortcutHelpSelectedMeetingSection",
          ),
          selectedEvent: t("calendarStudio.shortcutHelpSelectedEventSection"),
          clipboard: t("calendarStudio.shortcutHelpClipboardSection"),
          workflows: t("calendarStudio.shortcutHelpWorkflowsSection"),
        },
        actions: {
          commandMenu: t("calendarStudio.commandMenu"),
          toggleSidebar: t("calendarStudio.toggleSidebar"),
          toggleTheme: t("calendarStudio.shortcutToggleTheme"),
          dismissOrBack: t("calendarStudio.dismissSelection"),
          moveFocus: t("calendarStudio.shortcutHelpMoveFocus"),
          moveFocusBack: t("calendarStudio.shortcutHelpMoveFocusBack"),
          undo: t("calendarStudio.undo"),
          toggleHighlightedEvent: t(
            "calendarStudio.shortcutToggleHighlightedEvent",
          ),
          toggleSelectedEvent: t("calendarStudio.shortcutToggleSelectedEvent"),
          selectMultipleEvents: "Select multiple events",
          selectAllVisible: "Select all visible",
          deleteMeeting: "Delete instantly",
          cancelMeetingWithoutEmail: t(
            "calendarStudio.shortcutCancelInstantlyNoEmail",
          ),
          updateMeetingWithoutEmail: t(
            "calendarStudio.shortcutUpdateInstantlyNoEmail",
          ),
          deleteEvent: "Delete",
          cutEvent: t("calendarStudio.cut"),
          copyEvent: t("calendarStudio.copy"),
          duplicateEvent: t("calendarStudio.duplicate"),
          pasteEvent: "Paste",
          createEvent: t("calendarStudio.newEventShortcut"),
          meetWith: t("calendarStudio.shortcutMeetWith"),
          createOneOffLink: t("calendarStudio.shortcutCreateOneOffLink"),
          addDatabase: t("calendarStudio.shortcutAddDatabase"),
          nextPeriod: t("calendarStudio.goToNextPeriodShortcut"),
          previousPeriod: t("calendarStudio.goToPreviousPeriodShortcut"),
          travelToTimeZone: t("calendarStudio.shortcutTravelToTimeZone"),
        },
      },
      calendarViewSettings.todayAction,
    );
  const needsGoogleGrant = googleConnection?.connections.some(
    (connection) =>
      connection.status === "connected" && !connection.grantedToApp,
  );
  const needsGoogleReconnect = googleConnection?.connections.some(
    (connection) =>
      connection.status === "needs_reauth" ||
      connection.status === "error" ||
      connection.status === "disabled",
  );
  const reconnectableGoogleConnection = googleConnection?.connections.find(
    (connection) => connection.canReconnect,
  );
  const googleMeetConnection = googleConnection?.connections.find(
    (connection) =>
      connection.status === "connected" &&
      connection.grantedToApp &&
      connection.scopeCapabilities.eventWrite === "granted",
  );
  const hasGrantedGoogleCalendar = googleConnection?.connections.some(
    (connection) =>
      connection.status === "connected" && connection.grantedToApp,
  );
  const conferencingProviders =
    isAuthenticated &&
    googleConnectionQuery.isSuccess &&
    conferencingSettingsQuery.isSuccess
      ? [
          {
            id: "meet",
            label: t("calendarStudio.googleMeet"),
            selected: conferencingSettings?.selectedProviderId === "meet",
            connected: googleMeetConnection !== undefined,
            ...(needsGoogleGrant
              ? { statusText: t("calendarStudio.connectionGrantNeeded") }
              : needsGoogleReconnect && !reconnectableGoogleConnection
                ? {
                    statusText: t("calendarStudio.connectionNeedsAttention"),
                  }
                : conferencingSettings?.selectedProviderId === "meet" &&
                    googleMeetConnection !== undefined
                  ? {
                      statusText: t(
                        "calendarStudio.conferencingConnectedByDefault",
                      ),
                    }
                  : {}),
            ...(!googleMeetConnection && !needsGoogleGrant
              ? reconnectableGoogleConnection
                ? {
                    action: {
                      kind: "connect" as const,
                      label: t("calendarStudio.reconnectGoogleCalendar"),
                    },
                  }
                : googleConnection?.status === "not_connected"
                  ? {
                      action: {
                        kind: "connect" as const,
                        label: t("calendarStudio.connectGoogleCalendar"),
                      },
                    }
                  : {}
              : {}),
          },
          {
            id: "zoom",
            label: t("calendarStudio.zoom"),
            selected: conferencingSettings?.selectedProviderId === "zoom",
            connected: zoomConnectionQuery.data?.connected === true,
            ...(zoomConnectionQuery.data &&
            zoomConnectionQuery.data.connected !== true
              ? {
                  action: {
                    kind: "connect" as const,
                    label: t("calendarStudio.connectProvider"),
                  },
                }
              : {}),
          },
        ]
      : [];
  const defaultConferencingOptions = conferencingProviders
    .filter((provider) => provider.connected)
    .map((provider) => ({ id: provider.id, label: provider.label }));
  const accountWithDefaultConferencing = <T extends { id: string } | null>(
    account: T,
  ) =>
    account &&
    account.id.startsWith("provider:") &&
    conferencingSettingsQuery.isSuccess &&
    googleConnectionQuery.isSuccess
      ? {
          ...account,
          defaultConferencing: {
            selectedId: conferencingProviderForAccount(
              conferencingSettings,
              account.id.slice("provider:".length),
            ),
            options: defaultConferencingOptions.filter(
              (option) =>
                option.id !== "meet" ||
                googleConnection?.connections.some(
                  (connection) =>
                    connection.id === account.id.slice("provider:".length) &&
                    connection.status === "connected" &&
                    connection.grantedToApp &&
                    connection.scopeCapabilities.eventWrite === "granted",
                ),
            ),
          },
        }
      : account;
  const defaultConferenceProviderForCalendar = useCallback(
    (calendar: CalendarSource): "meet" | null => {
      const provider = conferencingProviderForAccount(
        conferencingSettings,
        calendar.connectionId,
      );
      const selectedConferenceAccountId = calendar.connectionId
        ? conferencingSettings?.accountDefaults?.[calendar.connectionId]
            ?.conferenceAccountId
        : undefined;
      const available = googleConnection?.connections.some(
        (connection) =>
          connection.status === "connected" &&
          connection.grantedToApp &&
          connection.scopeCapabilities.eventWrite === "granted" &&
          connection.id === calendar.connectionId &&
          (!selectedConferenceAccountId ||
            connection.id === selectedConferenceAccountId),
      );
      return provider === "meet" && available ? "meet" : null;
    },
    [conferencingSettings, googleConnection],
  );
  const connectedAccounts = (googleConnection?.connections ?? [])
    .filter((connection) => connection.status === "connected")
    .map((connection) => ({
      id: connection.id,
      label: connection.accountLabel ?? connection.label,
    }));
  const needsGoogleAttention = needsGoogleGrant || needsGoogleReconnect;
  const [accessRecoveryDismissedFor, setAccessRecoveryDismissedFor] = useState<
    string | null
  >(null);
  const accessRecoveryAccount = accessRecoveryAccountLabel(
    googleConnection?.connections,
  );
  const calendarAccessLost =
    Boolean(needsGoogleAttention) && !hasGrantedGoogleCalendar;
  useEffect(() => {
    if (googleConnection && !calendarAccessLost)
      setAccessRecoveryDismissedFor(null);
  }, [calendarAccessLost, googleConnection]);
  const showAccessRecovery: boolean = shouldShowAccessRecovery({
    needsAttention: calendarAccessLost,
    connectionLoaded: googleConnection !== undefined,
    account: accessRecoveryAccount,
    dismissedFor: accessRecoveryDismissedFor,
  });
  const googleOfferState = googleOfferStateQuery.data as
    | { dismissed?: unknown }
    | undefined;
  const hasAnyConnectedCalendar =
    googleConnection?.connections?.some(
      (connection) => connection.status === "connected",
    ) ?? false;
  const hasAnyCalendarAccount =
    (googleConnection?.connections?.length ?? 0) > 0;
  const hasLocalCalendar = calendars.some(
    (calendar) => (calendar.provider ?? "local") === "local",
  );
  const showGoogleConnectOffer = shouldShowGoogleConnectOffer({
    isAuthenticated,
    connectionQueried: googleConnectionQuery.isSuccess,
    connectionStatus: googleConnection?.status,
    offerStateQueried: connectOfferStateSettled(googleOfferStateQuery),
    offerDismissed: googleOfferState?.dismissed,
    // With nothing connected the offer returns every visit: an empty grid plus a saved dismissal
    // is a dead end, and source answers this state with a blocking dialog, not a notice.
    hasAnyConnectedCalendar,
    hasLocalCalendar,
    readFailed: eventQuery.isError,
    eventReadSettled: connectOfferStateSettled(eventQuery),
    sessionUnauthorized: isCalendarSessionError(eventQuery.error),
  });
  const connectionAnsweredNotConnected =
    googleConnectionQuery.isSuccess &&
    googleConnection?.status === "not_connected" &&
    connectOfferStateSettled(googleOfferStateQuery);
  // Source answers the dead-end state with blockingConnectCalendarDialog; the notice stays for the
  // softer one, where another connected calendar is still usable.
  const showBlockingConnectOffer = shouldShowBlockingConnectOffer({
    isAuthenticated,
    connectionQueried: googleConnectionQuery.isSuccess,
    connectionStatus: googleConnection?.status,
    offerStateQueried: connectOfferStateSettled(googleOfferStateQuery),
    offerDismissed: googleOfferState?.dismissed,
    hasAnyConnectedCalendar,
    hasLocalCalendar,
    readFailed: eventQuery.isError,
    sessionUnauthorized: isCalendarSessionError(eventQuery.error),
  });
  const showBlockingConnectDialog = shouldShowBlockingConnectDialog({
    showConnectOffer: showBlockingConnectOffer,
    hasAnyCalendarAccount,
    hasLocalCalendar,
    readFailed: eventQuery.isError,
    settingsRouteActive,
    sessionUnauthorized: isCalendarSessionError(eventQuery.error),
    workspaceDialogOpen: addWorkspaceOpen,
    connectionAnsweredNotConnected,
    eventReadSettled: connectOfferStateSettled(eventQuery),
  });
  blockingConnectOpenRef.current = showBlockingConnectDialog;
  const blockingConnectVisible =
    showBlockingConnectDialog &&
    activeTab !== "agent" &&
    !schedulingTutorialOpen &&
    !isSchedulingPanelOpen &&
    !addCalendarAccountOpen &&
    !isAddAccountPath(location.pathname);
  const [googleConnectFailure, setGoogleConnectFailure] =
    useState<GoogleConnectUnavailable | null>(null);
  useEffect(() => {
    if (!blockingConnectVisible) setGoogleConnectFailure(null);
  }, [blockingConnectVisible]);
  const [googleAccountConnectFailure, setGoogleAccountConnectFailure] =
    useState<GoogleConnectUnavailable | null>(null);
  useEffect(() => {
    if (!addCalendarAccountOpen && !isAddAccountPath(location.pathname)) {
      setGoogleAccountConnectFailure(null);
    }
  }, [addCalendarAccountOpen, location.pathname]);
  const accountReadFailed =
    googleConnectionQuery.isError &&
    googleConnection === undefined &&
    !hasCalendarData;

  const retryUpcomingSeparately =
    !upcomingSharesEventQuery &&
    (upcomingReadIncomplete || upcomingMeetingQuery.isError);

  const openEventInSidePanel = async () => {
    if (!popoverEvent || paneHidesContextPanel) return;
    if (!(await closeEventPopoverRef.current(true))) return;
    setDetailsRailVisible(true);
    writeContextPanelPreference(true);
    setActiveTab("current");
    setMobilePanelOpen(true);
    setEditTarget(null);
    updateUrl({
      date: eventSelectionDate(popoverEvent),
      eventId: popoverEvent.id,
    });
  };

  const connectGoogleCalendar = async (
    selectedConnection?: GoogleConnectionStatus["connections"][number],
  ) => {
    if (selectedConnection && !selectedConnection.canReconnect) return;
    const options = {
      scope: selectedConnection?.reconnectScope ?? "user",
      ...reconnectTargetOptions(selectedConnection),
      returnPath: calendarConnectReturnPath(),
    };
    await startGoogleCalendarConnectGuarded(options, {
      onPopupBlocked: () =>
        sonnerToast.error(t("calendarStudio.googleConnectPopupBlocked")),
      onUnavailable: (outcome) => {
        if (blockingConnectVisible) {
          setGoogleConnectFailure(outcome);
          return;
        }
        if (addCalendarAccountOpen || isAddAccountPath(location.pathname)) {
          setGoogleAccountConnectFailure(outcome);
          return;
        }
        sonnerToast.error(
          outcome === "not-configured"
            ? t("calendarStudio.googleConnectNotConfigured")
            : t("calendarStudio.googleConnectStartFailed"),
          {
            description:
              outcome === "not-configured"
                ? t("calendarStudio.googleConnectNotConfiguredHint")
                : t("calendarStudio.googleConnectStartFailedHint"),
          },
        );
      },
    });
  };

  // This page is the connect popup, so the opener keeps the window handle and
  // listens for the framework's completion message. The old
  // window.open(..., "noopener,noreferrer") discarded that handle, and the
  // permissions page returned to itself, so the tab and the dialog never closed.
  const openGooglePermissions = () => {
    // A browser gets the permissions page as a popup and keeps the handle to hear the completion
    // message. The desktop shell allows exactly one popup per embedded app (the framework's own), so
    // this popup is refused and window.open returns null; returning here left Connect doing nothing.
    // A refused popup now falls back to the same-window connect instead of a silent no-op.
    if (reuseOpenConnectPopup(connectPopupRef.current)) return;
    let popup: Window | null = null as Window | null;
    const completionId = createConnectCompletionId();
    const route = chooseConnectRoute({
      openPopup: () => {
        popup = window.open(
          appPath(
            `${CALENDAR_GOOGLE_PERMISSIONS_PATH}?oauthPopup=1&resume=${completionId}`,
          ),
          "_blank",
          "width=640,height=760",
        );
        return popup;
      },
      connectInWindow: () => {
        rememberCalendarConnectReturn();
        void navigate(CALENDAR_GOOGLE_PERMISSIONS_PATH);
      },
    });
    if (route === "same-window") return;
    connectPopupRef.current = popup;
    // The popup finishes on the framework completion page, which posts this
    // message just before closing itself. Hearing it closes the add-account
    // dialog; without the handle (the old noopener tab) nothing could hear it.
    const onMessage = (event: MessageEvent<unknown>) => {
      const data = event.data as { type?: unknown } | null;
      if (
        event.source !== popup ||
        typeof data !== "object" ||
        data === null ||
        data.type !== "agent-native:workspace-connection-complete"
      )
        return;
      complete();
    };
    const stopWatchingMarker = watchAccountConnectionCompletion(
      completionId,
      () => complete(),
    );
    const teardown = once(() => {
      connectPopupRef.current = null;
      connectCleanupSlotRef.current.clear();
      window.removeEventListener("message", onMessage);
      stopWatchingMarker();
      stopWatchingPopup();
    });
    const stopWatchingPopup = watchConnectPopupLifetime({
      popup: popup as Window,
      teardown: () => {
        connectPopupRef.current = null;
      },
      onAbandoned: () => void consumeAccountConnectPending(),
      isCurrent: () => connectPopupRef.current === popup,
    });
    const complete = once(() => {
      teardown();
      trackEvent("launch_app_connected", { provider: "google_calendar" });
      void refreshAfterAccountConnect(queryClient);
      setAddCalendarAccountOpen(false);
      window.dispatchEvent(
        new Event(CALENDAR_ACCOUNT_CONNECTION_COMPLETE_EVENT),
      );
    });
    window.addEventListener("message", onMessage);
    connectCleanupSlotRef.current.replace(() => {
      window.removeEventListener("message", onMessage);
      stopWatchingMarker();
      stopWatchingPopup();
    });
  };

  useEffect(() => {
    if (
      shouldCloseAddAccountAfterReturn({
        open: addAccountDialogOpen,
        openedDisconnected: addAccountOpenedDisconnectedRef.current,
        connected: googleConnected,
      })
    ) {
      setAddCalendarAccountOpen(false);
      window.dispatchEvent(
        new Event(CALENDAR_ACCOUNT_CONNECTION_COMPLETE_EVENT),
      );
    }
  }, [addAccountDialogOpen, googleConnected]);

  const leftRailToggleLabel = leftRailVisible
    ? t("calendarStudio.hideSidebar")
    : t("calendarStudio.showSidebar");

  const latestEditedEvent = (target: NonNullable<EditTarget>) =>
    target.mode === "edit"
      ? events.find((event) => event.id === target.event.id)
      : undefined;
  const activeConflictPreview = useMemo(() => {
    if (!conflictPreviewFlag.enabled) return null;
    if (editTarget?.mode !== "edit") return null;
    const liveEvent =
      events.find((event) => event.id === editTarget.event.id) ??
      editTarget.event;
    return analyzeEventConflictPreview({
      event: liveEvent,
      events: gridEvents,
      timeZone: primaryTimeZoneId,
      viewerEmail: sessionEmail,
      readOnly: !canEditCalendarEvent(liveEvent, calendars),
    });
  }, [
    conflictPreviewFlag.enabled,
    editTarget,
    events,
    gridEvents,
    primaryTimeZoneId,
    sessionEmail,
    calendars,
  ]);
  const activeConflictEventId = activeConflictPreview?.eventId ?? null;
  useEffect(() => {
    setActiveConflictPreviewOptionId(null);
    setRequestedConflictPreview(null);
  }, [activeConflictEventId, conflictPreviewFlag.enabled]);
  const createsInvite = (target: NonNullable<EditTarget>) =>
    target.mode === "create" || target.event.id === autosavedCreateDraftId;
  const trackPendingCreateSubmit = (
    target: NonNullable<EditTarget>,
    run: () => Promise<boolean>,
  ): Promise<boolean> => {
    if (target.mode !== "create") return run();
    pendingCreateSubmitRef.current = target;
    const clear = () => {
      if (pendingCreateSubmitRef.current === target)
        pendingCreateSubmitRef.current = null;
    };
    return run().then(
      (saved) => {
        clear();
        return saved;
      },
      (error: unknown) => {
        clear();
        throw error;
      },
    );
  };
  const isHouseDockedEdit = (target: NonNullable<EditTarget>) =>
    isHouseSkin &&
    target.mode === "edit" &&
    !mobileSidebar &&
    !eventPopover &&
    !onEventPage &&
    target.event.id !== autosavedCreateDraftId;
  const editorProps = (
    target: NonNullable<EditTarget>,
  ): CurrentEditorProps => ({
    target: target,
    latestEvent: latestEditedEvent(target),
    participantEvent: resolvedEditorEvent,
    conflictPreviewAnalysis:
      conflictPreviewFlag.enabled && target.mode === "edit"
        ? activeConflictPreview
        : null,
    requestedConflictPreview:
      conflictPreviewFlag.enabled && target.mode === "edit"
        ? requestedConflictPreview
        : null,
    onConflictPreviewActiveOptionChange: setActiveConflictPreviewOptionId,
    draftTimeRange: target.mode === "create" ? draftTimeRange : undefined,
    onHoverSuggestion:
      target.mode === "create"
        ? (suggestion) =>
            setHoveredSuggestion(
              suggestion
                ? {
                    target,
                    startAt: suggestion.startAt,
                    endAt: suggestion.endAt,
                  }
                : null,
            )
        : undefined,
    onShowUpcomingSuggestions:
      target.mode === "create"
        ? () => {
            if (Date.parse(range.to) <= Date.now()) {
              void navigateDate(new Date());
            } else {
              goNext();
            }
          }
        : undefined,
    onOpenValuesChange: (values, revision) => {
      if (target.mode === "create" && revision)
        editedCreateTargetRef.current = target;
      // Only a shell teardown (hard reload/remount) or Back/Forward leaving
      // `/event/create` keeps the stored draft; live closes clear it so a
      // dismissed draft cannot reappear in a later create.
      const keepStoredDraft =
        values === null &&
        target.mode === "create" &&
        !calendarStudioActiveRef.current &&
        !discardedCreateTargetsRef.current.has(target);
      if (values === null && preserveCreateDraftRef.current) {
        preserveCreateDraftRef.current = false;
      } else if (!keepStoredDraft) {
        writeCreateDraft(
          sessionEmail,
          target.mode === "create" ? values : null,
        );
      }
      const range =
        target.mode === "create" && values
          ? openEditorDraftTimeRange(values)
          : null;
      if (range) {
        const matches = (previous: CalendarDraftTimeRange) =>
          previous.startAt === range.startAt &&
          previous.endAt === range.endAt &&
          previous.allDay === range.allDay;
        if (draftPanelRange?.target !== target || !matches(draftPanelRange)) {
          setDraftPanelRange({ target, ...range });
        }
        if (draftGesture?.target === target && !matches(draftGesture)) {
          setDraftGesture((previous) =>
            previous?.target === target && !matches(previous) ? null : previous,
          );
        }
      }
      if (target === meetWithDraft && values) {
        syncMeetWithOverlays(values.attendees.map((email) => ({ email })));
      }
      editorSnapshot.setOpenValues(values);
    },
    initialDraftTitle:
      target.mode === "create"
        ? editorSnapshot.getDraftTitle(target)
        : undefined,
    onDraftTitleChange:
      target.mode === "create"
        ? (title: string) => editorSnapshot.setDraftTitle(target, title)
        : undefined,
    onDraftCalendarChange:
      target.mode === "create"
        ? (calendarId: string) =>
            setDraftCalendar((previous) =>
              previous?.target === target && previous.calendarId === calendarId
                ? previous
                : { target, calendarId },
            )
        : undefined,
    seriesRecurrence: editorSeriesRecurrence(target),
    weekStartsOn: calendarViewSettings.weekStartsOn,
    hourCycle: timeFormatHourCycle,
    workingHours: calendarViewSettings.workingHours,
    mapProvider: calendarViewSettings.mapProvider,
    defaultTimeZoneId: primaryTimeZoneId,
    defaultConferenceProviderId:
      googleMeetConnection &&
      conferencingSettings?.selectedProviderId === "meet"
        ? "meet"
        : null,
    defaultConferenceProviderForCalendar,
    titleFocusRequest: titleFocusRequest,
    calendarFocusRequest: calendarFocusRequest,
    calendarRequest:
      draftCalendarRequest?.target === target
        ? draftCalendarRequest
        : undefined,
    attendeeFocusRequest: attendeeFocusRequest,
    descriptionFocusRequest: descriptionFocusRequest,
    onDescriptionFocusHandled: onDescriptionFocusHandled,
    locationFocusRequest: locationFocusRequest,
    dateFocusRequest: dateFocusRequest,
    endFocusRequest: endFocusRequest,
    allDayFocusRequest: allDayFocusRequest,
    timeZoneFocusRequest: timeZoneFocusRequest,
    timeFocusRequest: timeFocusRequest,
    recurrenceFocusRequest: recurrenceFocusRequest,
    reminderFocusRequest: reminderFocusRequest,
    conferencingFocusRequest: conferencingFocusRequest,
    linksFocusRequest: linksFocusRequest,
    calendars: calendars,
    saving:
      isEditorWritePending(target, pendingEventWriteCounts) ||
      (target.mode === "create" &&
        Boolean(target.draftApproval) &&
        draftApprovalMutation.isPending),
    carriedCreateEditsRef,
    createdDraftEventId: autosavedCreateDraftId,
    createdEventCommitted:
      target.mode === "edit" && target.event.id === committedCreateEventId,
    createdEventHandoff,
    createAutosaveEnabled: !mobileSidebar,
    deferCreateAutosaveWhileTyping: mode === "month",
    showHeaderClose:
      (mobileSidebar && target.mode === "edit") || isHouseDockedEdit(target),
    showHeaderDone:
      !eventPopover &&
      target.mode === "edit" &&
      target.justCreated === true &&
      (portraitTabletEditor ||
        (keyboardSavedPhoneEditor && target === editTarget)),
    error: mutationError,
    beforeCloseRef: editorBeforeCloseRef,
    settleGuestSaveRef: settleGuestSaveRef,
    onDraftApproval:
      target.mode === "create" && target.draftApproval
        ? async (discard) => {
            const draft = target.draftApproval!;
            const stillOpen = () =>
              eventSelectionContextRef.current.editTarget === target;
            setMutationError(null);
            try {
              const reply = await draftApprovalMutation.mutateAsync({
                reviewId: draft.reviewId,
                threadId: draft.threadId,
                ...(discard ? { discard: true } : {}),
              });
              const failure = reply.results?.find((entry) => !entry.ok);
              const partialFailure = reply.results
                ?.flatMap((entry) => entry.result?.results ?? [])
                .find((entry) => !entry.ok);
              if (!discard)
                void queryClient.invalidateQueries({
                  queryKey: ["action", "list-events"],
                });
              if (!stillOpen()) return;
              if (failure || partialFailure) {
                setMutationError(
                  failure?.message ??
                    partialFailure?.error?.message ??
                    t("calendarStudio.updatingEventFailed"),
                );
                return;
              }
              setEditTarget(null);
              if (mobileSidebar) setMobilePanelOpen(false);
              updateUrl({ eventId: null }, { leaveCreatePage: true });
            } catch (error) {
              if (stillOpen()) showMutationError(error);
            }
          }
        : undefined,
    onCancel: () => {
      const current = eventSelectionContextRef.current.editTarget;
      if (
        target.mode === "create" &&
        current?.mode === "create" &&
        current !== target
      )
        return;
      if (
        target.mode === "edit" &&
        target.event.id === autosavedCreateDraftId
      ) {
        autosavedCreateEventIdRef.current = null;
        setAutosavedCreateDraftId(null);
        void mutateEventSerialized({
          operation: "delete",
          eventId: target.event.id,
        }).catch(showMutationError);
        setEditTarget(null);
        setMutationError(null);
        if (mobileSidebar) setMobilePanelOpen(false);
        updateUrl({ eventId: null }, { leaveCreatePage: true, replace: true });
        return;
      }
      if (mobileSidebar && target.mode === "edit") {
        setMutationError(null);
        closeMobileEvent();
        return;
      }
      if (target.mode === "create") {
        discardedCreateTargetsRef.current.add(target);
        const handoff = createdEventHandoffRef.current;
        if (
          handoff?.sourceTarget === target &&
          eventPopoverRef.current?.eventId === handoff.eventId
        ) {
          eventPopoverRef.current = null;
          eventPopoverEditableRef.current = false;
          setEventPopover(null);
        }
      }
      // Closing the inline pane should return to the agenda in one step.
      const selectedId =
        target.mode === "edit" && !isHouseDockedEdit(target)
          ? target.event.id
          : null;
      setEditTarget(null);
      setMutationError(null);
      // The phone panel is hidden until opened; a cancelled draft has nothing to show in it.
      if (target.mode === "create" && mobileSidebar) setMobilePanelOpen(false);
      if (location.pathname === "/event/create") {
        void navigate(`/home${location.search}`, {
          replace: true,
        });
      } else {
        updateUrl({ eventId: selectedId });
      }
    },
    onDelete: () => target.mode === "edit" && stageDelete(target.event),
    onSubmit: (values, revision) => {
      if (target.mode === "create") {
        if (target.draftApproval) return Promise.resolve(false);
        keepPhoneCreateOpenFor.current = null;
      }
      return trackPendingCreateSubmit(target, () =>
        saveEvent(values, revision, createsInvite(target)),
      );
    },
    ...(referenceTheme &&
    !isHouseSkin &&
    mobileSidebar &&
    target.mode === "create" &&
    !target.draftApproval &&
    window.matchMedia("(max-width: 700px)").matches
      ? {
          onSubmitFromTitle: (values: EventEditorValues, revision: number) => {
            keepPhoneCreateOpenFor.current = target;
            return trackPendingCreateSubmit(target, () =>
              saveEvent(values, revision, createsInvite(target)),
            );
          },
        }
      : {}),
    // The idle autosave commits without the pending-changes prompt; the dialog is
    // the user's commit point (Enter/Save, or leaving the event).
    onAutosaveSubmit: (values, revision) => {
      if (target.mode === "create") pendingCreateConfirmationRef.current = null;
      return trackPendingCreateSubmit(target, () =>
        saveEvent(values, revision, createsInvite(target), true),
      );
    },
    onConfirmPendingCreate: (isCurrent) => {
      const handoff = createdEventHandoffRef.current;
      if (handoff?.sourceTarget === target && isCurrent()) {
        confirmAutosavedCreate(handoff.eventId);
        return;
      }
      pendingCreateConfirmationRef.current = { target, isCurrent };
    },
    onConfirmCreatedDraft: () => {
      if (target.mode === "edit") confirmAutosavedCreate(target.event.id);
    },
    onOpenTitleAgent:
      agentCardEnabled && browserTabId && target.mode === "create"
        ? () => {
            openAgentTab();
            sendToAgentChat({
              message: t("calendarStudio.agentDraftPrompt"),
              context: JSON.stringify({
                kind: "unsaved-calendar-draft",
                date: dateKey(target.date),
                hour: target.hour,
                minute: target.minute ?? 0,
                allDay: target.allDay ?? false,
                timeZone: target.timeZoneId ?? primaryTimeZoneId,
              }),
              submit: false,
              newTab: true,
              reuseEmptyTab: true,
              chatTarget: "local",
              openSidebar: false,
            });
          }
        : undefined,
    eventActions:
      target.mode === "edit" && canEditCalendarEvent(target.event, calendars)
        ? {
            // target.event is the snapshot the editor opened on; an autosaved rename lives only in `events`.
            copy: () =>
              copyEventToClipboard(latestEditedEvent(target) ?? target.event),
            cut: () =>
              cutEventToClipboard(latestEditedEvent(target) ?? target.event),
            duplicate: () =>
              createEventCopies(
                [latestEditedEvent(target) ?? target.event],
                null,
              ),
          }
        : undefined,
    onSelectSeriesEvent: (event) =>
      isHouseDockedEdit(target)
        ? void selectAgendaEvent(event)
        : void selectSearchEvent(event, true),
  });

  const bootGridPending = isCalendarBootGridPending({
    inline,
    isAuthenticated,
    sessionUnauthorized,
    hasCalendarData,
    readError: eventQuery.isError,
  });
  const initialized =
    calendarShellInitialized({
      sessionLoading: session.status === "loading",
      viewSettingsPending: gridWaitingForSettings,
      allowDefaultViewSettings: true,
    }) && !bootGridPending;
  const shellReady = useCalendarShellPainted(initialized);

  const schedulingPanePersistence = useSchedulingPanePersistence({
    ownerEmail: sessionEmail,
    authenticated: isAuthenticated,
    sessionReady: initialized && !calendarUpdateRequired,
    managerOpen: showSchedulingManager,
    pinned: schedulingManagerPinned,
    setPinned: setSchedulingManagerPinned,
    restoreAllowed:
      schedulingLinksEnabled &&
      !settingsRouteActive &&
      activeTab === "current" &&
      editTarget === null &&
      eventPopover === null &&
      !selectedEventId &&
      !schedulingLinkId &&
      schedulingCreateRequest === 0 &&
      searchParams.get("q") === null,
    routeKey: location.key,
    requestOpen: () => updateUrl({ panel: "scheduling" }),
    closePane: () =>
      updateUrl(
        { panel: null },
        { replace: schedulingCreateRequest > 0 && !schedulingLinkId },
      ),
  });

  function requestCloseSchedulingPanel() {
    void confirmLeaveSchedulingDraft().then((leave) => {
      if (leave) schedulingPanePersistence.requestClose();
    });
  }

  const editFirstInstance = useFirstSeriesInstance(
    editTarget?.mode === "edit" ? editTarget.event : null,
  );
  const titleSaveFirstInstance = useFirstSeriesInstance(
    pendingTitleSave?.event,
  );
  const recurringMoveFirstInstance = useFirstSeriesInstance(
    pendingRecurringMoves[0]?.event,
  );
  const guestMoveFirstInstance = useFirstSeriesInstance(
    pendingGuestMoves[0]?.event,
  );
  const recurringDeleteFirstInstance = useFirstSeriesInstance(
    recurringDelete?.event,
  );

  if (calendarUpdateRequired) {
    return <CalendarUpdateRequiredScreen />;
  }

  const pendingChangesCopy = pendingChangesCopyFor({
    t,
    use24Hour: format24HourTime,
    timeZone: primaryTimeZoneId,
    locale: calendarPreferredLocale(),
  });
  const pendingSaveScopeChoices =
    editTarget?.mode === "edit" && pendingEventSave
      ? recurringSaveScopeChoices(
          editTarget.event,
          pendingEventSave.values.startAt,
          pendingEventSave.values.endAt,
          primaryTimeZoneId,
          pendingEventSave.values.calendarId,
          editFirstInstance,
          recurringSaveRuleChange(editTarget.event, pendingEventSave.values),
          pendingEventSave.values,
        )
      : null;
  const savePendingChangeRows = (() => {
    if (!pendingEventSave || editTarget?.mode !== "edit") return [];
    const previous = pendingChangeSnapshotFromEvent(editTarget.event);
    return buildPendingChangeRows(
      previous,
      pendingChangeSnapshotFromEditorValues(pendingEventSave.values, {
        selfEmail:
          editTarget.event.attendees?.find((attendee) => attendee.self)
            ?.email ?? null,
        base: previous,
      }),
      pendingChangesCopy,
    );
  })();
  const saveParticipantChanges = pendingEventSave
    ? guestParticipantChanges({
        previous: editTarget?.mode === "edit" ? editTarget.event.attendees : [],
        next: pendingEventSave.values.attendees,
      })
    : [];
  const inlinePendingChangeRows = (() => {
    if (!pendingTitleSave) return [];
    const previous = pendingChangeSnapshotFromEvent(pendingTitleSave.event);
    return buildPendingChangeRows(
      previous,
      pendingChangeSnapshotFromInlineUpdate(
        pendingTitleSave.event,
        pendingTitleSave.fields,
      ),
      pendingChangesCopy,
    );
  })();
  const guestMoveScopeChoices = (() => {
    const move = pendingGuestMoves[0];
    if (!move?.recurring) return null;
    return recurringScopeOptions({
      dayChange: Boolean(move.dayChange),
      isHold: Boolean(move.event.holdGroupId),
      ownedBySelf: Boolean(move.event.organizerSelf),
      seriesAddressable: isRecurringSeriesAddressable(move.event),
      firstInstance: guestMoveFirstInstance,
    });
  })();
  const movePendingChangeRows = (() => {
    const move = pendingGuestMoves[0];
    if (!move) return [];
    const previous = pendingChangeSnapshotFromEvent(move.event);
    return buildPendingChangeRows(
      previous,
      {
        ...previous,
        startAt: move.startAt,
        endAt: move.endAt,
        allDay: move.allDay ?? move.event.allDay,
      },
      pendingChangesCopy,
    );
  })();

  const inlineSchedulingPanel = Boolean(
    isSchedulingPanelOpen &&
    (!showSchedulingManager || schedulingLinkId || schedulingCreateRequest > 0),
  );
  const inlineEventEditor = Boolean(
    editTarget && !eventPopover && !createInPopover,
  );
  const welcomeChecklist = welcomeChecklistReady ? (
    <CalendarWelcomeChecklist
      key={sessionEmail}
      settings={calendarViewSettings}
      {...checklistSave}
      reopened={welcomeChecklistReopened}
      hasCalendarAccount={hasAnyCalendarAccount}
      onCommandMenu={openCommandMenu}
      onConnectCalendar={() => openCalendarAccountDialog()}
      onConnectWorkspace={openWorkspaceDialog}
      schedulingTutorial={{
        open: schedulingTutorialOpen,
        onOpenChange: setSchedulingTutorialOpen,
      }}
      {...(schedulingLinksEnabled
        ? {
            onScheduling: () => void openSchedulingPanel(null, "one_off"),
          }
        : {})}
      onAddTimeZone={() => {
        setGridTimeZonePickerIntent("add");
        setGridTimeZonePickerOpen(true);
      }}
      onEnableNotifications={() => {
        if (typeof Notification === "undefined") return;
        void Notification.requestPermission();
      }}
    />
  ) : null;
  const canRenderWelcomeChecklist =
    welcomeChecklistReady &&
    !shortcutsOpen &&
    !railSelectedEvent &&
    !selectedEventId;
  const welcomeChecklistVisible =
    canRenderWelcomeChecklist &&
    (mobileSidebar ? showPhonePanel : detailsRailVisible) &&
    !eventPopover &&
    !inlineEventEditor &&
    !inlineSchedulingPanel &&
    !showSearchResults &&
    !selectedHoldEvent &&
    (house ||
      !compactWelcomeChecklistViewport ||
      welcomeChecklistReopened);
  const dockedHeaderControl =
    detailsRailVisible &&
    Boolean(selectedEvent) &&
    !inlineSchedulingPanel &&
    !showSearchResults &&
    !inlineEventEditor &&
    !eventPopover &&
    !createInPopover;
  const canToggleDetailsRail = !paneHidesContextPanel || onEventPage;
  const detailsRailControl = (
    <div className="calendar-details-rail-control">
      <ContextToggle
        className="calendar-details-rail-toggle"
        type="button"
        variant="ghost"
        size={isHouseSkin ? "icon-xs" : "icon-sm"}
        disabled={isMeetWithMode}
        aria-label={t(
          isMeetWithMode
            ? "calendarStudio.cannotHideContextPanelInMeetWith"
            : detailsRailVisible
              ? "calendarStudio.hideContextPanel"
              : "calendarStudio.showContextPanel",
        )}
        onMouseEnter={() => {
          if (mode === "day") contextToggleTooltip.schedule(true, 500);
        }}
        onMouseLeave={() => contextToggleTooltip.schedule(false, 150)}
        onFocus={() => {
          if (mode === "day") contextToggleTooltip.schedule(true, 500);
        }}
        onBlur={() => contextToggleTooltip.schedule(false, 0)}
        onClick={(event) => {
          contextToggleTooltip.schedule(false, 0);
          if (event.detail === 0) event.currentTarget.blur();
          toggleDetailsRail();
        }}
      >
        {detailsRailVisible || mode === "day" ? (
          <IconLayoutSidebarRight size={16} aria-hidden="true" />
        ) : (
          <IconLayoutSidebarRightExpand size={16} aria-hidden="true" />
        )}
      </ContextToggle>
      <span
        className="calendar-details-rail-tooltip-bridge"
        aria-hidden="true"
      />
      <span
        className={`calendar-details-rail-tooltip${mode === "day" ? " calendar-day-panel-tooltip" : ""}`}
        id="calendar-details-rail-toggle-tooltip"
        data-day-tooltip-open={
          mode === "day" ? contextToggleTooltip.open : undefined
        }
        role="tooltip"
      >
        <span>
          {t(
            isMeetWithMode
              ? "calendarStudio.cannotHideContextPanelInMeetWith"
              : detailsRailVisible
                ? "calendarStudio.hideContextPanel"
                : "calendarStudio.showContextPanel",
          )}
        </span>
        {!isMeetWithMode ? <CalendarPanelShortcutKeys /> : null}
      </span>
    </div>
  );

  const shell = (
    <div
      aria-hidden={settingsRouteActive || undefined}
      className="calendar-shell"
      data-calendar-inline={inline ? "true" : undefined}
      {...houseRoot}
      data-create-preview-hidden={
        failedCreatePreviewTarget !== null &&
        failedCreatePreviewTarget === editTarget
          ? "true"
          : undefined
      }
      data-initialized={shellReady}
      data-pane-hides-context-panel={paneHidesContextPanel || undefined}
      data-sidebar-peeking={(sidebarPeeking && !leftRailVisible) || undefined}
      inert={settingsRouteActive || undefined}
      ref={calendarShellCallbackRef}
    >
      {showSchedulingManager ? (
        <CalendarSchedulingManagerContainer
          sidebarVisible={leftRailVisible || sidebarPeeking}
          pinned={schedulingManagerPinned}
          hourCycle={timeFormatHourCycle}
          onPinnedChange={setSchedulingManagerPinned}
          onCreate={(type) => {
            void openSchedulingPanel(null, type);
          }}
          onSelect={(id) => {
            void openSchedulingPanel(id);
          }}
          onRowAction={(id, action) => {
            setSchedulingLinkIntent((current) => ({
              id,
              action,
              nonce: (current?.nonce ?? 0) + 1,
            }));
            void openSchedulingPanel(id);
          }}
          onClose={requestCloseSchedulingPanel}
        />
      ) : null}
      {!inline &&
      !shellReady &&
      !settingsRouteActive &&
      typeof document !== "undefined"
        ? createPortal(<CalendarInitialSkeleton />, document.body)
        : null}
      <CalendarViewSettingsMutationController
        key={sessionEmail === null ? "signed-out" : `owner:${sessionEmail}`}
        ownerEmail={sessionEmail}
        owner={calendarSettingsOwnerRef.current}
        ownerRef={calendarSettingsOwnerRef}
        activeRef={calendarStudioActiveRef}
        ref={calendarViewSettingsMutationRef}
      />
      <Dialog
        open={settingsRouteActive && !suppressSettingsSurface}
        onOpenChange={(open) => {
          if (!open) {
            navigate(readSettingsReturnPath() ?? "/home", {
              replace: true,
            });
          }
        }}
      >
        <>
          {mobileSidebarOverlayOpen ? (
            <div
              aria-hidden="true"
              className="calendar-left-rail-backdrop"
              onClick={() => setMobileSidebarVisible(false)}
            />
          ) : null}
          {leftRailVisible || sidebarPeeking ? (
            <CalendarStudioSidebarContainer
              welcomeChecklist={isHouseSkin ? welcomeChecklist : null}
              blockRules={blockRules}
              account={{
                profileName:
                  presentQaFixtureDisplayName(session.session?.name) ?? "",
                profileEmail:
                  presentQaFixtureAccountLabel(session.session?.email) ?? "",
                profileImageUrl,
                connectedAccounts,
                onOpenProfileSettings: () => navigateToSettings("profile"),
                onOpenSettings: () => navigateToSettings(),
                onPrefetchSettings: prefetchSettings,
                onOpenCalendarAccounts: () =>
                  navigateToSettings(
                    "calendar-account",
                    settingsCalendarAccounts[0]?.id,
                  ),
              }}
              createPending={createPending}
              canCreateEvent={calendarCanCreateEvent({
                calendarsLoaded: hasCalendarData,
                calendarCount: calendars.length,
                maintenance,
                readFailed: eventReadFailureReason !== undefined,
              })}
              isSchedulingPanelOpen={isSchedulingPanelOpen}
              needsGoogleAttention={needsGoogleAttention}
              needsGoogleGrant={needsGoogleGrant}
              needsGoogleReconnect={needsGoogleReconnect}
              canGrantGoogle={googleConnection?.canGrant}
              onShowWelcomeChecklist={
                welcomeChecklistReady &&
                (effectiveChecklist.dismissedWelcomeChecklist ||
                  (!isHouseSkin &&
                    welcomeChecklistDotVisible &&
                    !welcomeChecklistVisible))
                  ? () => {
                      if (isHouseSkin) {
                        checklistSave.clearError();
                        checklistReopenRevisionRef.current += 1;
                        setWelcomeChecklistReopened(true);
                        updateCalendarViewSettingsRef.current({
                          dismissedWelcomeChecklist: false,
                        });
                        return;
                      }
                      const intent = ++eventSelectionIntentRef.current;
                      const popoverOpen = eventPopoverRef.current !== null;
                      void (async () => {
                        if (!(await closeEventPopoverRef.current(true))) return;
                        if (
                          !popoverOpen &&
                          editTarget &&
                          !(await editorBeforeCloseRef.current())
                        )
                          return;
                        if (
                          !calendarStudioActiveRef.current ||
                          eventSelectionIntentRef.current !== intent
                        )
                          return;
                        setEditTarget(null);
                        checklistSave.clearError();
                        checklistReopenRevisionRef.current += 1;
                        setWelcomeChecklistReopened(true);
                        updateCalendarViewSettingsRef.current({
                          dismissedWelcomeChecklist: false,
                        });
                        setActiveTab("current");
                        setDetailsRailVisible(true);
                        setMobileSidebarVisible(false);
                        setMobilePanelOpen(true);
                        if (location.pathname === "/search") clearInput();
                        else
                          updateUrlRef.current({ eventId: null, panel: null });
                      })();
                    }
                  : undefined
              }
              welcomeChecklistDot={welcomeChecklistDotVisible}
              onOpenShortcutHelp={(opener) =>
                openShortcutHelp(undefined, opener)
              }
              onFocusShortcutHelp={() => shortcutsSearchRef.current?.focus()}
              onOpenFeedback={feedbackEntry}
              onOpenTimeInsights={
                isAuthenticated
                  ? () => {
                      if (mobileSidebarOverlayOpen)
                        setMobileSidebarVisible(false);
                      setTimeInsightsTrigger("sidebar");
                    }
                  : undefined
              }
              onOpenCommandMenu={openCommandMenu}
              onOpenSearch={() => openSearch()}
              onCreateEvent={() => void openDefaultCreate()}
              onOpenSchedulingPanel={() => void openSchedulingPanel()}
              onCloseSchedulingPanel={requestCloseSchedulingPanel}
              meetWithEvents={directoryEvents}
              people={directoryPeople}
              contactsUnavailable={contactsUnavailable}
              teammates={teammateOverlays.entries}
              onHideTeammates={teammateOverlays.clear}
              onTeammateVisibilityChange={(teammate, options) => {
                if (options.exclusive)
                  teammateOverlays.entries.forEach((entry) =>
                    teammateOverlays.setVisible(
                      entry.id,
                      entry.id === teammate.id,
                    ),
                  );
                else
                  teammateOverlays.setVisible(teammate.id, !teammate.visible);
              }}
              onTeammateColorChange={(teammate, color) => {
                teammateOverlays.setColor(teammate.id, color);
              }}
              onPinTeammateCalendar={(teammate) => {
                teammateOverlays.setPinned(teammate.id, !teammate.pinned);
              }}
              onMeetWithTeammate={(teammate) => {
                const email =
                  teammate.email ?? teammate.id.replace(/^teammate:/, "");
                if (!email) return;
                if (mode === "month") {
                  showMonthViewRoadblockToast({
                    message: monthViewRoadblockMessage("meetWith", t),
                    onShowWeekView: () => updateUrl({ view: "week" }),
                    translate: t,
                  });
                  return;
                }
                void openMeetWithDraftRef.current([
                  {
                    email,
                    ...(teammate.name !== email
                      ? { displayName: teammate.name }
                      : {}),
                  },
                ]);
              }}
              onRemoveTeammate={(teammate) => {
                const email =
                  teammate.email ?? teammate.id.replace(/^teammate:/, "");
                if (email) teammateOverlays.remove([email]);
              }}
              onRequestMeetWith={openMeetWith}
              onMeetWith={(attendee) => {
                if (mode === "month") {
                  showMonthViewRoadblockToast({
                    message: monthViewRoadblockMessage("meetWith", t),
                    onShowWeekView: () => updateUrl({ view: "week" }),
                    translate: t,
                  });
                  return;
                }
                void openMeetWithDraftRef.current([attendee]);
              }}
              onAddCalendarAccount={() => openCalendarAccountDialog()}
              onOpenGooglePermissions={() => openGooglePermissions()}
              onManageCalendarAccount={(accountId) => {
                setSettingsCalendarAccountId(accountId);
                navigateToSettings("calendar-account", accountId);
              }}
              miniMonthDate={miniMonthDate}
              selectedDate={selectedDate}
              visibleDates={
                mode === "week" && hiddenWeekdays.length > 0
                  ? visibleDateRange.filter(
                      (day) => !hiddenWeekdays.includes(day.getDay()),
                    )
                  : visibleDateRange
              }
              mode={mode}
              calendarViewSettings={calendarViewSettings}
              navigateDate={(date) => {
                setCalendarFlashDateKey(dateKey(date));
                return jumpToDate(date);
              }}
              setMiniMonthDate={setMiniMonthDate}
              activeCalendarId={defaultCalendarId}
              collapsedSidebarGroupIds={collapsedSidebarGroupIds}
              expandedAgendaCalendarId={expandedAgendaCalendarId}
              onCreateEventInCalendar={(calendarId) =>
                void openDefaultCreate(calendarId)
              }
              sidebarCalendarGroups={sidebarCalendarGroups}
              rowVisibility={rowVisibility}
              persistableCalendarAccountIds={persistableCalendarAccountIds}
              setLocalCollapsedAccountIds={setLocalCollapsedAccountIds}
              updateCalendarViewSettings={updateCalendarViewSettings}
              changeCalendarColor={changeCalendarColor}
              toggleCalendar={toggleCalendar}
              removeCalendarFromList={requestRemoveCalendar}
              setExpandedAgendaCalendarId={setExpandedAgendaCalendarId}
              upcomingMeetingEvents={upcomingMeetingEvents}
              upcomingLoading={isAgendaReadWaiting(
                upcomingRead,
                eventQuery.isError,
              )}
              upcomingError={upcomingRead.isError && !upcomingRead.data}
              primaryTimeZoneId={primaryTimeZoneId}
              format24HourTime={format24HourTime}
              {...(selectedEventId === undefined ? {} : { selectedEventId })}
              {...(eventPopover?.eventId === undefined
                ? {}
                : { eventPopoverId: eventPopover.eventId })}
              openEventPopover={openEventPopover}
              openEventPopoverEditor={openEventPopoverEditor}
            />
          ) : null}
          {gridTimeZonePickerOpen ? (
            <div hidden>
              <CalendarTimeZoneControls
                localTimeZoneId={localTimeZoneId}
                accountTimeZoneId={accountTimeZoneId}
                displayTimeZones={calendarViewSettings.displayTimeZones}
                temporaryTimeZoneId={temporaryTimeZoneId}
                gridPickerOpen={gridTimeZonePickerOpen}
                gridPickerIntent={gridTimeZonePickerIntent}
                gridPickerAnchorRef={gridTimeZoneLabelRef}
                onGridPickerOpenChange={handleGridTimeZonePickerOpenChange}
                onDisplayTimeZonesChange={(displayTimeZones) =>
                  updateCalendarViewSettings({ displayTimeZones })
                }
                onTemporaryTimeZoneChange={setTemporaryTimeZoneId}
              />
            </div>
          ) : null}

          {!inline ? (
            <div className="calendar-left-rail-toggle-control">
              <Button
                onMouseOver={(event) => {
                  const previous = event.relatedTarget;
                  if (
                    mode === "day" &&
                    (!(previous instanceof Node) ||
                      !event.currentTarget.contains(previous))
                  )
                    sidebarToggleTooltip.schedule(true, 500);
                }}
                onMouseLeave={() => sidebarToggleTooltip.schedule(false, 150)}
                onFocus={() => {
                  if (mode === "day") sidebarToggleTooltip.schedule(true, 500);
                }}
                onBlur={() => sidebarToggleTooltip.schedule(false, 0)}
                onClickCapture={() => sidebarToggleTooltip.schedule(false, 0)}
                className="calendar-icon-button calendar-left-rail-toggle"
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={leftRailToggleLabel}
                onMouseEnter={() => {
                  if (!mobileSidebar && !leftRailVisible)
                    setSidebarPeeking(true);
                }}
                onClick={() =>
                  updateSidebarAwareSettings({
                    sidebarVisible: !leftRailVisible,
                  })
                }
              >
                {referenceTheme && mode === "day" && !mobileSidebar ? (
                  <IconLayoutSidebar
                    size={18}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                ) : leftRailVisible ? (
                  <IconLayoutSidebarLeftCollapse
                    size={16}
                    strokeWidth={1}
                    aria-hidden="true"
                  />
                ) : (
                  <IconLayoutSidebarLeftExpand size={16} aria-hidden="true" />
                )}
              </Button>
              <span
                className="calendar-left-rail-toggle-tooltip-bridge"
                aria-hidden="true"
              />
              <span
                className={`calendar-details-rail-tooltip calendar-left-rail-toggle-tooltip${mode === "day" ? " calendar-day-panel-tooltip" : ""}`}
                id="calendar-left-rail-toggle-tooltip"
                data-day-tooltip-open={
                  mode === "day" ? sidebarToggleTooltip.open : undefined
                }
                role="tooltip"
              >
                <span>{leftRailToggleLabel}</span>
                <CalendarPanelShortcutKeys modifier />
              </span>
            </div>
          ) : null}

          <main
            inert={mobileSidebarOverlayOpen || undefined}
            className="calendar-main"
            {...houseMain}
            {...houseCanvas}
            style={
              showSchedulingManager && schedulingManagerPinned
                ? { marginInlineStart: 300 }
                : undefined
            }
            data-left-rail-hidden={!leftRailVisible}
            data-event-editor-open={editTarget !== null && !eventPopover}
            onPointerOver={(event) => {
              if (
                event.target instanceof Element &&
                event.target.closest("[data-event-id]")
              ) {
                preloadCalendarEventSurfaces().catch(() => {
                  // Opening the event loads the same modules and reports a failure there.
                });
              }
            }}
            onPointerDownCapture={(event) => {
              if (
                event.button !== 0 ||
                !event.isPrimary ||
                editTarget?.mode !== "create" ||
                createInPopover
              ) {
                return;
              }
              const target =
                event.target instanceof Element ? event.target : null;
              if (
                !target?.closest(".calendar-grid-surface") ||
                target.closest(
                  '[data-calendar-event-editor],button,[role="button"],a,input,textarea,select,[contenteditable="true"]',
                )
              ) {
                return;
              }
              void editorBeforeCloseRef.current("outside");
            }}
          >
            {!inline ? (
              <CalendarStudioToolbarSurface
                eventsLoading={
                  isAuthenticated && eventQuery.isFetching && eventsPending
                }
                googleCalendarPaused={eventReadPaused}
                showOfferStateError={
                  isAuthenticated && googleOfferStateQuery.isError
                }
                offerStateFetching={googleOfferStateQuery.isFetching}
                onRetryOfferState={() => void googleOfferStateQuery.refetch()}
                showGoogleConnectOffer={
                  showGoogleConnectOffer && !showBlockingConnectDialog
                }
                connectCalendarDialogEmail={sessionEmail ?? ""}
                onConnectGoogleCalendar={() => void connectGoogleCalendar()}
                connectDialogOpen={blockingConnectVisible}
                profileName={
                  presentQaFixtureDisplayName(session.session?.name) ?? ""
                }
                profileEmail={
                  presentQaFixtureAccountLabel(session.session?.email) ?? ""
                }
                profileImageUrl={profileImageUrl}
                connectedAccounts={connectedAccounts}
                referenceTheme={referenceTheme}
                leftRailHidden={!leftRailVisible}
                onOpenProfileSettings={() => navigateToSettings("profile")}
                onOpenCommandMenu={openCommandMenu}
                focusBlocksControl={
                  focusBlocksEnabled && !settingsRouteActive ? (
                    <CalendarFocusBlocksControl
                      calendarId={defaultCalendarId || undefined}
                      selectedDate={selectedDate}
                      mode={mode}
                      weekStartsOn={calendarViewSettings.weekStartsOn}
                      alignDateToStart={alignDateToStart}
                      showWeekends={calendarViewSettings.showWeekends}
                      timeZone={primaryTimeZoneId}
                      phone={phoneWidth}
                      disabled={
                        !calendarCanCreateEvent({
                          calendarsLoaded: hasCalendarData,
                          calendarCount: calendars.length,
                          maintenance,
                          readFailed: eventReadFailureReason !== undefined,
                        })
                      }
                    />
                  ) : null
                }
                onOpenAgent={
                  agentCardEnabled && !settingsRouteActive
                    ? () => void openAgentPanel()
                    : undefined
                }
                onOpenSettings={() => navigateToSettings()}
                onOpenCalendarList={() =>
                  updateSidebarAwareSettings({ sidebarVisible: true })
                }
                onOpenShortcutHelp={() => openShortcutHelp()}
                onOpenPrint={
                  isAuthenticated && !settingsRouteActive
                    ? setPrintPreviewTrigger
                    : undefined
                }
                onOpenTimeInsights={
                  isAuthenticated && !settingsRouteActive
                    ? () => setTimeInsightsTrigger("account")
                    : undefined
                }
                onPrefetchSettings={prefetchSettings}
                onOpenCalendarAccounts={() =>
                  navigateToSettings(
                    "calendar-account",
                    settingsCalendarAccounts[0]?.id,
                  )
                }
                onAddCalendarAccount={() => openCalendarAccountDialog()}
                customViewChip={
                  customView || unavailableCustomView ? (
                    <div className="flex shrink-0 items-center px-3 py-1">
                      <CustomViewChip
                        title={
                          customView?.title ??
                          t("calendarStudio.customViewUnavailable")
                        }
                        {...(customView
                          ? {
                              count: new Set(
                                gridEvents
                                  .filter((event) =>
                                    focusEventIds?.has(event.id),
                                  )
                                  .map((event) => event.id),
                              ).size,
                            }
                          : {})}
                        dismissLabel={t("calendarStudio.clearCustomView")}
                        onDismiss={clearCustomView}
                      />
                    </div>
                  ) : null
                }
                title={
                  overviewYear === null
                    ? rangeTitle
                    : t("calendarStudio.yearView")
                }
                yearOverviewOpen={overviewYear !== null}
                onOpenTasks={() => void openTasksPage()}
                onCreateTask={() => void openTasksPage(true)}
                onOpenYearOverview={() =>
                  void openYearOverview(
                    overviewYear ?? selectedDate.getFullYear(),
                  )
                }
                weekNumber={
                  calendarViewSettings.showWeekNumbers && mode !== "month"
                    ? calendarPeriodWeekNumber({
                        mode,
                        date: selectedDate,
                        weekStartsOn: calendarViewSettings.weekStartsOn,
                        alignDateToStart,
                        showWeekends: calendarViewSettings.showWeekends,
                      })
                    : null
                }
                mode={mode}
                dayCount={calendarDayCountFromViewMode(mode)}
                date={dateKey(selectedDate)}
                todayDateKey={dateKeyAtTimeZone(new Date(), primaryTimeZoneId)}
                todayHour={wallTimeAt(new Date(), primaryTimeZoneId).hour}
                locale={dateQueryLocale}
                datePickerOpen={datePickerOpen}
                canCreate={calendarCanCreateEvent({
                  calendarsLoaded: hasCalendarData,
                  calendarCount: calendars.length,
                  maintenance,
                  readFailed: eventReadFailureReason !== undefined,
                })}
                viewSettings={calendarViewSettings}
                compactSchedule={
                  mobileSidebar
                    ? {
                        open: showCompactSchedule,
                        onToggle: () => setCompactScheduleOpen((open) => !open),
                      }
                    : undefined
                }
                onPrevious={(alternate) =>
                  alternate ? goPreviousWeek() : goPrevious()
                }
                onNext={(alternate) => (alternate ? goNextWeek() : goNext())}
                onToday={(alternate) => {
                  setCompactScheduleOpen(false);
                  if (overviewYear !== null) {
                    void openYearOverview(
                      resolveInitialCalendarDate(
                        undefined,
                        primaryTimeZoneId,
                      ).getFullYear(),
                    );
                    return;
                  }
                  const target = calendarTodayNavigation(
                    calendarViewSettings.todayAction,
                    resolveInitialCalendarDate(undefined, primaryTimeZoneId),
                    alternate,
                  );
                  void jumpToDate(target.date, target.alignDateToStart);
                }}
                onViewChange={(view) => {
                  setCompactScheduleOpen(false);
                  switchCalendarView(view);
                }}
                onOpenOtherDayCounts={() => setDayCountPickerOpen(true)}
                onDatePickerOpenChange={setDatePickerOpen}
                onDateSelect={(date) => {
                  setCompactScheduleOpen(false);
                  goToChosenDate(date);
                  setDatePickerOpen(false);
                }}
                onNewEvent={() => void openDefaultCreate()}
                onCreateAppointment={
                  schedulingLinksEnabled &&
                  mobileSidebar &&
                  !settingsRouteActive
                    ? () => void openSchedulingPanel(null, "recurring")
                    : undefined
                }
                onOpenSearch={() => openSearch()}
                onOpenCompactSupport={
                  mobileSidebar && !settingsRouteActive
                    ? feedbackEntry
                    : undefined
                }
                onViewSettingsChange={updateCalendarViewSettings}
                onOpenViewSettings={() => navigateToSettings()}
              />
            ) : null}

            <CalendarStudioGridSurface
              bootPending={bootGridPending}
              schedule={
                showCompactSchedule ? (
                  <section
                    id="calendar-compact-schedule"
                    aria-labelledby="calendar-compact-schedule-title"
                    className="flex min-h-0 flex-1 flex-col"
                  >
                    <h2
                      id="calendar-compact-schedule-title"
                      className="px-3 py-2 text-sm font-semibold"
                    >
                      {t("calendarStudio.scheduleView")}
                    </h2>
                    <CalendarAgendaView
                      events={visibleUpcomingEvents}
                      primaryCalendarId={activeCalendarId || undefined}
                      loading={isAgendaReadWaiting(
                        upcomingRead,
                        eventQuery.isError,
                      )}
                      error={
                        upcomingRead.isError && !upcomingRead.data
                          ? t("calendarStudio.agendaLoadFailed")
                          : null
                      }
                      onRetry={() => {
                        if (upcomingSharesEventQuery) void eventQuery.refetch();
                        else void upcomingMeetingQuery.refetch();
                      }}
                      timeZone={primaryTimeZoneId}
                      format24HourTime={format24HourTime}
                      selectedEventId={eventPopover?.eventId ?? selectedEventId}
                      eventPopoverId={eventPopover?.eventId}
                      onOpenEventPopover={(event, anchor) =>
                        void openEventPopover(event, anchor)
                      }
                      onDoubleClickEvent={(event, anchor) =>
                        void openEventPopoverEditor(event, anchor)
                      }
                    />
                  </section>
                ) : null
              }
              yearOverview={
                overviewYear === null ? null : (
                  <CalendarYearOverview
                    year={overviewYear}
                    todayDateKey={dateKeyAtTimeZone(
                      new Date(),
                      primaryTimeZoneId,
                    )}
                    weekStartsOn={calendarViewSettings.weekStartsOn}
                    onChangeYear={(year) => void openYearOverview(year)}
                    onSelectDate={(date) =>
                      void navigateDate(date, false, "day")
                    }
                  />
                )
              }
              focusEventIds={focusEventIds}
              periodLengthControl={
                inline ? undefined : (
                  <CalendarPeriodLengthControl
                    mode={mode}
                    count={
                      calendarDayCountFromViewMode(mode) ??
                      (mode === "day" ? 1 : 7 - hiddenWeekdays.length)
                    }
                    onViewChange={(view) => {
                      const periodStart =
                        mode === "week" && hiddenWeekdays.length > 0
                          ? (visibleDateRange.find(
                              (day) => !hiddenWeekdays.includes(day.getDay()),
                            ) ?? firstVisibleDate)
                          : firstVisibleDate;
                      updateUrl({
                        view,
                        date: dateKey(viewSwitchDate(view, periodStart)),
                        persistPeriod: true,
                      });
                    }}
                  />
                )
              }
              retryingPartialRead={partialEventRead}
              readFailure={
                eventReadFailureReason ??
                (accountReadFailed
                  ? calendarReadFailureText(googleConnectionQuery.error)
                  : undefined)
              }
              sessionExpired={eventReadSessionExpired}
              onSignIn={() => {
                window.location.assign(buildSignInReturnHref());
              }}
              hasIncompleteEvents={
                !eventReadPaused &&
                calendarEventsIncomplete({
                  eventQueryError: eventQuery.isError,
                  hasCalendarData,
                  unreadableEvents:
                    calendarData?.eventReadIssues?.unreadableEvents,
                  coverageComplete: calendarData?.coverage?.complete,
                  awaitingRead: calendarData?.awaitingRead,
                })
              }
              retryDisabled={
                !accountReadFailed &&
                !retryUpcomingSeparately &&
                (eventRetryCoolingDown || eventQuery.isFetching)
              }
              onRetry={() => {
                if (!eventRetryCoolingDown)
                  void eventQuery.refetch({ cancelRefetch: false });
                if (accountReadFailed) void googleConnectionQuery.refetch();
                if (retryUpcomingSeparately)
                  void upcomingMeetingQuery.refetch();
              }}
              {...(reconnectableGoogleConnection &&
              eventQuery.isError &&
              isCalendarConnectionFailure(eventQuery.error)
                ? {
                    onReconnect: () =>
                      void connectGoogleCalendar(reconnectableGoogleConnection),
                  }
                : {})}
              mode={mode}
              focusRequest={calendarGridFocusRequest}
              openingMinuteOfDay={openingMinuteOfDay}
              nowRevealRequest={nowRevealRequest}
              flashingDateKey={calendarFlashDateKey}
              primaryCalendarId={activeCalendarId || undefined}
              date={selectedDate}
              phonePaging={
                phonePages
                  ? {
                      pages: phonePages,
                      events: [
                        phonePreviewEvents(
                          previousPhoneRange,
                          previousPhonePayload,
                        ),
                        phonePreviewEvents(nextPhoneRange, nextPhonePayload),
                      ],
                      onNavigate: async (date) => {
                        try {
                          return (await navigateDate(date)) === true;
                        } catch (error) {
                          setMutationError(
                            actionErrorMessage(error) ??
                              t("calendarStudio.changeFailed"),
                          );
                          return false;
                        }
                      },
                    }
                  : undefined
              }
              referenceTheme={referenceTheme}
              weekStartsOn={calendarViewSettings.weekStartsOn}
              showWeekNumbers={calendarViewSettings.showWeekNumbers}
              alignDateToStart={alignDateToStart}
              firstWeekView={openedPhoneWeekRef.current}
              hourCycle={timeFormatHourCycle}
              timeZones={gridTimeZones}
              timeZoneLabelRef={gridTimeZoneLabelRef}
              temporaryTimeZoneId={temporaryTimeZoneId}
              {...(mode === "day" || mode === "week"
                ? {
                    renderAddTimeZoneControl:
                      gridTimeZones.filter(
                        (zone) => zone.id !== temporaryTimeZoneId,
                      ).length < MAX_CALENDAR_DISPLAY_TIME_ZONES ? (
                        <CalendarDayTimeZoneHeader
                          addControl
                          zone={{ id: "placeholder", role: "secondary" }}
                          defaultLabel=""
                          displayTimeZones={
                            calendarViewSettings.displayTimeZones
                          }
                          accountTimeZoneId={accountTimeZoneId}
                          localTimeZoneId={localTimeZoneId}
                          temporaryTimeZoneId={temporaryTimeZoneId}
                          onDisplayTimeZonesChange={(displayTimeZones) =>
                            updateCalendarViewSettings({ displayTimeZones })
                          }
                          onTemporaryTimeZoneChange={setTemporaryTimeZoneId}
                        />
                      ) : null,
                  }
                : {})}
              renderTimeZoneHeader={(zone, defaultLabel, cellProps) => (
                <CalendarDayTimeZoneHeader
                  {...(cellProps ? { cellProps } : {})}
                  zone={zone}
                  defaultLabel={defaultLabel}
                  displayTimeZones={calendarViewSettings.displayTimeZones}
                  accountTimeZoneId={accountTimeZoneId}
                  localTimeZoneId={localTimeZoneId}
                  temporaryTimeZoneId={temporaryTimeZoneId}
                  onDisplayTimeZonesChange={(displayTimeZones) =>
                    updateCalendarViewSettings({ displayTimeZones })
                  }
                  onTemporaryTimeZoneChange={setTemporaryTimeZoneId}
                />
              )}
              showWeekends={calendarViewSettings.showWeekends}
              hiddenWeekdays={hiddenWeekdays}
              showAllDaySection={allDaySectionVisible}
              // Give half-hour meetings room for a title and time using the
              // same hour scale as zoom, dragging, and the current-time ruler.
              desktopHourHeight={isHouseSkin ? 80 : undefined}
              densityZoomLevel={calendarViewSettings.densityZoomLevel}
              onToggleAllDaySection={() =>
                setAllDaySectionVisible((visible) => !visible)
              }
              onAddTimeZone={
                getCalendarGridTimeZones(
                  calendarViewSettings.displayTimeZones,
                  accountTimeZoneId,
                  null,
                ).length < MAX_CALENDAR_DISPLAY_TIME_ZONES
                  ? () => openGridTimeZonePicker("add")
                  : undefined
              }
              events={gridEvents}
              conflictPreviewGhosts={
                conflictPreviewFlag.enabled && activeConflictPreview
                  ? activeConflictPreview.alternatives
                  : undefined
              }
              activeConflictPreviewId={
                conflictPreviewFlag.enabled
                  ? activeConflictPreviewOptionId
                  : null
              }
              conflictPreviewEventTitle={activeConflictPreview?.eventTitle}
              onSelectConflictPreview={
                conflictPreviewFlag.enabled && activeConflictPreview
                  ? (option) => {
                      conflictPreviewSeqRef.current += 1;
                      setRequestedConflictPreview({
                        eventId: activeConflictPreview.eventId,
                        option,
                        seq: conflictPreviewSeqRef.current,
                      });
                    }
                  : undefined
              }
              blockingDestinations={blockingDestinations}
              onBlockOnCalendar={blockEventOnCalendar}
              onRemoveBlock={removeEventBlock}
              eventPopoverId={eventPopover?.eventId}
              loading={gridLoading}
              previewReady={calendarGridReady}
              canCreateEvent={calendarCanCreateEvent({
                calendarsLoaded: hasCalendarData,
                calendarCount: calendars.length,
                maintenance,
                readFailed: eventReadFailureReason !== undefined,
              })}
              selectedEventId={
                eventPopover?.eventId ??
                (createPlaceholder
                  ? CREATE_PLACEHOLDER_EVENT_ID
                  : (selectedEventId ?? pendingEventId))
              }
              restoredGroupSelection={groupSelection}
              onGroupSelectionChange={setGroupSelection}
              onClearEventSelection={() => {
                const intent = ++eventSelectionIntentRef.current;
                const popoverOpen = eventPopoverRef.current !== null;
                void (async () => {
                  // The popover's close already asks its own editor; only a rail editor needs asking here.
                  if (!(await closeEventPopoverRef.current())) return;
                  if (
                    !popoverOpen &&
                    editTarget &&
                    !(await editorBeforeCloseRef.current())
                  )
                    return;
                  if (
                    !calendarStudioActiveRef.current ||
                    eventSelectionIntentRef.current !== intent
                  )
                    return;
                  setGroupSelection(null);
                  setEditTarget(null);
                  updateUrl({ eventId: null });
                })();
              }}
              selectAllRequest={selectAllRequest}
              onMoveEvent={moveEvent}
              onResizeEvent={(event, startAt, endAt, anchor) =>
                moveEvent(event, startAt, endAt, undefined, anchor)
              }
              onPreviewEvent={previewDraftTime}
              canMoveEvent={(event) =>
                event.id === CREATE_PLACEHOLDER_EVENT_ID ||
                canEditCalendarEvent(event, calendars)
              }
              onSelectDate={selectDateFromCalendar}
              onAllDayOverflow={(date) => {
                setAllDaySectionVisible(true);
                void navigateDate(date, false, "day");
              }}
              onOpenEventPopover={(event, anchor) => {
                if (event.id !== CREATE_PLACEHOLDER_EVENT_ID) {
                  if (mobileSidebar) triggerHapticImpact("light");
                  void openEventPopover(event, anchor, {
                    keepGridFocus: true,
                    anchoredPopover: mode === "month" || eventPanelFloats,
                  });
                }
              }}
              onPrefetchEvent={(event) => {
                if (
                  event.id !== CREATE_PLACEHOLDER_EVENT_ID &&
                  !event.id.startsWith(OPTIMISTIC_COPY_ID_PREFIX) &&
                  !event.holdGroupId
                ) {
                  prefetchEventDetail(event.id, event.id);
                }
              }}
              onDoubleClickEvent={(event, anchor) => {
                if (event.id !== CREATE_PLACEHOLDER_EVENT_ID)
                  void openEventPopoverEditor(event, anchor);
              }}
              onRespondToEvent={(event, response) =>
                void respondToEvent(event, response)
              }
              onSetEventAvailability={(event, transparency) =>
                void setEventAvailability(event, transparency)
              }
              onSetEventColor={(event, colorId) =>
                void setEventColor(event, colorId)
              }
              onRemoveEvent={removeEvent}
              clipboardActions={{
                canCopy: canCopyEvent,
                canCut: (event) => canEditCalendarEvent(event, calendars),
                copy: (copied) => {
                  void clipboardController.copy(copied);
                },
                cut: (copied) => {
                  void clipboardController.cut(copied);
                },
                duplicate: (copied) => createEventCopies(copied, null),
                copiedEventCount,
                copiedHoldCount: copiedEventsRef.current?.events.some(
                  (event) => event.holdGroupId,
                )
                  ? copiedEventCount
                  : 0,
                pasteAt: pasteCopiedEventsAt,
              }}
              onCreateAt={(date, hour, allDay, minute, endMinute, endDate) => {
                if (
                  markSchedulingTimeRange({
                    date,
                    hour,
                    allDay,
                    minute,
                    endMinute,
                    timeZone: primaryTimeZoneId,
                  })
                )
                  return;
                void openEditor(
                  date,
                  hour,
                  allDay,
                  minute,
                  endMinute,
                  "title",
                  undefined,
                  undefined,
                  undefined,
                  undefined,
                  endDate,
                );
              }}
              onCreateAtInTimeZone={({
                date,
                hour,
                allDay,
                minute,
                endMinute,
                endDate,
                timeZoneId,
              }) => {
                if (
                  markSchedulingTimeRange({
                    date,
                    hour,
                    allDay,
                    minute,
                    endMinute,
                    timeZone: timeZoneId,
                  })
                )
                  return;
                void openEditor(
                  date,
                  hour,
                  allDay,
                  minute,
                  endMinute,
                  "title",
                  timeZoneId,
                  undefined,
                  undefined,
                  undefined,
                  endDate,
                );
              }}
            />
          </main>

          {!inline && canToggleDetailsRail ? (
            <Button
              className="calendar-icon-button calendar-mobile-panel-toggle"
              inert={mobileSidebarOverlayOpen || undefined}
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("calendarStudio.mobilePanel")}
              aria-expanded={mobilePanelOpen}
              onClick={() => {
                if (mobilePanelOpen) dismissMobilePanel();
                else setMobilePanelOpen(true);
              }}
            >
              <IconLayoutSidebarRight size={16} aria-hidden="true" />
            </Button>
          ) : null}
          {!inline && canToggleDetailsRail && !dockedHeaderControl
            ? detailsRailControl
            : null}
          {mobilePortrait &&
          (showPhonePanel || showRailEditor) &&
          !showCompactSearchDetails ? (
            <div
              ref={mobileRightBackdropRef}
              aria-hidden="true"
              className="calendar-right-rail-backdrop"
              data-editor-mode={editTarget?.mode ?? undefined}
              data-created-editor={
                (portraitTabletEditor &&
                  editTarget?.mode === "edit" &&
                  editTarget.justCreated) ||
                keyboardSavedPhoneEditor
              }
              onClick={dismissMobilePanel}
            />
          ) : null}
          {!inline &&
          mobilePortrait &&
          calendarCanCreateEvent({
            calendarsLoaded: hasCalendarData,
            calendarCount: calendars.length,
            maintenance,
            readFailed: eventReadFailureReason !== undefined,
          }) &&
          !editTarget &&
          !eventPopover &&
          !mobilePanelOpen &&
          !showSearchResults &&
          !isSchedulingPanelOpen ? (
            <MobileCreate
              type="button"
              className="calendar-mobile-fab"
              data-calendar-create-entry
              aria-label={t("calendarStudio.newEventShortcut")}
              onClick={() => {
                void openDefaultCreate();
              }}
            >
              {referenceTheme ? (
                <svg
                  className="calendar-phone-create-icon"
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M11.5 4.5h-5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-6" />
                  <path d="m9 15 11-11" />
                </svg>
              ) : (
                <IconEdit size={21} aria-hidden="true" />
              )}
            </MobileCreate>
          ) : null}
          <aside
            ref={mobileRightRailRef}
            className="calendar-right-rail"
            inert={mobileSidebarOverlayOpen || undefined}
            tabIndex={-1}
            {...houseInspector}
            {...houseInspectorPart}
            data-search-open={location.pathname === "/search"}
            data-search-empty={
              location.pathname === "/search" && !searchQueryText
            }
            data-mobile-open={showPhonePanel}
            data-compact-event-details={showCompactSearchDetails || undefined}
            data-mobile-event={
              Boolean(railSelectedEvent) && !showPendingPhoneCreate
            }
            data-details-rail-visible={
              detailsRailVisible && !showPendingPhoneCreate
            }
            data-event-editor-open={showRailEditor}
            data-created-editor={
              (portraitTabletEditor &&
                editTarget?.mode === "edit" &&
                editTarget.justCreated) ||
              keyboardSavedPhoneEditor
            }
            data-editor-mode={showRailEditor ? editTarget?.mode : undefined}
            aria-label={t("calendarStudio.calendarSidePanel")}
          >
            {inline ||
            shortcutsOpen ||
            (mobileSidebar
              ? location.pathname !== "/search"
              : onEventPage || railShowsSelectedEvent) ? null : (
              <CalendarSearchInput
                inputRef={searchRef}
                value={inputText}
                focusHandlers={searchFocusHandlers}
                onChange={(value) => {
                  prefetchDirectionalCalendarSearch(value, sessionEmail);
                  changeInput(value, true);
                }}
                onClear={clearInput}
              />
            )}
            {searchPage ? (
              <Button
                className="calendar-search-cancel"
                type="button"
                variant="ghost"
                onClick={() => {
                  resetInput();
                  navigateFromSearch(calendarSearchExitHref(location.search));
                }}
              >
                {t("calendarStudio.cancel")}
              </Button>
            ) : null}
            <Tabs value="current" className="calendar-side-tabs">
              <CalendarStudioCurrentPanel
                key={editorDiscardKey}
                createPreview={
                  createPreview && mobileSidebar ? (
                    <CalendarEventCreatePreview
                      title={createPreview.title}
                      onTitleChange={(title) => setCreatePreview({ title })}
                    />
                  ) : null
                }
                scheduling={
                  inlineSchedulingPanel
                    ? (): CurrentSchedulingProps => ({
                        calendar:
                          calendars.find(
                            (choice) => choice.id === defaultCalendarId,
                          ) ??
                          primaryCalendar ??
                          null,
                        calendars,
                        hourCycle: timeFormatHourCycle,
                        conflictPreferences:
                          calendarViewSettings.schedulingConflictPreferences,
                        onConflictPreferencesChange: (preferences) =>
                          updateCalendarViewSettings({
                            schedulingConflictPreferences: preferences,
                          }),
                        selectedLinkId: schedulingLinkId,
                        linkIntent: schedulingLinkIntent,
                        // The panel consumes request IDs even in Month to
                        // prevent stale requests from replaying on view change.
                        createRequest:
                          mode !== "month" && pendingSchedulingCreate
                            ? schedulingCreateRequest
                            : 0,
                        createType: pendingSchedulingCreate ?? "one_off",
                        onCreateDraftOpened: () => {
                          if (!pendingSchedulingCreate) return;
                          setDetailsRailVisible(true);
                          const next = new URLSearchParams(searchParams);
                          next.delete("schedulingCreate");
                          setSearchParams(next, {
                            replace: true,
                            state: location.state,
                          });
                        },
                        monthView: mode === "month",
                        onBeforeCreate: () => {
                          if (mode !== "month") return true;
                          showMonthViewRoadblockToast({
                            message: monthViewRoadblockMessage("scheduling", t),
                            // Only switch the view; the panel keeps its own
                            // deferred draft and resumes it on the switch.
                            onShowWeekView: () => updateUrl({ view: "week" }),
                            translate: t,
                          });
                          return false;
                        },
                        onSelectLink: (id) =>
                          updateUrl({ schedulingLinkId: id }),
                        onClose: schedulingPanePersistence.requestClose,
                      })
                    : null
                }
                search={
                  showSearchResults
                    ? (): CurrentSearchProps => ({
                        query: searchInputPending ? inputText : searchQueryText,
                        events: displayedSearchEvents,
                        loading:
                          searchLoading ||
                          (searchInputPending &&
                            displayedSearchEvents.length === 0),
                        error: searchError,
                        hasMore: searchHasMore,
                        limitReached: searchLimitReached,
                        incomplete: searchIncomplete,
                        loadingMore: searchLoadingMore,
                        onLoadMore: loadMoreSearchResults,
                        onRetry: retrySearch,
                        timeZone: primaryTimeZoneId,
                        page: searchPage,
                        ...(timeFormatHourCycle === undefined
                          ? {}
                          : { hourCycle: timeFormatHourCycle }),
                        labels: {
                          heading: (query) =>
                            t("calendarStudio.searchResultsFor", { query }),
                          error: t("calendarStudio.searchFailed"),
                          retry: t("calendarStudio.retry"),
                          loading: t("calendarStudio.searching"),
                          moreAvailable: t("calendarStudio.moreSearchResults"),
                          limitReached: t("calendarStudio.searchResultLimit"),
                          empty: t("calendarStudio.noResults"),
                          today: t("calendarStudio.today"),
                          noUpcoming: t("calendarStudio.noUpcomingResults"),
                          allDay: t("calendarStudio.allDayEvent"),
                          untitled: t(
                            "calendarStudio.settings.menuBar.eventTitle",
                          ),
                          duration: (minutes) =>
                            t("calendarStudio.searchDurationMinutes", {
                              minutes,
                            }),
                          selectEvent: t("calendarStudio.selectEvent"),
                          selectEventAndNavigate: t(
                            "calendarStudio.selectEventAndNavigate",
                          ),
                        },
                        onSelect: (event) => {
                          void selectSearchEvent(event, false);
                        },
                        onSelectAndNavigate: (event) => {
                          void selectSearchEvent(event, true);
                        },
                      })
                    : null
                }
                hold={selectedHoldEvent}
                editor={
                  inlineEventEditor && editTarget
                    ? () => ({
                        ...editorProps(editTarget),
                        referenceRail:
                          referenceTheme && !isHouseSkin && !mobileSidebar,
                      })
                    : null
                }
                lookup={(() => {
                  const railState = selectedEventRailState({
                    selectedEventId,
                    hasSelectedEvent: Boolean(railSelectedEvent),
                    isFetching: selectedEventQuery.isFetching,
                    isError: selectedEventQuery.isError,
                    failureCount: selectedEventQuery.failureCount,
                    isSuccess: selectedEventQuery.isSuccess,
                    hasEvent: selectedEventQuery.data?.event != null,
                  });
                  if (railState === "error")
                    return (
                      <SelectedEventReadError
                        error={
                          selectedEventQuery.error ??
                          selectedEventQuery.failureReason
                        }
                        reason={calendarReadFailureText(
                          selectedEventQuery.error ??
                            selectedEventQuery.failureReason,
                        )}
                        onRetry={() => void selectedEventQuery.refetch()}
                      />
                    );
                  if (railState === "loading")
                    return (
                      <div className="calendar-selected-event" role="status">
                        <Skeleton className="h-5 w-40" />
                        <Skeleton className="mt-6 h-4 w-48" />
                        <Skeleton className="mt-6 h-4 w-32" />
                      </div>
                    );
                  if (railState === "not-found")
                    return (
                      <div className="calendar-selected-event" role="status">
                        <p>{t("calendarStudio.openingEventFailed")}</p>
                        <p>{t("calendarStudio.eventNotFound")}</p>
                      </div>
                    );
                  return null;
                })()}
                details={
                  eventPopover ||
                  (mobileSidebar && !mobilePanelHasOpened && !onEventPage)
                    ? null
                    : (): CurrentDetailsProps => ({
                        event: contextPanelEventWithSeries,
                        compactSheet: showCompactSearchDetails && tabletShell,
                        seriesNavigation: seriesNavigationEnabled
                          ? {
                              before: popoverInstanceBefore.data
                                ? popoverInstanceBefore.data.event !== null
                                : undefined,
                              after: popoverInstanceAfter.data
                                ? popoverInstanceAfter.data.event !== null
                                : undefined,
                              onGo: (direction) => {
                                const next = (
                                  direction === "before"
                                    ? popoverInstanceBefore
                                    : popoverInstanceAfter
                                ).data?.event;
                                if (next) void selectSearchEvent(next, true);
                              },
                            }
                          : undefined,
                        // The calendar's own default reminders, so an event that uses them shows the
                        // rows that will fire instead of a single line naming the setting.
                        defaultReminders: contextPanelEventWithSeries
                          ? calendarReminderDefaults.get(
                              contextPanelEventWithSeries.calendarId,
                            )
                          : undefined,
                        inviteSection:
                          !mobileSidebar &&
                          !selectedEventId &&
                          isAuthenticated &&
                          Boolean(sessionEmail) &&
                          hasCalendarData &&
                          settingsLoadedForEmail === sessionEmail &&
                          !viewSettingsPending &&
                          !inviteSuggestions.withinNewAccountWindow &&
                          !calendarViewSettings.dismissedInviteCard ? (
                            <CalendarInviteSection
                              key={`invite:${sessionEmail}`}
                              contacts={inviteSuggestions.contacts}
                              onDismiss={() =>
                                updateCalendarViewSettings({
                                  dismissedInviteCard: true,
                                })
                              }
                              // Neither button sends anything: the command menu has no referral
                              // command yet, so both open it rather than pretend to invite.
                              onInviteContact={openCommandMenu}
                              onDismissContact={
                                inviteSuggestions.onDismissContact
                              }
                              onInviteGeneric={openCommandMenu}
                            />
                          ) : null,
                        dayPlan:
                          isHouseSkin &&
                          !mobileSidebar &&
                          !shortcutsOpen &&
                          !contextPanelEvent &&
                          !selectedEventId &&
                          !gridLoading ? (
                            <CalendarDayPlan
                              day={selectedDateKey}
                              now={upcomingNow}
                              events={visibleEvents}
                              timeZone={primaryTimeZoneId}
                              hourCycle={timeFormatHourCycle}
                              primaryCalendarId={activeCalendarId || undefined}
                              onSelect={(event) =>
                                void selectAgendaEvent(event)
                              }
                            />
                          ) : null,
                        welcomeChecklist:
                          !isHouseSkin && canRenderWelcomeChecklist
                            ? welcomeChecklist
                            : null,
                        // The event page opens the panel with the same header the floating
                        // popover uses: kind label, overflow menu (Cut/Copy/Duplicate/
                        // Email participants/Delete) and close. Only off the event page is
                        // the panel's close meaningful, so it clears the selection.
                        ...(contextPanelEvent && !railSelectedEvent
                          ? {}
                          : {
                              panelToolbar:
                                dockedHeaderControl || backToSearchButton ? (
                                  <>
                                    {backToSearchButton}
                                    {canToggleDetailsRail && dockedHeaderControl
                                      ? detailsRailControl
                                      : null}
                                  </>
                                ) : undefined,
                              panelHeader: contextPanelEvent ? (
                                <LazyCalendarEventPopoverHeader
                                  event={contextPanelEvent}
                                  canEdit={canEditCalendarEvent(
                                    contextPanelEvent,
                                    calendars,
                                  )}
                                  canDelete={canEditCalendarEvent(
                                    contextPanelEvent,
                                    calendars,
                                  )}
                                  canChangeKind={
                                    contextPanelEvent.provider ===
                                      "google_calendar" &&
                                    calendars.find(
                                      (calendar) =>
                                        calendar.id ===
                                        contextPanelEvent.calendarId,
                                    )?.primary === true
                                  }
                                  onCopy={() =>
                                    copyEventToClipboard(contextPanelEvent)
                                  }
                                  onCut={() =>
                                    cutEventToClipboard(contextPanelEvent)
                                  }
                                  onDuplicate={() =>
                                    createEventCopies([contextPanelEvent], null)
                                  }
                                  onEmailParticipants={(href) => {
                                    window.open(
                                      href,
                                      "_blank",
                                      "noopener,noreferrer",
                                    );
                                  }}
                                  onSetEventColor={(event, colorId) =>
                                    void setEventColor(event, colorId)
                                  }
                                  onUseCalendarColor={(event) =>
                                    void setEventColor(event, null)
                                  }
                                  onDelete={() =>
                                    stageDelete(contextPanelEvent)
                                  }
                                  onClose={
                                    mobileSidebar
                                      ? closeMobileEvent
                                      : () => updateUrl({ eventId: null })
                                  }
                                  // Read-only events in the docked calendar panel show only the kind label;
                                  // editable events and the event page use the full header.
                                  variant={
                                    mobileSidebar ||
                                    onEventPage ||
                                    canEditCalendarEvent(
                                      contextPanelEvent,
                                      calendars,
                                    )
                                      ? "full"
                                      : "label"
                                  }
                                />
                              ) : undefined,
                            }),
                        hourCycle: timeFormatHourCycle,
                        displayTimeZone: primaryTimeZoneId,
                        mapProvider: calendarViewSettings.mapProvider,
                        ...(contextPanelEvent === undefined
                          ? {}
                          : {
                              onUpdateTitle: (title: string) =>
                                updateEventTitle(contextPanelEvent, title),
                              onUpdateFields: (
                                fields: CalendarEventFieldUpdate,
                              ) => updateEventFields(contextPanelEvent, fields),
                              onUpdateAttendees: (
                                attendees: NonNullable<
                                  CalendarEvent["attendees"]
                                >,
                              ) =>
                                updateEventFields(contextPanelEvent, {
                                  attendees: attendees.map(
                                    ({
                                      email,
                                      displayName,
                                      optional,
                                      responseStatus,
                                    }) => ({
                                      email,
                                      ...(displayName ? { displayName } : {}),
                                      ...(optional !== undefined
                                        ? { optional }
                                        : {}),
                                      ...(responseStatus
                                        ? { responseStatus }
                                        : {}),
                                    }),
                                  ),
                                }),
                              titleEditRevision,
                            }),
                        // Measured on the running app: with an event open its page carries no
                        // "Useful shortcuts" anywhere, while the zero state does. So the list is a
                        // zero-state section and the gate belongs on the selection, not the surface.
                        showShortcuts:
                          !shortcutsOpen &&
                          !mobileSidebar &&
                          !railSelectedEvent,
                        upcoming: !railSelectedEvent && !!contextPanelEvent,
                        upcomingNow,
                        saving: eventMutation.isPending,
                        canEdit:
                          contextPanelEvent !== undefined &&
                          canEditCalendarEvent(contextPanelEvent, calendars),
                        canRespond:
                          contextPanelEvent !== undefined &&
                          canRespondToCalendarEvent(
                            contextPanelEvent,
                            calendars,
                          ),
                        onEdit: () => {
                          if (
                            contextPanelEvent &&
                            canEditCalendarEvent(contextPanelEvent, calendars)
                          ) {
                            void openEventEditor(contextPanelEvent);
                          }
                        },
                        onAddParticipant: () => {
                          if (
                            contextPanelEvent &&
                            canEditCalendarEvent(contextPanelEvent, calendars)
                          ) {
                            void openEventEditor(contextPanelEvent, "attendee");
                          }
                        },
                        canInviteParticipants:
                          contextPanelEvent !== undefined &&
                          canInviteToCalendarEvent(
                            contextPanelEvent,
                            calendars,
                          ),
                        onInviteParticipant: contextPanelEvent
                          ? (email) =>
                              inviteEventParticipant(contextPanelEvent, email)
                          : undefined,
                        participantInviteResetKey: guestInviteResetKey,
                        onEditTime: () => {
                          if (
                            contextPanelEvent &&
                            canEditCalendarEvent(contextPanelEvent, calendars)
                          ) {
                            void openEventEditor(contextPanelEvent, "time");
                          }
                        },
                        onEditDescription: () => {
                          if (
                            contextPanelEvent &&
                            canEditCalendarEvent(contextPanelEvent, calendars)
                          ) {
                            void openEventEditor(
                              contextPanelEvent,
                              "description",
                            );
                          }
                        },
                        onEditRecurrence: () => {
                          if (
                            contextPanelEvent &&
                            canEditCalendarEvent(contextPanelEvent, calendars)
                          ) {
                            void openEventEditor(
                              contextPanelEvent,
                              "recurrence",
                            );
                          }
                        },
                        onEditLocation: () => {
                          if (
                            contextPanelEvent &&
                            canEditCalendarEvent(contextPanelEvent, calendars)
                          ) {
                            void openEventEditor(contextPanelEvent);
                          }
                        },
                        onRespond: (status) =>
                          contextPanelEvent &&
                          void respondToEvent(contextPanelEvent, status),
                        onRespondWithNote: async (status, note) =>
                          contextPanelEvent
                            ? respondToEvent(contextPanelEvent, status, note)
                            : false,
                        onEditResponseNote: () => {
                          if (contextPanelEvent)
                            editRsvpResponseNote(contextPanelEvent);
                        },
                        onJoin: (url) =>
                          joinMeetingWithToast(contextPanelEvent, url),
                      })
                }
              />
              {!(settingsRouteActive && settingsAgentOpen) ? (
                <TabsContent value="agent" className="calendar-agent">
                  {browserTabId ? (
                    <div ref={setMainAgentSlot} className="h-full" />
                  ) : (
                    <div
                      className="calendar-agent-not-ready"
                      aria-label={t("calendarStudio.preparingAgent")}
                    >
                      <div className="calendar-skeleton-block" />
                    </div>
                  )}
                </TabsContent>
              ) : null}
            </Tabs>
          </aside>

          {createInPopover && editTarget?.mode === "create" ? (
            <LazyCalendarEventPopoverSurface
              dismissOnInteractOutside={recurringDelete === null}
              keepOpenOnCreateEntry
              anchorRef={createAnchor.anchorRef}
              editorOpen
              {...(createAnchor.anchor ? { anchor: createAnchor.anchor } : {})}
              label={t("calendarStudio.createEvent")}
              onClose={() => void closeCreateDraftPopover()}
              onEscape={(escapeEvent) => {
                const focused = document.activeElement;
                const inField =
                  focused instanceof HTMLElement &&
                  Boolean(focused.closest("#calendar-event-popover")) &&
                  focused.matches("input, textarea, [contenteditable='true']");
                const listOpen =
                  inField &&
                  focused instanceof HTMLElement &&
                  focused.getAttribute("aria-expanded") === "true";
                if (inField && focused instanceof HTMLElement) focused.blur();
                // A create draft keeps the two-stage Escape the inline editor has: the
                // first press only leaves the field (nothing is saved), and the second
                // closes the popover. Dismissing on the first press would save the draft.
                if (inField) {
                  escapeEvent.preventDefault();
                  return;
                }
                if (calendarEscapeAction({ listOpen }) === "ignore") {
                  escapeEvent.preventDefault();
                }
              }}
            >
              <div className="calendar-event-popover-surface">
                <LazyCalendarEventEditor
                  key={editorDiscardKey}
                  contactsNoticeEnabled={contactsNoticeEnabled}
                  {...editorProps(editTarget)}
                  showHeaderClose
                  showCreateActions={Boolean(houseInspector)}
                />
              </div>
            </LazyCalendarEventPopoverSurface>
          ) : null}
          {eventPopover && popoverEvent && eventPopoverAnchorRef ? (
            <LazyCalendarEventPopoverSurface
              dismissOnInteractOutside={
                recurringDelete === null &&
                !saveGuestsOpen &&
                !guestEditFailedEvent
              }
              keepOpenOnEventInteraction
              anchorRef={eventPopoverAnchorRef}
              constrainToGrid={!popoverCanEditEvent}
              anchor={eventPopover.anchor}
              editorOpen={editTarget?.mode === "edit"}
              label={popoverEvent.title ?? t("calendarStudio.eventDetails")}
              onClose={() => void closeEventPopoverRef.current()}
              onEscape={(escapeEvent) => {
                const focused = document.activeElement;
                const inField =
                  eventPopoverEditableRef.current &&
                  focused instanceof HTMLElement &&
                  Boolean(focused.closest("#calendar-event-popover")) &&
                  focused.matches("input, textarea, [contenteditable='true']");
                const listOpen =
                  inField &&
                  focused instanceof HTMLElement &&
                  focused.getAttribute("aria-expanded") === "true";
                if (inField && focused instanceof HTMLElement) focused.blur();
                // The same rule as the draft.
                if (calendarEscapeAction({ listOpen }) === "ignore") {
                  escapeEvent.preventDefault();
                  return;
                }
                void closeEventPopoverRef.current();
              }}
            >
              {popoverEvent ? (
                <div className="calendar-event-popover-surface">
                  <LazyCalendarEventPopoverHeader
                    event={popoverEvent}
                    canEdit={popoverCanEditEvent}
                    canDelete={popoverCanEditEvent}
                    canChangeKind={
                      popoverEvent.provider === "google_calendar" &&
                      calendars.find(
                        (calendar) => calendar.id === popoverEvent.calendarId,
                      )?.primary === true
                    }
                    onCopy={() => copyEventToClipboard(popoverEvent)}
                    onCut={() => cutEventToClipboard(popoverEvent)}
                    onDuplicate={() => createEventCopies([popoverEvent], null)}
                    onEmailParticipants={(href) => {
                      window.open(href, "_blank", "noopener,noreferrer");
                    }}
                    onSetEventColor={(event, colorId) =>
                      void setEventColor(event, colorId)
                    }
                    onUseCalendarColor={(event) =>
                      void setEventColor(event, null)
                    }
                    onDelete={() => stageDelete(popoverEvent)}
                    onOpenInSidePanel={
                      paneHidesContextPanel
                        ? undefined
                        : () => void openEventInSidePanel()
                    }
                    onClose={() => void closeEventPopoverRef.current()}
                  />
                  {editTarget?.mode === "edit" ? (
                    <LazyCalendarEventEditor
                      key={editorDiscardKey}
                      contactsNoticeEnabled={contactsNoticeEnabled}
                      target={editTarget}
                      latestEvent={latestEditedEvent(editTarget)}
                      participantEvent={resolvedEditorEvent}
                      seriesRecurrence={editorSeriesRecurrence(editTarget)}
                      weekStartsOn={calendarViewSettings.weekStartsOn}
                      hiddenWeekdays={hiddenWeekdays}
                      hourCycle={timeFormatHourCycle}
                      workingHours={calendarViewSettings.workingHours}
                      mapProvider={calendarViewSettings.mapProvider}
                      defaultTimeZoneId={primaryTimeZoneId}
                      titleFocusRequest={titleFocusRequest}
                      calendarFocusRequest={calendarFocusRequest}
                      attendeeFocusRequest={attendeeFocusRequest}
                      descriptionFocusRequest={descriptionFocusRequest}
                      onDescriptionFocusHandled={onDescriptionFocusHandled}
                      locationFocusRequest={locationFocusRequest}
                      dateFocusRequest={dateFocusRequest}
                      endFocusRequest={endFocusRequest}
                      allDayFocusRequest={allDayFocusRequest}
                      timeZoneFocusRequest={timeZoneFocusRequest}
                      timeFocusRequest={timeFocusRequest}
                      recurrenceFocusRequest={recurrenceFocusRequest}
                      reminderFocusRequest={reminderFocusRequest}
                      conferencingFocusRequest={conferencingFocusRequest}
                      linksFocusRequest={linksFocusRequest}
                      calendars={calendars}
                      saving={isEditorWritePending(
                        editTarget,
                        pendingEventWriteCounts,
                      )}
                      error={mutationError}
                      beforeCloseRef={editorBeforeCloseRef}
                      settleGuestSaveRef={settleGuestSaveRef}
                      carriedCreateEditsRef={carriedCreateEditsRef}
                      createdEventHandoff={createdEventHandoff}
                      onCancel={() => void closeEventPopoverRef.current()}
                      onDelete={() => stageDelete(popoverEvent)}
                      onSubmit={saveEvent}
                      // The idle autosave in the popover's editor commits without the
                      // pending-changes prompt, as the docked mount's does; without this the
                      // mount falls back to onSubmit and opens the "send update" dialog 450 ms
                      // after the first keystroke. The dialog is the user's commit point
                      // (Enter/Save, or leaving the event).
                      onAutosaveSubmit={(values, revision) =>
                        saveEvent(values, revision, false, true)
                      }
                      onSelectSeriesEvent={(event) =>
                        void selectSearchEvent(event, true)
                      }
                      showHeader={false}
                      mobilePopover={mobileSidebar}
                    />
                  ) : (
                    <LazyCalendarEventDetailsPanel
                      event={popoverDetailsEvent}
                      compactSheet={
                        tabletShell && referenceTheme && !isHouseSkin
                      }
                      defaultReminders={calendarReminderDefaults.get(
                        popoverEvent.calendarId,
                      )}
                      hourCycle={timeFormatHourCycle}
                      displayTimeZone={primaryTimeZoneId}
                      mapProvider={calendarViewSettings.mapProvider}
                      saving={eventMutation.isPending}
                      canEdit={popoverCanEditEvent}
                      canRespond={canRespondToCalendarEvent(
                        popoverEvent,
                        calendars,
                      )}
                      showShortcuts={false}
                      popoverMode
                      focusTitleRequest={eventPopoverDetailsFocusRequest}
                      titleFieldRef={popoverTitleFieldRef}
                      onEdit={() => {
                        const anchor = eventPopoverRef.current?.anchor;
                        if (
                          anchor &&
                          canEditCalendarEvent(popoverEvent, calendars)
                        ) {
                          void openEventPopoverEditor(popoverEvent, anchor);
                        }
                      }}
                      onEditReminders={() => {
                        const anchor = eventPopoverRef.current?.anchor;
                        if (anchor) {
                          void openEventPopoverEditor(
                            popoverEvent,
                            anchor,
                            "reminders",
                          );
                        }
                      }}
                      onUpdateTitle={(title) =>
                        updateEventTitle(popoverEvent, title)
                      }
                      onUpdateFields={(fields) =>
                        updateEventFields(popoverEvent, fields)
                      }
                      titleEditRevision={titleEditRevision}
                      onAddParticipant={() => {
                        const anchor = eventPopoverRef.current?.anchor;
                        if (anchor) {
                          void openEventPopoverEditor(
                            popoverEvent,
                            anchor,
                            "attendee",
                          );
                        }
                      }}
                      canInviteParticipants={canInviteToCalendarEvent(
                        popoverEvent,
                        calendars,
                      )}
                      onInviteParticipant={(email) =>
                        inviteEventParticipant(popoverEvent, email)
                      }
                      participantInviteResetKey={guestInviteResetKey}
                      seriesNavigation={
                        seriesNavigationEnabled
                          ? {
                              before: popoverInstanceBefore.data
                                ? popoverInstanceBefore.data.event !== null
                                : undefined,
                              after: popoverInstanceAfter.data
                                ? popoverInstanceAfter.data.event !== null
                                : undefined,
                              onGo: (direction) =>
                                void goToAdjacentInstance(
                                  (direction === "before"
                                    ? popoverInstanceBefore
                                    : popoverInstanceAfter
                                  ).data?.event,
                                ),
                            }
                          : undefined
                      }
                      onRespond={(status) =>
                        void respondToEvent(popoverEvent, status)
                      }
                      onRespondWithNote={(status, note) =>
                        respondToEvent(popoverEvent, status, note)
                      }
                      onEditResponseNote={() =>
                        editRsvpResponseNote(popoverEvent)
                      }
                      onJoin={(url) => joinMeetingWithToast(popoverEvent, url)}
                    />
                  )}
                </div>
              ) : null}
            </LazyCalendarEventPopoverSurface>
          ) : null}

          <SuggestedSlotsBar
            openDraft={openAgentDraftRef}
            timeZone={primaryTimeZoneId}
            hourCycle={timeFormatHourCycle}
            hidden={inline || (mobileSidebar && mobilePanelOpen)}
          />

          <Suspense fallback={null}>
            <CalendarGuestUpdatesDialog
              open={guestInviteOpen && pendingGuestInvite !== null}
              pending={guestInviteMutation.isPending}
              error={guestInviteError}
              mode="invite"
              eventTitle={pendingGuestInvite?.event.title}
              participantChanges={
                pendingGuestInvite
                  ? [{ email: pendingGuestInvite.email, change: "added" }]
                  : []
              }
              onOpenChange={(open) => {
                setGuestInviteOpen(open);
                if (!open) setGuestInviteError(null);
              }}
              onDiscard={() => {
                setPendingGuestInvite(null);
                setGuestInviteError(null);
                setGuestInviteOpen(false);
                setGuestInviteResetKey((value) => value + 1);
              }}
              onSave={(sendUpdates) => {
                void sendGuestInvitation(sendUpdates);
              }}
            />
          </Suspense>
          <Suspense fallback={null}>
            <CalendarGuestUpdatesDialog
              open={saveGuestsOpen}
              pending={eventMutation.isPending}
              mode={pendingEventSave?.invite ? "invite" : "update"}
              eventTitle={pendingEventSave?.values.title}
              recurringScope={Boolean(
                editTarget?.mode === "edit" &&
                editTarget.event.recurringEventId &&
                !pendingEventSave?.invite &&
                !pendingEventSave?.seriesRemovalDescriptionKey,
              )}
              repeatEditTitle={
                editTarget?.mode === "edit" ? editTarget.event.title : undefined
              }
              canSaveSingle={pendingSaveScopeChoices?.single ?? true}
              canSaveFollowing={
                pendingSaveScopeChoices
                  ? pendingSaveScopeChoices.following
                  : editTarget?.mode === "edit" &&
                    canSaveRecurringFollowing(editTarget.event) &&
                    !editFirstInstance
              }
              canSaveAll={pendingSaveScopeChoices?.all ?? true}
              onSaveWithoutEmail={
                editTarget?.mode === "edit" &&
                editTarget.event.recurringEventId &&
                !pendingEventSave?.invite &&
                !eventHasNotifiableParticipants(editTarget.event)
                  ? (scope) => saveEventAndSendGuestUpdates("none", scope)
                  : undefined
              }
              {...pendingSaveSeriesDescriptionProps(pendingEventSave)}
              changes={savePendingChangeRows}
              participantChanges={saveParticipantChanges}
              changesTitle={t("calendarStudio.pendingChanges")}
              changesAddedLabel={t("calendarStudio.pendingChangesAdded")}
              onOpenChange={(open) => {
                setSaveGuestsOpen(open);
              }}
              onDiscard={() => {
                setPendingEventSave(null);
                setSaveGuestsOpen(false);
                setEditorDiscardKey((value) => value + 1);
              }}
              onSave={saveEventAndSendGuestUpdates}
            />
          </Suspense>
          <Suspense fallback={null}>
            <CalendarGuestUpdatesDialog
              open={titleGuestsOpen}
              pending={eventTitleMutation.isPending}
              mode="update"
              eventTitle={pendingTitleSave?.title}
              recurringScope={Boolean(pendingTitleSave?.event.recurringEventId)}
              repeatEditTitle={pendingTitleSave?.event.title}
              changes={inlinePendingChangeRows}
              changesTitle={t("calendarStudio.pendingChanges")}
              changesAddedLabel={t("calendarStudio.pendingChangesAdded")}
              onSaveWithoutEmail={
                pendingTitleSave &&
                !pendingTitleSave.event.attendees?.some(
                  (attendee) => !attendee.self && !attendee.resource,
                )
                  ? (scope) => saveTitleAndSendGuestUpdates("none", scope)
                  : undefined
              }
              canSaveSingle={pendingTitleSave?.event.eventType !== "birthday"}
              canSaveFollowing={Boolean(
                pendingTitleSave &&
                canSaveRecurringFollowing(pendingTitleSave.event) &&
                !titleSaveFirstInstance,
              )}
              onOpenChange={setTitleGuestsOpen}
              onDiscard={discardPendingTitleSave}
              onSave={saveTitleAndSendGuestUpdates}
            />
          </Suspense>
          <Suspense fallback={null}>
            <CalendarRsvpResponseDialog
              key={pendingRsvpResponseSave?.revision ?? "closed"}
              open={rsvpResponseOpen}
              source={pendingRsvpResponseSave?.source ?? "respond"}
              initialStatus={pendingRsvpResponseSave?.selfResponseStatus}
              eventTitle={pendingRsvpResponseSave?.eventTitle}
              organizerName={
                pendingRsvpResponseSave?.organizerName ??
                (editTarget?.mode === "edit"
                  ? calendarRsvpOrganizerName(editTarget.event)
                  : undefined)
              }
              initialNote={pendingRsvpResponseSave?.initialNote ?? ""}
              recurringScope={
                pendingRsvpResponseSave?.event !== undefined
                  ? isRepeatEvent(pendingRsvpResponseSave.event)
                  : editTarget?.mode === "edit"
                    ? isRepeatEvent(editTarget.event)
                    : false
              }
              onOpenChange={(open) => {
                if (
                  !open &&
                  currentRsvpResponseSave.current !== pendingRsvpResponseSave
                )
                  return;
                setRsvpResponseOpen(open);
                if (!open) setPendingRsvpResponseSave(null);
              }}
              onSave={(scope, note, status) => {
                const pending = pendingRsvpResponseSave;
                if (
                  pending?.event &&
                  !pending.values &&
                  pending.selfResponseStatus
                ) {
                  return respondToEvent(
                    pending.event,
                    status ?? pending.selfResponseStatus,
                    note,
                    scope === "all" ? "all" : "single",
                  );
                }
                return saveRsvpResponse(scope, note, status);
              }}
            />
          </Suspense>
          <Suspense fallback={null}>
            <CalendarRecurringMoveDialog
              key={pendingRecurringMoves[0]?.event.id ?? "closed"}
              open={pendingRecurringMoves.length > 0}
              title={pendingRecurringMoves[0]?.event.title}
              dayChange={pendingRecurringMoves[0]?.dayChange ?? false}
              isHold={Boolean(pendingRecurringMoves[0]?.event.holdGroupId)}
              canMoveAll={Boolean(
                pendingRecurringMoves[0] &&
                isRecurringSeriesAddressable(pendingRecurringMoves[0].event),
              )}
              canMoveFollowing={Boolean(
                pendingRecurringMoves[0]?.event.organizerSelf,
              )}
              firstInstance={recurringMoveFirstInstance}
              onOpenChange={(open) => {
                if (!open) setPendingRecurringMoves((moves) => moves.slice(1));
              }}
              onConfirm={(scope) => {
                const move = pendingRecurringMoves[0];
                if (move)
                  moveEventAfterRecurrence(
                    move.event,
                    move.startAt,
                    move.endAt,
                    scope === "single" ? undefined : scope,
                    move.allDay,
                    move.resizeAnchor,
                  );
              }}
            />
          </Suspense>
          <Suspense fallback={null}>
            <CalendarRecurringDeleteDialog
              key={recurringDelete?.event.id ?? "closed-delete"}
              open={recurringDelete !== null}
              sendUpdates={recurringDelete?.sendUpdates}
              recurring={Boolean(
                recurringDelete?.event.recurringEventId ||
                recurringDelete?.event.recurrence?.length,
              )}
              eventTitle={recurringDelete?.event.title ?? ""}
              hasGuests={Boolean(
                recurringDelete?.event.attendees?.some(
                  (attendee) => !attendee.self && !attendee.resource,
                ),
              )}
              participants={
                recurringDelete
                  ? deleteDialogParticipants([recurringDelete.event])
                  : []
              }
              canDeleteOccurrence={Boolean(
                recurringDelete &&
                recurringDeleteScopes(
                  recurringDelete.event,
                  recurringDeleteFirstInstance,
                ).single,
              )}
              seriesRecord={!recurringDelete?.event.recurringEventId}
              asParticipant={recurringDelete?.event.organizerSelf === false}
              canDeleteFollowing={Boolean(
                recurringDelete &&
                recurringDeleteScopes(
                  recurringDelete.event,
                  recurringDeleteFirstInstance,
                ).following,
              )}
              onOpenChange={(open) => {
                if (!open) setRecurringDelete(null);
              }}
              onConfirm={(scope, notifyGuests) => {
                const isRecurring = Boolean(
                  recurringDelete?.event.recurringEventId ||
                  recurringDelete?.event.recurrence?.length,
                );
                const hasGuests = Boolean(
                  recurringDelete?.event.attendees?.some(
                    (attendee) => !attendee.self && !attendee.resource,
                  ),
                );
                if (recurringDelete)
                  stageEventDelete(
                    recurringDelete.event,
                    hasGuests
                      ? notifyGuests
                        ? "all"
                        : "externalOnly"
                      : undefined,
                    isRecurring && scope !== "single" ? scope : undefined,
                  );
                setRecurringDelete(null);
              }}
            />
          </Suspense>
          {removeFromListTarget !== null ? (
            <Suspense fallback={null}>
              <CalendarRemoveFromListDialog
                open
                calendarTitle={removeFromListTarget.name}
                localCalendar={
                  removeFromListTarget.provider !== "google_calendar"
                }
                pending={removeCalendarFromListMutation.isPending}
                onOpenChange={(open) => {
                  if (!open) setRemoveFromListTarget(null);
                }}
                onConfirm={() => {
                  const calendar = removeFromListTarget;
                  void removeCalendarFromList(calendar).then((removed) => {
                    if (removed) setRemoveFromListTarget(null);
                  });
                }}
              />
            </Suspense>
          ) : null}
          <Suspense fallback={null}>
            <CalendarRecurringDeleteDialog
              key={batchDelete?.events[0]?.id ?? "closed-batch-delete"}
              open={batchDelete !== null}
              recurring={false}
              canDeleteOccurrence={false}
              eventCount={batchDelete?.events.length ?? 1}
              hasGuests={batchDeleteHasGuests}
              participants={
                batchDelete ? deleteDialogParticipants(batchDelete.events) : []
              }
              onOpenChange={(open) => {
                if (!open) setBatchDelete(null);
              }}
              onConfirm={(scope, notifyGuests) => {
                void scope;
                const events = batchDelete?.events ?? [];
                if (events.length > 0)
                  stageDeleteBatch(
                    events,
                    batchDeleteHasGuests
                      ? notifyGuests
                        ? "all"
                        : "externalOnly"
                      : undefined,
                  );
                setBatchDelete(null);
              }}
            />
          </Suspense>
          <Suspense fallback={null}>
            <CalendarGuestUpdatesDialog
              key={pendingGuestMoves[0]?.event.id ?? "closed-guest-move"}
              open={pendingGuestMoves.length > 0}
              pending={eventMutation.isPending}
              error={pendingGuestMoves[0]?.saveError ?? null}
              eventTitle={pendingGuestMoves[0]?.event.title}
              recurringScope={Boolean(pendingGuestMoves[0]?.recurring)}
              repeatEditTitle={pendingGuestMoves[0]?.event.title}
              canSaveSingle={guestMoveScopeChoices?.single ?? true}
              canSaveFollowing={guestMoveScopeChoices?.following ?? false}
              canSaveAll={guestMoveScopeChoices?.all ?? true}
              changes={movePendingChangeRows}
              changesTitle={t("calendarStudio.pendingChanges")}
              changesAddedLabel={t("calendarStudio.pendingChangesAdded")}
              onOpenChange={(open) => {
                if (!open && !savingGuestMoveRef.current)
                  setPendingGuestMoves((moves) => moves.slice(1));
              }}
              onSave={(sendUpdates, scope) => {
                const move = pendingGuestMoves[0];
                if (move && !savingGuestMoveRef.current) {
                  savingGuestMoveRef.current = true;
                  const effectiveScope =
                    scope === "single"
                      ? undefined
                      : (scope ?? move.recurrenceScope);
                  void persistEventMove(
                    move.event,
                    move.startAt,
                    move.endAt,
                    sendUpdates,
                    effectiveScope,
                    move.allDay,
                    move.resizeAnchor,
                  ).then((result) => {
                    savingGuestMoveRef.current = false;
                    setPendingGuestMoves((moves) =>
                      result === true
                        ? moves.filter((pending) => pending !== move)
                        : moves.map((pending) =>
                            pending === move
                              ? { ...pending, saveError: result }
                              : pending,
                          ),
                    );
                  });
                }
              }}
            />
          </Suspense>
          {timeZoneChangePrompt ? (
            <Suspense fallback={<ShellDialogLoading />}>
              <CalendarTimeZoneChangeDialog
                prompt={timeZoneChangePrompt}
                onResolve={resolveTimeZoneChangePrompt}
              />
            </Suspense>
          ) : null}
        </>
        {settingsRouteActive && !suppressSettingsSurface ? (
          <LazyCalendarStudioSettingsSurface
            browserTabId={browserTabId}
            settingsAgentOpen={settingsAgentOpen}
            settingsPageTitle={pageTitle}
            agentSlotRef={setSettingsAgentSlot}
            calendarDefaultCalendarId={defaultCalendarId}
            calendarMenus={calendarMenus}
            onCalendarDefaultCalendarChange={(calendarId: string) =>
              updateCalendarViewSettings({ defaultCalendarId: calendarId })
            }
            onCloseSettings={() =>
              navigate(readSettingsReturnPath() ?? "/home", { replace: true })
            }
            onToggleAgent={() => {
              if (settingsAgentOpen) {
                if (agentThreadId) {
                  dismissedAgentThreadIdRef.current = agentThreadId;
                }
                setSettingsAgentOpen(false);
                updateUrl({ clearAgentThread: true });
                return;
              }
              const restoredThreadId = !agentThreadId
                ? dismissedAgentThreadIdRef.current
                : null;
              dismissedAgentThreadIdRef.current = null;
              if (restoredThreadId) {
                updateUrl({ agentThreadId: restoredThreadId });
              }
              setSettingsAgentOpen(true);
            }}
            onAddWorkspace={openWorkspaceDialog}
            googleCalendarConnected={
              googleConnectionQuery.isSuccess ? googleConnected : undefined
            }
            calendarAccount={accountWithDefaultConferencing(
              settingsCalendarAccount,
            )}
            calendarAccounts={
              settingsCalendarAccounts.length > 0 ||
              (hasCalendarData && googleConnectionQuery.isSuccess)
                ? settingsCalendarAccounts.map(accountWithDefaultConferencing)
                : undefined
            }
            conferencingCustomVideoLinks={
              conferencingSettings?.customVideoLinks ?? []
            }
            conferencingProviders={conferencingProviders}
            reminderSettings={
              hasGrantedGoogleCalendar
                ? {
                    href: "https://calendar.google.com/calendar/r/settings",
                    label: t(/* i18n-key-ignore */ 
                      "calendarStudio.settings.notifications.googleSettingsLink",
                      { defaultValue: "Google Calendar Settings" },
                    ),
                  }
                : null
            }
            {...(isAuthenticated && !conferencingSettingsQuery.isError
              ? {
                  onSelectConferencingProvider: (providerId: string) => {
                    if (providerId !== "meet") return;
                    void conferencingSettingsMutation
                      .mutateAsync({
                        operation: "select-provider",
                        providerId:
                          conferencingSettings?.selectedProviderId === "meet"
                            ? null
                            : "meet",
                      })
                      .catch((error: unknown) => {
                        sonnerToast.error(
                          actionErrorMessage(error) ??
                            t("calendarStudio.changeFailed"),
                        );
                      });
                  },
                }
              : {})}
            {...(isAuthenticated
              ? {
                  onConferencingProviderAction: async (
                    providerId: string,
                    action: "connect" | "disconnect",
                  ) => {
                    if (action !== "connect") return;
                    if (providerId === "zoom") {
                      if (
                        zoomConnectionQuery.isSuccess &&
                        zoomConnectionQuery.data.oauthConfigured === false
                      ) {
                        sonnerToast.error(
                          t("calendarStudio.zoomConnectNotConfiguredTitle"),
                          {
                            description: t(
                              "calendarStudio.zoomConnectNotConfiguredMessage",
                            ),
                          },
                        );
                        return;
                      }
                      startWorkspaceProviderOAuth("zoom", {
                        appId: "calendar-2",
                        returnPath: calendarConnectReturnPath(),
                        onPopupBlocked: () =>
                          sonnerToast.error(
                            t("calendarStudio.zoomConnectFailedTitle"),
                            {
                              description: t(
                                "calendarStudio.zoomConnectFailedMessage",
                              ),
                            },
                          ),
                      });
                      return;
                    }
                    if (providerId !== "meet") return;
                    if (reconnectableGoogleConnection) {
                      openGooglePermissions();
                      return;
                    }
                    openCalendarAccountDialog(true);
                  },
                }
              : {})}
            onAddCalendarAccount={() => {
              openCalendarAccountDialog(true);
            }}
            onCalendarAccountSelect={setSettingsCalendarAccountId}
            onDisconnectCalendarAccount={async (accountId: string) => {
              // Account ids in the settings rail are `provider:<connectionId>`
              // (deriveCalendarSidebarAccounts); the action takes the
              // connection id itself.
              const connectionId = accountId.startsWith("provider:")
                ? accountId.slice("provider:".length)
                : accountId;
              await disconnectCalendarAccountMutation.mutateAsync({
                connectionId,
              });
            }}
            onCalendarVisibilityChange={async (calendarId, visible) => {
              rowVisibility.clear();
              await writeCalendarVisibility([{ calendarId, visible }]);
            }}
            {...(isAuthenticated && !conferencingSettingsQuery.isError
              ? {
                  onCreateCustomVideoLink: async (
                    input: CalendarCustomVideoLinkInput,
                  ) => {
                    await conferencingSettingsMutation.mutateAsync({
                      operation: "create",
                      ...input,
                    });
                  },
                }
              : {})}
            customVideoLinkLearnMoreUrl={CALENDAR_HELP_LINKS.customVideoLinks}
            onCalendarDefaultConferencingChange={async (
              accountId,
              providerId,
            ) => {
              await conferencingSettingsMutation.mutateAsync({
                operation: "select-provider",
                accountId: accountId.startsWith("provider:")
                  ? accountId.slice("provider:".length)
                  : accountId,
                ...(providerId === "meet"
                  ? {
                      conferenceAccountId: accountId.startsWith("provider:")
                        ? accountId.slice("provider:".length)
                        : accountId,
                    }
                  : {}),
                providerId:
                  providerId === "meet" || providerId === "zoom"
                    ? providerId
                    : null,
              });
            }}
            onManageCalendarAccounts={() =>
              navigateToSettings("calendar-account")
            }
            {...(isAuthenticated && !conferencingSettingsQuery.isError
              ? {
                  onRemoveCustomVideoLink: async (id: string) => {
                    await conferencingSettingsMutation.mutateAsync({
                      operation: "delete",
                      id,
                    });
                  },
                }
              : {})}
            onOpenShortcutHelp={openShortcutHelp}
            generalPreferences={{
              todayAction: calendarViewSettings.todayAction,
              upcomingMeetingThresholdMinutes:
                calendarViewSettings.upcomingMeetingThresholdMinutes,
              timeFormat: calendarViewSettings.timeFormat,
              mapProvider: calendarViewSettings.mapProvider,
              confirmSystemTimeZoneChange:
                calendarViewSettings.confirmSystemTimeZoneChange,
            }}
            mapProviders={[
              { id: "google-maps", label: "Google Maps" },
              { id: "apple-maps", label: "Apple Maps" },
            ]}
            timeFormatExamples={timeFormatExamples}
            onGeneralPreferenceChange={(key, value) => {
              if (
                key === "todayAction" &&
                (value === "go-to-today" || value === "align-today")
              ) {
                updateCalendarViewSettings({ todayAction: value });
              } else if (
                key === "upcomingMeetingThresholdMinutes" &&
                (value === 30 ||
                  value === 60 ||
                  value === 240 ||
                  value === 480 ||
                  value === 720 ||
                  value === "always")
              ) {
                updateCalendarViewSettings({
                  upcomingMeetingThresholdMinutes: value,
                });
              } else if (
                key === "confirmSystemTimeZoneChange" &&
                typeof value === "boolean"
              ) {
                updateCalendarViewSettings({
                  confirmSystemTimeZoneChange: value,
                });
              } else if (
                key === "timeFormat" &&
                (value === "system" ||
                  value === "12-hour" ||
                  value === "24-hour")
              ) {
                updateCalendarViewSettings({ timeFormat: value });
              } else if (
                key === "mapProvider" &&
                (value === "google-maps" || value === "apple-maps")
              ) {
                updateCalendarViewSettings({ mapProvider: value });
              }
            }}
            profile={{
              displayName: profileSettingsName,
              avatarUrl: profileImageUrl,
              hasCustomAvatar: customProfilePhotoUrl !== null,
              fallbackAvatarUrl: session.session?.image ?? null,
              ...(savedUsername === undefined
                ? {}
                : {
                    username: savedUsername,
                    publicSchedulingUrl: `${window.location.origin}/schedule`,
                  }),
            }}
            {...(isAuthenticated
              ? {
                  onUploadProfilePhoto: async (file, uploadOptions) => {
                    const { src } = await uploadEditorImage(file);
                    uploadOptions?.onUploaded?.(src);
                    await profilePhotoMutation.mutateAsync({ url: src });
                    commitCalendarProfilePhoto(queryClient, sessionEmail, src);
                    return src;
                  },
                  onRemoveProfilePhoto: async () => {
                    await profilePhotoMutation.mutateAsync({ url: null });
                    commitCalendarProfilePhoto(queryClient, sessionEmail, null);
                  },
                  onCheckUsernameAvailability: async (username: string) => {
                    const result = await callInteractiveAction<{
                      available: boolean;
                    }>(
                      "check-calendar-username-availability",
                      { username },
                      { method: "GET" },
                    );
                    return result.available;
                  },
                  onSaveUsername: async (username: string) => {
                    await usernameMutation.mutateAsync({ username });
                  },
                  onDeleteAccount: async () => {
                    await deleteAccountMutation.mutateAsync({});
                  },
                  onSaveProfile: async ({
                    displayName,
                    username,
                  }: Partial<
                    Pick<CalendarProfileSettings, "displayName" | "username">
                  >) => {
                    if (username !== undefined) {
                      await usernameMutation.mutateAsync({ username });
                    }
                    if (displayName === undefined) return;
                    await userProfileMutation.mutateAsync({
                      name: displayName,
                    });
                    session.retry();
                  },
                }
              : {})}
            {...(isAuthenticated && !conferencingSettingsQuery.isError
              ? {
                  onUpdateCustomVideoLink: async (
                    id: string,
                    input: CalendarCustomVideoLinkInput,
                  ) => {
                    await conferencingSettingsMutation.mutateAsync({
                      operation: "update",
                      id,
                      ...input,
                    });
                  },
                }
              : {})}
            viewSettings={calendarViewSettings}
            onViewSettingsChange={updateCalendarViewSettings}
          />
        ) : null}
      </Dialog>
      {shortcutsOpen ? (
        <CalendarShortcutHelp
          labels={{
            title: t("calendarStudio.keyboardShortcuts"),
            searchPlaceholder: t(
              "calendarStudio.shortcutHelpSearchPlaceholder",
            ),
            noResults: t("calendarStudio.noShortcutFound"),
            globalShortcutsSetup: t("calendarStudio.shortcutHelpGlobalSetup"),
            globalShortcutsSettingsLink: t(
              "calendarStudio.shortcutHelpSettingsLink",
            ),
            dayCountKeys: t("calendarStudio.dayCountShortcutKeys"),
            close: t("calendarStudio.close"),
          }}
          open={shortcutsOpen}
          {...(shortcutsInitialSection === undefined
            ? {}
            : { initialSection: shortcutsInitialSection })}
          sections={getShortcutHelpSections()}
          onOpenChange={handleShortcutHelpOpenChange}
          restoreFocusOnClose={false}
          searchRef={shortcutsSearchRef}
        />
      ) : null}
      {timeInsightsTrigger && sessionEmail && !settingsRouteActive ? (
        <Suspense fallback={<ShellDialogLoading />}>
          <LazyCalendarTimeInsights
            calendar={calendarInsightsPrimary(calendars, sessionEmail)}
            range={range}
            timeZone={primaryTimeZoneId}
            locale={dateQueryLocale}
            ownerEmail={sessionEmail}
            events={visibleEvents}
            state={
              calendarData?.coverage?.complete === true &&
              !calendarData.eventReadIssues?.unreadableEvents &&
              calendarEventWindowCovers(calendarData.range, range) &&
              !eventReadPaused &&
              !eventQuery.isError
                ? "ready"
                : eventQuery.isFetching || eventsPending
                  ? "loading"
                  : "error"
            }
            onRetry={() => void eventQuery.refetch({ cancelRefetch: false })}
            onClose={() => {
              setTimeInsightsTrigger(undefined);
              requestAnimationFrame(() => {
                const selector =
                  timeInsightsTrigger === "sidebar"
                    ? ".calendar-sidebar-account"
                    : ".calendar-toolbar-account-trigger";
                const shell = calendarShellRef.current;
                const trigger = shell?.querySelector<HTMLElement>(selector);
                const fallback = shell?.querySelector<HTMLElement>(
                  ".calendar-view-trigger",
                );
                (trigger?.getClientRects().length
                  ? trigger
                  : fallback
                )?.focus();
              });
            }}
          />
        </Suspense>
      ) : null}
      {printPreviewTrigger && sessionEmail && !settingsRouteActive ? (
        <Suspense fallback={null}>
          <LazyCalendarPrintPreview
            initialDates={{
              start:
                mode === "month"
                  ? dateKey(
                      new Date(
                        selectedDate.getFullYear(),
                        selectedDate.getMonth(),
                        1,
                      ),
                    )
                  : firstVisibleDateKey,
              end:
                mode === "month"
                  ? dateKey(
                      new Date(
                        selectedDate.getFullYear(),
                        selectedDate.getMonth() + 1,
                        0,
                      ),
                    )
                  : lastVisibleDateKey,
            }}
            owner={sessionEmail}
            timeZone={primaryTimeZoneId}
            locale={dateQueryLocale}
            format24HourTime={timeFormatHourCycle !== "h12"}
            showDeclined={calendarViewSettings.showDeclinedEvents}
            excludedIds={pendingDeleteEventIds}
            visibility={
              new Map(
                calendars.map((calendar) => [calendar.id, calendar.visible]),
              )
            }
            primaryCalendarId={activeCalendarId}
            onClose={() => {
              const selector =
                printPreviewTrigger === "account"
                  ? ".calendar-toolbar-account-trigger"
                  : ".calendar-view-trigger";
              setPrintPreviewTrigger(undefined);
              requestAnimationFrame(() => {
                calendarShellRef.current
                  ?.querySelector<HTMLElement>(selector)
                  ?.focus();
              });
            }}
          />
        </Suspense>
      ) : null}
      {dayCountPickerOpen && !settingsRouteActive ? (
        <DayCountPickerDialog
          open
          onOpenChange={setDayCountPickerOpen}
          initialDayCount={calendarDayCountFromViewMode(mode) ?? 4}
          onSelect={(count) => {
            updateUrl({ view: calendarDayCountViewMode(count) });
            setDayCountPickerOpen(false);
          }}
        />
      ) : null}
      {guestEditFailedEvent ? (
        <Suspense fallback={null}>
          <GuestEditFailedDialog
            open
            eventUrl={guestEditFailedEvent.htmlLink}
            onRestoreFocus={
              editTarget?.mode === "edit" &&
              editTarget.event.id === guestEditFailedEvent.id
                ? () => setTitleFocusRequest((request) => request + 1)
                : undefined
            }
            onOpenChange={(open) => {
              if (!open) setGuestEditFailedEvent(null);
            }}
          />
        </Suspense>
      ) : null}
      {showAccessRecovery ? (
        <Suspense fallback={null}>
          <CalendarAccessRecoveryDialog
            open={showAccessRecovery}
            accountEmail={accessRecoveryAccount}
            onResolve={() => {
              setAccessRecoveryDismissedFor(
                recoveryDismissalKey(accessRecoveryAccount),
              );
              openGooglePermissions();
            }}
            onOpenChange={(open) => {
              if (!open)
                setAccessRecoveryDismissedFor(
                  recoveryDismissalKey(accessRecoveryAccount),
                );
            }}
          />
        </Suspense>
      ) : null}
      {addCalendarAccountOpen || isAddAccountPath(location.pathname) ? (
        <Suspense
          fallback={!showBlockingConnectDialog ? <ShellDialogLoading /> : null}
        >
          <CalendarAccountRouteDialog
            open={addCalendarAccountOpen}
            suppressed={blockingConnectVisible}
            inPlace={addCalendarAccountInPlace}
            onOpenChange={(nextOpen) => {
              if (nextOpen) setAddCalendarAccountOpen(true);
              else closeCalendarAccountDialog();
            }}
            onAddGoogle={() => void connectGoogleCalendar()}
            connectFailure={googleAccountConnectFailure}
          />
        </Suspense>
      ) : null}
      {addWorkspaceOpen ? (
        <Suspense fallback={<ShellDialogLoading />}>
          <CalendarWorkspaceDialog
            open={addWorkspaceOpen}
            onOpenChange={setAddWorkspaceOpen}
            returnFocusElement={workspaceTriggerRef.current}
            connectConfigured={workspaceConnectionQuery.data?.oauthConfigured}
            onConnect={(onPopupBlocked) => {
              startWorkspaceProviderOAuth("notion", {
                appId: "calendar-2",
                scope: "user",
                returnPath: calendarConnectReturnPath(),
                onPopupBlocked,
              });
            }}
          />
        </Suspense>
      ) : null}
      {feedbackOpen || feedbackDeepLink ? (
        <Suspense fallback={<ShellDialogLoading />}>
          <SendFeedbackDialog
            open={feedbackOpen || feedbackDeepLink}
            onOpenChange={setFeedbackOpenFromUser}
          />
        </Suspense>
      ) : null}
      {blockingConnectVisible ? (
        <Suspense fallback={<ShellDialogLoading />}>
          <CalendarBlockingConnectDialog
            accountEmail={
              presentQaFixtureAccountLabel(session.session?.email) ?? null
            }
            connectFailure={googleConnectFailure}
            onConnectGoogle={() => void connectGoogleCalendar()}
            onLearnMore={() => {
              window.open(
                CALENDAR_HELP_LINKS.connectCalendar,
                "_blank",
                "noopener,noreferrer",
              );
            }}
            onLogOut={() => signOut()}
            onSwitchAccount={() => signOut()}
            open={blockingConnectVisible}
          />
        </Suspense>
      ) : null}
      <Calendar2CommandMenuProvider
        createCalendar={(() => {
          const calendar = calendars.find(
            (item) => item.id === expandedAgendaCalendarId,
          );
          return calendar
            ? {
                id: calendar.id,
                writable:
                  calendar.readOnly !== true &&
                  (calendar.accessRole === "owner" ||
                    calendar.accessRole === "writer"),
              }
            : null;
        })()}
        onCreateInCalendar={(calendarId) => void openDefaultCreate(calendarId)}
        onOpenChange={handleCommandMenuOpenChange}
        getMenu={getCommandMenu}
        onSearchEvents={openSearch}
      />
      {agentHost &&
      browserTabId &&
      ((activeTab === "agent" && !settingsRouteActive) ||
        (settingsRouteActive && settingsAgentOpen))
        ? createPortal(
            <div
              className="calendar-agent-card-host"
              role="dialog"
              aria-modal="false"
              aria-label={t("calendarStudio.agentCardLabel")}
              style={
                {
                  "--calendar-visible-context-panel-width": detailsRailVisible
                    ? "284px"
                    : "0px",
                } as CSSProperties
              }
            >
              <CalendarAgentPanelBoundary
                browserTabId={browserTabId}
                // A meeting pending deletion is still staged behind the Undo
                // toast; keep it out of the composer candidate set just like the
                // calendar surfaces above.
                events={upcomingMeetingEvents.filter(
                  (event) => !pendingDeleteEventIds.has(event.id),
                )}
                selectedEvent={selectedEvent}
                onClose={() => {
                  if (agentThreadId) {
                    dismissedAgentThreadIdRef.current = agentThreadId;
                  }
                  setSettingsAgentOpen(false);
                  setActiveTab("current");
                  updateUrl({ clearAgentThread: true });
                }}
              />
            </div>,
            agentHost,
          )
        : null}
    </div>
  );

  return (
    <ParticipantOverlayProvider value={participantOverlayControls}>
      <CalendarAgentNavigation
        snapshot={editorSnapshot}
        editorOpen={editTarget !== null}
        publishStateRef={agentNavigationPublishRef}
        locationPathname={location.pathname}
        locationSearch={location.search}
        openDraft={openAgentDraftRef}
        openDraftReview={openAgentDraftReviewRef}
        closeDrafts={closeAgentDraftsRef}
        pendingChanges={agentPendingChanges}
        pendingDeleteEventIds={pendingDeleteEventIds}
        events={events}
        displayTimeZone={primaryTimeZoneId}
        travelTimeZone={temporaryTimeZoneId}
      />
      <CalendarDraftTitleContext.Provider value={draftTitleSource}>
        {shell}
      </CalendarDraftTitleContext.Provider>
    </ParticipantOverlayProvider>
  );
}

function movedEventFields(
  event: CalendarEvent,
  startAt: string,
  endAt: string,
  timeZone: string,
  allDay?: boolean,
) {
  const isAllDay = allDay ?? event.allDay;
  const day = (value: string) =>
    event.provider === "google_calendar"
      ? value.slice(0, 10)
      : dateKeyAtTimeZone(Date.parse(value), timeZone);
  return {
    startAt,
    endAt,
    allDay: isAllDay,
    startDate: isAllDay ? day(startAt) : undefined,
    endDate: isAllDay ? day(endAt) : undefined,
  };
}

function getRangeTitle(date: Date) {
  return formatDateLabel(date, { month: "long", year: "numeric" });
}

interface ManageCalendarInput {
  operation: "create" | "update";
  calendarId?: string;
  name?: string;
  color?: CalendarColor;
  visible?: boolean;
}
