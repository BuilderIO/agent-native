import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import {
  DEFAULT_CALENDAR_VIEW_SETTINGS,
  explicitCalendarWeekStartPatch,
  resolveCalendarWeekStartsOn,
  type CalendarViewSettings,
} from "@shared/calendar-view-settings";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useRef,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";

import {
  buildZoneEntry,
  zoneFullTitle,
} from "@/components/calendar-time-zones";
import {
  applySystemTimeZoneChange,
  getSystemZoneChangeDecision,
} from "@/components/calendars/CalendarTimeZoneControls";
import {
  CalendarSettingsWriteCancelledError,
  type CalendarViewSettingsMutationHandle,
} from "@/components/CalendarViewSettingsMutationController";
import { hydrateRecentLocations } from "@/components/event-recents";
import type { CalendarSettingsSection } from "@/components/settings";
import {
  actionErrorMessage,
  useActionQuery,
} from "@/lib/calendar-action-hooks";
import {
  calendarPreferredLocale,
  type CalendarViewMode,
} from "@/lib/calendar-dates";
import { commitSavedCalendarViewSettings } from "@/lib/calendar-event-persistence";
import {
  calendarViewAfterMonth,
  calendarViewSettingsImmediatePatch,
  createCalendarDaysPerPeriodSync,
  reconcileCalendarDaysPerPeriodLoad,
  requestCalendarDaysPerPeriodWrite,
  settleCalendarDaysPerPeriodWrite,
} from "@/lib/calendar-view-preference";

type TimeZoneChangePrompt = {
  previousTimeZoneId: string;
  currentTimeZoneId: string;
} | null;
export function useCalendarStudioSettingsController({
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
}: {
  sessionEmail: string | null;
  isAuthenticated: boolean;
  hasCalendarData: boolean;
  primaryCalendarTimeZoneId: string | undefined;
  calendarViewSettingsQuery: ReturnType<typeof useActionQuery>;
  calendarViewSettings: CalendarViewSettings;
  calendarSettingsOwnerRef: RefObject<{ email: string | null }>;
  calendarDaysPerPeriodSyncRef: RefObject<
    ReturnType<typeof createCalendarDaysPerPeriodSync>
  >;
  calendarStudioActiveRef: RefObject<boolean>;
  calendarViewSettingsMutationRef: RefObject<CalendarViewSettingsMutationHandle | null>;
  promptedSystemTimeZoneRef: RefObject<string | null>;
  resolvedSystemTimeZoneRef: RefObject<string | null>;
  recordedSystemTimeZoneRef: RefObject<string | null>;
  systemZonePromptMutationRef: RefObject<boolean>;
  defaultGridViewRef: RefObject<CalendarViewMode | null>;
  mode: CalendarViewMode;
  settingsLoadedForEmail: string | null;
  accountTimeZoneId: string;
  localTimeZoneId: string;
  isAppActive: boolean;
  systemContextRevision: number;
  timeZoneChangePrompt: TimeZoneChangePrompt;
  setCalendarViewSettings: Dispatch<SetStateAction<CalendarViewSettings>>;
  setLocalCollapsedAccountIds: (value: Set<string>) => void;
  setAccountTimeZoneId: (value: string) => void;
  setTemporaryTimeZoneId: (value: null) => void;
  setSettingsLoadedForEmail: (value: string | null) => void;
  setPendingMonthDateSelection: (value: null) => void;
  setTimeZoneChangePrompt: (value: TimeZoneChangePrompt) => void;
  setMutationError: (value: string | null) => void;
  queryClient: ReturnType<typeof useQueryClient>;
  t: ReturnType<typeof useT>;
  navigateToSettings: (section?: CalendarSettingsSection) => void;
}) {
  // A read that lands while a write is still queued carries the value before that write, so it is not
  // applied; the last write's own invalidation reads again.
  const pendingWritesByOwnerRef = useRef(
    new WeakMap<{ email: string | null }, number>(),
  );
  const pendingWritesFor = (owner: { email: string | null }) =>
    pendingWritesByOwnerRef.current.get(owner) ?? 0;
  const adjustPendingWrites = (
    owner: { email: string | null },
    delta: number,
  ) => {
    pendingWritesByOwnerRef.current.set(
      owner,
      Math.max(0, pendingWritesFor(owner) + delta),
    );
  };
  useEffect(() => {
    setCalendarViewSettings({
      ...DEFAULT_CALENDAR_VIEW_SETTINGS,
      weekStartsOn: resolveCalendarWeekStartsOn(
        DEFAULT_CALENDAR_VIEW_SETTINGS,
        calendarPreferredLocale(),
      ),
    });
    setLocalCollapsedAccountIds(new Set());
    setAccountTimeZoneId(
      Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    );
    setTemporaryTimeZoneId(null);
    setSettingsLoadedForEmail(null);
    setPendingMonthDateSelection(null);
    setTimeZoneChangePrompt(null);
    promptedSystemTimeZoneRef.current = null;
    resolvedSystemTimeZoneRef.current = null;
    recordedSystemTimeZoneRef.current = null;
  }, [sessionEmail]);

  useEffect(() => {
    if (!isAuthenticated || !hasCalendarData) return;
    setAccountTimeZoneId(primaryCalendarTimeZoneId || localTimeZoneId);
  }, [
    hasCalendarData,
    isAuthenticated,
    primaryCalendarTimeZoneId,
    localTimeZoneId,
    sessionEmail,
  ]);

  useEffect(() => {
    if (
      sessionEmail &&
      calendarViewSettingsQuery.data &&
      !calendarViewSettingsQuery.isPlaceholderData &&
      pendingWritesFor(calendarSettingsOwnerRef.current) === 0
    ) {
      const loadedSettings =
        calendarViewSettingsQuery.data as CalendarViewSettings;
      const reconciled = reconcileCalendarDaysPerPeriodLoad(
        calendarDaysPerPeriodSyncRef.current,
        calendarSettingsOwnerRef.current,
        loadedSettings.daysPerPeriod,
      );
      calendarDaysPerPeriodSyncRef.current = reconciled.state;
      const mergedSettings = {
        ...DEFAULT_CALENDAR_VIEW_SETTINGS,
        ...loadedSettings,
        daysPerPeriod: reconciled.daysPerPeriod,
      };
      setCalendarViewSettings({
        ...mergedSettings,
        weekStartsOn: resolveCalendarWeekStartsOn(
          mergedSettings,
          calendarPreferredLocale(),
        ),
      });
      hydrateRecentLocations(sessionEmail, loadedSettings.recentPlaces ?? []);
      setSettingsLoadedForEmail(sessionEmail);
    }
  }, [
    calendarViewSettingsQuery.data,
    calendarViewSettingsQuery.dataUpdatedAt,
    calendarViewSettingsQuery.isPlaceholderData,
    sessionEmail,
  ]);

  useEffect(() => {
    if (mode !== "month") {
      defaultGridViewRef.current = mode;
      return;
    }
    if (
      defaultGridViewRef.current === null &&
      sessionEmail &&
      settingsLoadedForEmail === sessionEmail
    ) {
      defaultGridViewRef.current = calendarViewAfterMonth(
        null,
        calendarViewSettings.daysPerPeriod,
      );
    }
  }, [
    calendarViewSettings.daysPerPeriod,
    mode,
    sessionEmail,
    settingsLoadedForEmail,
  ]);

  const updateCalendarViewSettings = useCallback(
    (
      patchInput: Partial<CalendarViewSettings>,
      afterSave?: () => void,
      onFailure?: () => void,
    ) => {
      // Choosing a week start is an explicit preference. Every write path must
      // carry the flag, or the value keeps following the locale and reverts to
      // the system default on the next load.
      const patch = explicitCalendarWeekStartPatch(patchInput);
      const previous = calendarViewSettings;
      const owner = calendarSettingsOwnerRef.current;
      const settingsQueryKey = [
        "action",
        "get-calendar-view-settings",
        {},
        owner.email,
      ];
      let daysPerPeriodRevision: number | null = null;
      if (typeof patch.daysPerPeriod === "number") {
        const requested = requestCalendarDaysPerPeriodWrite(
          calendarDaysPerPeriodSyncRef.current,
          owner,
          patch.daysPerPeriod,
        );
        calendarDaysPerPeriodSyncRef.current = requested.state;
        daysPerPeriodRevision = requested.revision;
      }
      const { displayTimeZones } = patch;
      const immediatePatch = calendarViewSettingsImmediatePatch(patch);
      adjustPendingWrites(owner, 1);
      if (Object.keys(immediatePatch).length > 0) {
        setCalendarViewSettings((current) => ({
          ...current,
          ...immediatePatch,
        }));
      }
      const controller = calendarViewSettingsMutationRef.current;
      const mutation =
        controller?.ownerEmail === owner.email
          ? controller.mutateAsync(patch)
          : Promise.reject(new CalendarSettingsWriteCancelledError());
      // A controller without a live mutation (a read-only or stubbed host)
      // must not take the page down with it.
      void Promise.resolve(mutation).then(
        async (saved) => {
          await queryClient.cancelQueries({
            queryKey: settingsQueryKey,
            exact: true,
          });
          adjustPendingWrites(owner, -1);
          commitSavedCalendarViewSettings(
            queryClient,
            settingsQueryKey,
            saved,
            patch,
          );
          if (
            !calendarStudioActiveRef.current ||
            calendarSettingsOwnerRef.current !== owner
          )
            return;
          if (displayTimeZones !== undefined) {
            setCalendarViewSettings((current) => ({
              ...current,
              displayTimeZones: saved.displayTimeZones,
            }));
          }
          if (
            daysPerPeriodRevision !== null &&
            typeof patch.daysPerPeriod === "number"
          ) {
            calendarDaysPerPeriodSyncRef.current =
              settleCalendarDaysPerPeriodWrite(
                calendarDaysPerPeriodSyncRef.current,
                owner,
                daysPerPeriodRevision,
                { ok: true, value: patch.daysPerPeriod },
              ).state;
          }
          if (onFailure && systemZonePromptMutationRef.current) {
            systemZonePromptMutationRef.current = false;
          }
          setMutationError(null);
          afterSave?.();
        },
        (error) => {
          adjustPendingWrites(owner, -1);
          if (error instanceof CalendarSettingsWriteCancelledError) {
            console.warn(
              "A queued calendar settings write was cancelled because the owner changed or the calendar closed.",
            );
          }
          if (
            !calendarStudioActiveRef.current ||
            calendarSettingsOwnerRef.current !== owner
          )
            return;
          let daysPerPeriodRollback: number | null = null;
          if (
            daysPerPeriodRevision !== null &&
            typeof patch.daysPerPeriod === "number"
          ) {
            const settled = settleCalendarDaysPerPeriodWrite(
              calendarDaysPerPeriodSyncRef.current,
              owner,
              daysPerPeriodRevision,
              {
                ok: false,
                fallback: previous.daysPerPeriod,
              },
            );
            calendarDaysPerPeriodSyncRef.current = settled.state;
            daysPerPeriodRollback = settled.rollback;
          }
          if (onFailure && systemZonePromptMutationRef.current) {
            systemZonePromptMutationRef.current = false;
            promptedSystemTimeZoneRef.current = null;
            resolvedSystemTimeZoneRef.current = null;
          }
          setCalendarViewSettings((current) => {
            const next = { ...current };
            for (const key of Object.keys(patch) as Array<
              keyof CalendarViewSettings
            >) {
              if (key === "daysPerPeriod" && daysPerPeriodRevision !== null) {
                continue;
              }
              if (current[key] === patch[key]) {
                Object.assign(next, { [key]: previous[key] });
              }
            }
            if (daysPerPeriodRollback !== null) {
              next.daysPerPeriod = daysPerPeriodRollback;
            }
            return next;
          });
          onFailure?.();
          const failureMessage =
            actionErrorMessage(error) ?? t("calendarStudio.changeFailed");
          setMutationError(failureMessage);
          sonnerToast.error(failureMessage, { id: "calendar-settings-save" });
          if (daysPerPeriodRollback !== null) {
            const revision = daysPerPeriodRevision;
            const isCurrent = () =>
              calendarStudioActiveRef.current &&
              calendarSettingsOwnerRef.current === owner &&
              calendarDaysPerPeriodSyncRef.current.owner === owner &&
              calendarDaysPerPeriodSyncRef.current.revision === revision;
            void (async () => {
              try {
                await queryClient.cancelQueries({
                  queryKey: settingsQueryKey,
                  exact: true,
                });
                if (!isCurrent()) return;
                const result = await calendarViewSettingsQuery.refetch({
                  throwOnError: true,
                });
                if (!isCurrent()) return;
                const settings = result.data as CalendarViewSettings;
                const state = calendarDaysPerPeriodSyncRef.current;
                calendarDaysPerPeriodSyncRef.current = {
                  ...state,
                  desired: null,
                  desiredIsSettled: false,
                  persisted: settings.daysPerPeriod,
                };
                setCalendarViewSettings((current) => ({
                  ...current,
                  daysPerPeriod: settings.daysPerPeriod,
                }));
              } catch (readError) {
                if (!isCurrent()) return;
                setMutationError(
                  actionErrorMessage(readError) ??
                    t("calendarStudio.changeFailed"),
                );
              }
            })();
          }
        },
      );
    },
    [calendarViewSettings, calendarViewSettingsQuery, queryClient, t],
  );
  useEffect(() => {
    if (
      !isAuthenticated ||
      !sessionEmail ||
      settingsLoadedForEmail !== sessionEmail ||
      !isAppActive ||
      document.visibilityState !== "visible"
    ) {
      return;
    }
    const savedPrimaryTimeZoneId =
      calendarViewSettings.displayTimeZones.find(
        ({ role }) => role === "primary",
      )?.id ?? accountTimeZoneId;
    const decision = getSystemZoneChangeDecision(
      calendarViewSettings.lastObservedSystemTimeZoneId,
      localTimeZoneId,
      savedPrimaryTimeZoneId,
      calendarViewSettings.confirmSystemTimeZoneChange,
    );
    if (decision.kind === "prompt") {
      if (promptedSystemTimeZoneRef.current !== decision.currentTimeZoneId) {
        promptedSystemTimeZoneRef.current = decision.currentTimeZoneId;
        resolvedSystemTimeZoneRef.current = null;
        setTimeZoneChangePrompt(decision);
      }
    } else if (
      decision.kind !== "unchanged" ||
      promptedSystemTimeZoneRef.current !== localTimeZoneId
    ) {
      promptedSystemTimeZoneRef.current = null;
      setTimeZoneChangePrompt(null);
    }
    if (
      (decision.kind === "record" || decision.kind === "prompt") &&
      calendarViewSettings.lastObservedSystemTimeZoneId !== localTimeZoneId &&
      recordedSystemTimeZoneRef.current !== localTimeZoneId
    ) {
      recordedSystemTimeZoneRef.current = localTimeZoneId;
      updateCalendarViewSettings({
        lastObservedSystemTimeZoneId: localTimeZoneId,
      });
    }
  }, [
    calendarViewSettings,
    accountTimeZoneId,
    isAppActive,
    isAuthenticated,
    localTimeZoneId,
    sessionEmail,
    settingsLoadedForEmail,
    systemContextRevision,
    updateCalendarViewSettings,
  ]);

  const resolveTimeZoneChangePrompt = useCallback(
    (resolution: "keep" | "change" | "disable") => {
      const prompt = timeZoneChangePrompt;
      if (
        !prompt ||
        resolvedSystemTimeZoneRef.current === prompt.currentTimeZoneId
      ) {
        return;
      }
      resolvedSystemTimeZoneRef.current = prompt.currentTimeZoneId;
      systemZonePromptMutationRef.current = true;
      setTimeZoneChangePrompt(null);
      updateCalendarViewSettings(
        {
          ...(resolution === "change"
            ? {
                displayTimeZones: applySystemTimeZoneChange(
                  calendarViewSettings.displayTimeZones,
                  accountTimeZoneId,
                  prompt.currentTimeZoneId,
                ),
              }
            : {}),
          ...(resolution === "disable"
            ? { confirmSystemTimeZoneChange: false }
            : {}),
          lastObservedSystemTimeZoneId: prompt.currentTimeZoneId,
        },
        () => {
          if (resolution === "change") {
            setTemporaryTimeZoneId(null);
          }
          if (resolution === "disable") {
            sonnerToast.info(
              t("calendarStudio.systemTimeZonePromptsDisabled", {
                defaultValue: "Primary time zone not changed",
              }),
              {
                description: t(
                  "calendarStudio.systemTimeZonePromptsDisabledDescription",
                  {
                    defaultValue: "Turn time zone prompts back on in settings.",
                  },
                ),
                action: {
                  label: t("calendarStudio.goToSettings", {
                    defaultValue: "Go to settings",
                  }),
                  onClick: () => {
                    navigateToSettings();
                  },
                },
              },
            );
          } else if (resolution === "change") {
            sonnerToast.info(
              t("calendarStudio.systemTimeZoneApplied", {
                defaultValue: "Primary time zone changed",
              }),
              {
                description: t(
                  "calendarStudio.systemTimeZoneAppliedDescription",
                  {
                    defaultValue:
                      "You’re now viewing your calendar in time zone “{{currentTimeZoneId}}”",
                    currentTimeZoneId: zoneFullTitle(
                      buildZoneEntry(
                        prompt.currentTimeZoneId,
                        new Date(),
                        calendarPreferredLocale(),
                      ),
                    ),
                  },
                ),
              },
            );
          } else {
            sonnerToast.info(
              t("calendarStudio.systemTimeZoneKept", {
                defaultValue: "Primary time zone not changed",
              }),
              {
                description: t("calendarStudio.systemTimeZoneKeptDescription", {
                  defaultValue:
                    "You can still switch time zones whenever you want.",
                }),
              },
            );
          }
        },
        () => {
          resolvedSystemTimeZoneRef.current = null;
          promptedSystemTimeZoneRef.current = prompt.currentTimeZoneId;
          setTimeZoneChangePrompt(prompt);
        },
      );
    },
    [
      calendarViewSettings.displayTimeZones,
      accountTimeZoneId,
      localTimeZoneId,
      navigateToSettings,
      t,
      timeZoneChangePrompt,
      updateCalendarViewSettings,
    ],
  );

  return { updateCalendarViewSettings, resolveTimeZoneChangePrompt };
}
