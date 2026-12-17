import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@/components/ui/base-ui/button";
import { Card } from "@/components/ui/base-ui/card";
import { Checkbox } from "@/components/ui/base-ui/checkbox";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@/components/ui/base-ui/collapsible";
import { Heading } from "@/components/ui/base-ui/heading";
import { Inline, Stack } from "@/components/ui/base-ui/layout";
import { Progress } from "@/components/ui/base-ui/progress";
import { IconCheck, IconChevronDown, IconX } from "@tabler/icons-react";
import { useEffect, useRef, useState, type MouseEvent } from "react";

import { useIsHouseSkin } from "@/components/house/kit";
import { useHouseScope } from "@/components/house/surface";
import { calendarPlatformShortcutText } from "@/lib/calendar-keyboard-shortcuts";

import {
  isWelcomeChecklistOutstanding,
  type CalendarViewSettings,
  type CalendarWelcomeChecklistId,
} from "../../../shared/calendar-view-settings.js";

import "./CalendarWelcomeChecklist.css";
import { CalendarSchedulingTutorial } from "./CalendarSchedulingTutorial";

type ChecklistPatch = Partial<
  Pick<
    CalendarViewSettings,
    "dismissedWelcomeChecklist" | "completedWelcomeChecklistIds"
  >
> & {
  welcomeChecklistChange?: {
    id: CalendarWelcomeChecklistId;
    completed: boolean;
  };
};

type Props = {
  settings: Pick<
    CalendarViewSettings,
    "dismissedWelcomeChecklist" | "completedWelcomeChecklistIds"
  >;
  onUpdate: (patch: ChecklistPatch) => void;
  onRetry: () => void;
  saving: boolean;
  pending?: ChecklistPatch | null;
  error: unknown;
  hasCalendarAccount: boolean;
  onCommandMenu: () => void;
  onConnectCalendar: () => void;
  onConnectWorkspace?: () => void;
  onScheduling?: () => void;
  schedulingTutorial?: { open: boolean; onOpenChange: (open: boolean) => void };
  onEnableNotifications: () => void;
  onAddTimeZone: () => void;
  /** Briefly draws attention after the welcome dialog is dismissed. */
  flashing?: boolean;
  reopened?: boolean;
};

export function CalendarWelcomeChecklist({
  settings: savedSettings,
  onUpdate,
  onRetry,
  saving,
  pending = null,
  error,
  hasCalendarAccount,
  onCommandMenu,
  onConnectCalendar,
  onConnectWorkspace,
  onScheduling,
  schedulingTutorial,
  flashing = false,
  reopened = false,
}: Props) {
  const t = useT();
  const [localTutorialOpen, setLocalTutorialOpen] = useState(false);
  const tutorialOpen = schedulingTutorial?.open ?? localTutorialOpen;
  const setTutorialOpen =
    schedulingTutorial?.onOpenChange ?? setLocalTutorialOpen;
  const tutorialTrigger = useRef<HTMLElement | null>(null);
  const isHouse = useIsHouseSkin();
  const houseOnboarding = useHouseScope("onboarding");
  const checkboxRefs = useRef(new Map<string, HTMLElement>());
  const refocusId = useRef<string | null>(null);
  const toggledId = useRef<string | null>(null);
  const trackFocus = (key: string) => {
    if (document.activeElement === checkboxRefs.current.get(key))
      refocusId.current = key;
  };
  const registerRef = (key: string) => (node: HTMLElement | null) => {
    if (node) checkboxRefs.current.set(key, node);
    else checkboxRefs.current.delete(key);
  };
  useEffect(() => {
    if (saving || refocusId.current === null) return;
    const input =
      checkboxRefs.current.get(refocusId.current) ??
      (refocusId.current === "retry" && toggledId.current !== null
        ? checkboxRefs.current.get(toggledId.current)
        : undefined);
    refocusId.current = null;
    const active = document.activeElement;
    if (input?.isConnected && (!active || active === document.body)) {
      input.focus();
    }
  }, [saving]);
  // The in-flight patch shows at once; a failed save drops it, which rolls the row back.
  const settings = effectiveWelcomeChecklist(savedSettings, pending);
  if (settings.dismissedWelcomeChecklist) return null;
  const update = (patch: ChecklistPatch) => {
    onUpdate(patch);
  };
  const rows: {
    id: CalendarWelcomeChecklistId;
    label: string;
    action: (event: MouseEvent<HTMLButtonElement>) => void;
  }[] = [
    {
      id: "commandMenu",
      label: calendarPlatformShortcutText(
        t("calendarStudio.welcomeChecklist.commandMenu"),
      ),
      action: onCommandMenu,
    },
    {
      id: "connectCalendar",
      label: t(
        hasCalendarAccount
          ? "calendarStudio.welcomeChecklist.connectCalendar"
          : "calendarStudio.welcomeChecklist.connectFirstCalendar",
      ),
      action: onConnectCalendar,
    },
    ...(onConnectWorkspace
      ? [
          {
            id: "connectWorkspace" as const,
            label: t("calendarStudio.welcomeChecklist.connectWorkspace"),
            action: onConnectWorkspace,
          },
        ]
      : []),
    ...(onScheduling
      ? [
          {
            id: "scheduling" as const,
            label: t("calendarStudio.welcomeChecklist.scheduling"),
            action: (event: MouseEvent<HTMLButtonElement>) => {
              tutorialTrigger.current = event.currentTarget;
              setTutorialOpen(true);
            },
          },
        ]
      : []),
  ];
  const title = t("calendarStudio.welcomeChecklist.ariaLabel");
  const completed = rows.filter(({ id }) =>
    settings.completedWelcomeChecklistIds.includes(id),
  ).length;
  const dismissProps = {
    "aria-label": t("calendarStudio.welcomeChecklist.dismiss"),
    disabled: saving,
    ref: registerRef("dismiss"),
    onClick: () => {
      trackFocus("dismiss");
      update({ dismissedWelcomeChecklist: true });
    },
  };
  const dismiss = isHouse ? (
    <IconButton type="button" variant="ghost" color="gray" {...dismissProps}>
      <IconX aria-hidden="true" />
    </IconButton>
  ) : (
    <button
      type="button"
      className="calendar-welcome-dismiss"
      {...dismissProps}
    >
      <IconX size={15} aria-hidden="true" />
    </button>
  );
  const list = (
    <ul className="calendar-welcome-list">
      {rows.map(({ id, label, action }) => {
        const checked = settings.completedWelcomeChecklistIds.includes(id);
        const checkboxLabel = t(
          "calendarStudio.welcomeChecklist.markComplete",
          {
            defaultValue: "Mark {{label}} complete",
            label,
          },
        );
        const checkboxTooltip = checked
          ? t("calendarStudio.welcomeChecklist.markIncomplete", {
              defaultValue: "Mark {{label}} incomplete",
              label,
            })
          : checkboxLabel;
        const toggle = () => {
          trackFocus(id);
          toggledId.current = id;
          const nextCompletedIds = checked
            ? settings.completedWelcomeChecklistIds.filter(
                (item) => item !== id,
              )
            : [...settings.completedWelcomeChecklistIds, id];
          const allCompleted =
            !checked &&
            isWelcomeChecklistOutstanding(
              settings.completedWelcomeChecklistIds,
            ) &&
            !isWelcomeChecklistOutstanding(nextCompletedIds);
          update({
            completedWelcomeChecklistIds: nextCompletedIds,
            welcomeChecklistChange: { id, completed: !checked },
            ...(allCompleted ? { dismissedWelcomeChecklist: true } : {}),
          });
        };
        const control = {
          "aria-label": checkboxLabel,
          title: checkboxTooltip,
          checked,
          disabled: saving,
          ref: registerRef(id),
        };
        return (
          <li key={id} className="calendar-welcome-row">
            <span className="calendar-welcome-checkbox-wrap">
              {isHouse ? (
                <Checkbox {...control} onCheckedChange={toggle} />
              ) : (
                <input type="checkbox" {...control} onChange={toggle} />
              )}
              {!isHouse && checked ? (
                <IconCheck
                  size={11}
                  stroke={2.5}
                  className="calendar-welcome-check-icon"
                  aria-hidden="true"
                />
              ) : null}
            </span>
            <button
              type="button"
              className="calendar-welcome-action"
              title={label}
              onClick={action}
            >
              {label}
            </button>
          </li>
        );
      })}
    </ul>
  );
  const saveError = error ? (
    <div className="calendar-welcome-error" role="alert">
      {t("calendarStudio.welcomeChecklist.saveError")}{" "}
      <button
        type="button"
        disabled={saving}
        ref={registerRef("retry")}
        onClick={() => {
          trackFocus("retry");
          onRetry();
        }}
      >
        {t("calendarStudio.welcomeChecklist.retry")}
      </button>
    </div>
  ) : null;
  return (
    <>
      {isHouse ? (
        <Card
          className="calendar-setup-card"
          render={<section aria-label={title} {...houseOnboarding} />}
        >
          <Collapsible
            key={reopened || flashing ? "reopened" : "normal"}
            defaultOpen
          >
            <Stack gap={2}>
              <Inline justify="space-between">
                <Heading as="h2" textStyle="label" weight="strong">
                  {title}
                </Heading>
                <Inline gap={0}>
                  <CollapsibleTrigger
                    aria-label={title}
                    render={<IconButton variant="ghost" color="gray" />}
                  >
                    <IconChevronDown aria-hidden="true" />
                  </CollapsibleTrigger>
                  {dismiss}
                </Inline>
              </Inline>
              <Progress
                value={(completed / rows.length) * 100}
                aria-label={title}
                aria-valuetext={completed + " / " + rows.length}
              />
              <CollapsiblePanel>{list}</CollapsiblePanel>
              {saveError}
            </Stack>
          </Collapsible>
        </Card>
      ) : (
        <section
          className={`calendar-welcome${flashing ? " calendar-welcome-flashing" : ""}`}
          aria-label={title}
          data-reopened={reopened ? "true" : undefined}
          {...houseOnboarding}
        >
          <header className="calendar-welcome-header">
            <h3>{t("calendarStudio.contextPanelWelcomeTitle")}</h3>
            {dismiss}
          </header>
          {list}
          {saveError}
        </section>
      )}
      <CalendarSchedulingTutorial
        open={tutorialOpen}
        onOpenChange={setTutorialOpen}
        returnFocusElement={tutorialTrigger.current}
        {...(onScheduling ? { onCreateLink: onScheduling } : {})}
      />
    </>
  );
}

export function effectiveWelcomeChecklist(
  saved: Pick<
    CalendarViewSettings,
    "dismissedWelcomeChecklist" | "completedWelcomeChecklistIds"
  >,
  pending: ChecklistPatch | null | undefined,
) {
  return {
    dismissedWelcomeChecklist:
      pending?.dismissedWelcomeChecklist ?? saved.dismissedWelcomeChecklist,
    completedWelcomeChecklistIds:
      pending?.completedWelcomeChecklistIds ??
      saved.completedWelcomeChecklistIds,
  };
}

export function mergeSavedWelcomeChecklist<
  T extends Pick<
    CalendarViewSettings,
    "dismissedWelcomeChecklist" | "completedWelcomeChecklistIds"
  >,
>(
  current: T,
  saved: Pick<
    CalendarViewSettings,
    "dismissedWelcomeChecklist" | "completedWelcomeChecklistIds"
  >,
  reopenedDuringSave: boolean,
): T {
  return {
    ...current,
    dismissedWelcomeChecklist: reopenedDuringSave
      ? current.dismissedWelcomeChecklist
      : saved.dismissedWelcomeChecklist,
    completedWelcomeChecklistIds: saved.completedWelcomeChecklistIds,
  };
}

export function useCalendarWelcomeChecklistSave(
  owner: object,
  save: (patch: ChecklistPatch) => Promise<void>,
) {
  const [, render] = useState<number>(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const state = useRef<{
    owner: object;
    saving: boolean;
    error: boolean;
    lastPatch: ChecklistPatch | null;
    reopened: boolean;
  }>({ owner, saving: false, error: false, lastPatch: null, reopened: false });
  if (state.current.owner !== owner) {
    state.current = {
      owner,
      saving: false,
      error: false,
      lastPatch: null,
      reopened: false,
    };
  }
  const current = state.current;
  const update = (patch: ChecklistPatch, retry = false) => {
    if (state.current !== current || current.saving) return;
    if (!retry) current.reopened = false;
    current.lastPatch = patch;
    current.saving = true;
    current.error = false;
    render((revision) => revision + 1);
    void (async () => {
      try {
        await save(patch);
      } catch {
        if (state.current === current) current.error = true;
      } finally {
        if (state.current === current) {
          current.saving = false;
          if (mounted.current) {
            render((revision) => revision + 1);
          }
        }
      }
    })();
  };
  return {
    saving: current.saving,
    pending:
      current.saving && current.lastPatch
        ? current.reopened
          ? { ...current.lastPatch, dismissedWelcomeChecklist: false }
          : current.lastPatch
        : null,
    error: current.error,
    onUpdate: update,
    onRetry: () => {
      if (current.lastPatch) update(current.lastPatch, true);
    },
    clearError: () => {
      if (state.current !== current) return;
      if (current.saving) {
        current.reopened = true;
        if (
          current.lastPatch?.dismissedWelcomeChecklist &&
          !current.lastPatch.welcomeChecklistChange
        ) {
          current.lastPatch = {
            ...current.lastPatch,
            dismissedWelcomeChecklist: false,
          };
        }
        render((revision) => revision + 1);
        return;
      }
      if (!current.error && current.lastPatch === null) return;
      current.error = false;
      current.lastPatch = null;
      if (mounted.current) {
        render((revision) => revision + 1);
      }
    },
  };
}
