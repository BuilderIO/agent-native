import type {
  SettingsRowDefinition,
  SettingsRowId,
  SettingsSectionDefinition,
} from "@agent-native/toolkit/app/settings";
import {
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { useLocation } from "react-router";

import { INBOX_SPLITS } from "../../../shared/inbox-threads";
import type { MailSplitConfiguration } from "../../../shared/mail-local-types";
import { useMailInboxProgress } from "../../hooks/use-mail-inbox-progress";
import { useMailHouseRoot } from "../../house/mail-house";
import { useActionMutation, useActionQuery } from "../../lib/mail-action-hooks";
import { MAIL_ADD_ACCOUNTS_PATH } from "../../lib/settings-panel-path";
import { localizedSplitName } from "../../lib/split-display-name";
import type { KeyboardHelpDisplayGroup } from "../mail/keyboard-help/keyboard-help-state";
import { MailInboxProgressDialog } from "../mail/MailInboxProgressDialog";
import { AppSettingsSections } from "./AppSettingsSections";
import {
  hideEmptySplitChoices,
  splitSettingsWithHiddenWhenEmpty,
} from "./hide-empty-split-choices";
import {
  saveMailSetting,
  useMailSettings,
  type MailSettingKey,
  type MailSettings,
  type MailSettingsCalendar,
  type MailSettingsTranslator,
} from "./mail-settings-store";
import {
  COPY,
  SettingControl,
  settingLabel,
  quickTipsUpdateErrorMessage,
  SignaturePreferencesDialog,
  translate,
  type EditableSetting,
  type MailSettingsPageDefinition,
  type Setting,
} from "./MailSettingsPages";
import { settingsNavigateHref } from "./settings-navigate-href";

function rowId(page: string, entry: string): SettingsRowId {
  return `settings.${page}.${entry}`;
}

type RowContext = {
  page: MailSettingsPageDefinition;
  t: MailSettingsTranslator;
  accountEmail: string;
  eligibleCalendars: readonly MailSettingsCalendar[];
  onEnableCalendar: (() => void) | undefined;
  enableCalendarLabel: string | undefined;
};

function LegacyEntrySlot({
  tags,
  children,
}: {
  tags: Record<string, string>;
  children: ReactNode;
}) {
  const root = useMailHouseRoot("settings");
  return (
    <div {...tags} {...root} className="mail-house-settings-slot">
      {children}
    </div>
  );
}

function AchievementsDialogBody({
  accountEmail,
  t,
  close,
}: {
  accountEmail: string;
  t: MailSettingsTranslator;
  close: () => void;
}) {
  const { progress } = useMailInboxProgress(accountEmail || "sample");
  return (
    <MailInboxProgressDialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
      progress={progress}
      t={t}
    />
  );
}

export function MailHouseSettingsPage({
  page,
  t,
  accountEmail = "",
  eligibleCalendars = [],
  onEnableCalendar,
  enableCalendarLabel,
  salesPackEnabled = true,
  leading,
}: {
  page: MailSettingsPageDefinition;
  t: MailSettingsTranslator;
  accountEmail?: string;
  eligibleCalendars?: readonly MailSettingsCalendar[];
  onEnableCalendar?: (() => void) | undefined;
  enableCalendarLabel?: string | undefined;
  salesPackEnabled?: boolean;
  leading?: ReactNode;
}) {
  const settings = useMailSettings();
  const location = useLocation();
  const [clearedKey, setClearedKey] = useState<MailSettingKey | null>(null);
  const quickTipsUpdate = useActionMutation<
    { enabled: boolean },
    { enabled: boolean }
  >("update-mail-quick-tips");
  const needsSplits = page.groups.some((group) =>
    group.settings.some((entry) => entry.id === "hide-empty-splits"),
  );
  const splitConfigurationQuery = useActionQuery<MailSplitConfiguration>(
    "get-mail-split-config",
    { accountEmail: accountEmail || undefined },
    {
      enabled: Boolean(accountEmail) && needsSplits,
      queryKeyScope: ["mail-split-config", accountEmail],
    },
  );
  const updateSplitConfiguration = useActionMutation(
    "update-mail-split-config",
    { method: "PUT" },
  );

  useEffect(() => {
    if (!clearedKey) return;
    const entry = page.groups
      .flatMap((group) => group.settings)
      .find(
        (candidate): candidate is EditableSetting =>
          candidate.kind === "number" && candidate.key === clearedKey,
      );
    const control = entry
      ? document.getElementById(`mail-setting-control-${entry.id}`)
      : null;
    if (!entry || !control) return;
    const reset = () => {
      setClearedKey(null);
      if (entry.min !== undefined)
        saveMailSetting(entry.key, entry.min as never);
    };
    control.addEventListener("blur", reset, { once: true });
    return () => control.removeEventListener("blur", reset);
  }, [clearedKey, page]);

  const ctx: RowContext = {
    page,
    t,
    accountEmail,
    eligibleCalendars,
    onEnableCalendar,
    enableCalendarLabel,
  };

  const commit = (key: MailSettingKey, value: MailSettings[MailSettingKey]) => {
    const previous = settings[key];
    try {
      saveMailSetting(key, value as never);
    } catch {
      throw new Error(translate(t, "save-error", COPY.saveError));
    }
    if (key === "quickTipsEnabled") {
      return quickTipsUpdate.mutateAsync({ enabled: value === true }).then(
        () => undefined,
        (error: unknown) => {
          try {
            saveMailSetting(key, previous as never);
          } catch (rollbackError) {
            console.error(
              "mail-2: could not restore quickTipsEnabled after a failed update",
              rollbackError,
            );
          }
          throw new Error(quickTipsUpdateErrorMessage(error, t));
        },
      );
    }
  };

  const commitHiddenSplits = (next: string[]) => {
    const configuration = splitConfigurationQuery.data;
    void commit("hideEmptySplits", [...next]);
    if (!configuration || !accountEmail) return;
    void updateSplitConfiguration
      .mutateAsync({
        accountEmail,
        expectedRevision: configuration.settings.revision,
        settings: splitSettingsWithHiddenWhenEmpty(
          configuration.settings,
          next,
        ),
      })
      .catch((error: unknown) => {
        console.error(
          "mail-2: could not mirror Hide Empty Split Inboxes to the split configuration",
          error,
        );
      });
  };

  const legacySlots = useMemo(
    () => new Map<string, ComponentType<{ tags: Record<string, string> }>>(),
    [t],
  );
  const legacyRow = (entry: Setting, label: string): SettingsRowDefinition => {
    const id = rowId(ctx.page.id, entry.id);
    let Slot = legacySlots.get(`${entry.id}:${accountEmail}`);
    if (!Slot) {
      Slot = ({ tags }) => (
        <LegacyEntrySlot tags={tags}>
          <SettingControl accountEmail={accountEmail} entry={entry} t={t} />
        </LegacyEntrySlot>
      );
      legacySlots.set(`${entry.id}:${accountEmail}`, Slot);
    }
    return {
      id,
      kind: "custom",
      label,
      component: Slot,
      reason:
        "Hosts the reference control: validated add-and-remove list, or a server-backed form with its own loading state.",
    };
  };

  const dialogBodies = useMemo(
    () =>
      new Map<
        string,
        ComponentType<{ close: () => void; tags: Record<string, string> }>
      >(),
    [t],
  );
  const dialogBody = (
    name: "signature" | "achievements",
  ): ComponentType<{ close: () => void; tags: Record<string, string> }> => {
    const key = `${name}:${accountEmail}`;
    let Body = dialogBodies.get(key);
    if (!Body) {
      Body =
        name === "signature"
          ? ({ close }) => (
              <SignaturePreferencesDialog
                accountEmail={accountEmail}
                onClose={close}
                t={t}
              />
            )
          : ({ close }) => (
              <AchievementsDialogBody
                accountEmail={accountEmail}
                close={close}
                t={t}
              />
            );
      dialogBodies.set(key, Body);
    }
    return Body;
  };

  function rowsFor(entry: Setting): SettingsRowDefinition[] {
    const id = rowId(page.id, entry.id);
    const anchor = `mail-setting-${entry.id}`;
    const label = settingLabel(t, entry);
    const open = translate(t, "open", "Open");

    if (entry.kind === "link") {
      return [
        {
          id,
          kind: "link",
          label,
          href: entry.href,
          external: true,
          linkLabel: open,
          dom: { controlId: anchor },
        },
      ];
    }
    if (entry.kind === "navigate") {
      return [
        {
          id,
          kind: "link",
          label,
          href: settingsNavigateHref(entry.target, entry.sub, location.search),
          linkLabel: open,
          dom: { controlId: anchor },
        },
      ];
    }
    if (entry.kind === "unavailable") {
      return [
        {
          id,
          kind: "info",
          label,
          dom: { anchorId: anchor },
          value:
            entry.reason === "workspace"
              ? t(
                  /* i18n-key-ignore */
                  "settingsShell.integrationDetail.callout.unavailable" /* i18n-key-ignore */,
                )
              : translate(
                  t,
                  `unavailable.${entry.reason}`,
                  COPY.unavailable[entry.reason],
                ),
        },
      ];
    }
    if (entry.kind === "action") {
      if (entry.id === "add-accounts") {
        return [
          {
            id,
            kind: "link",
            label,
            href: MAIL_ADD_ACCOUNTS_PATH,
            linkLabel: open,
            dom: { controlId: anchor },
          },
        ];
      }
      if (entry.id === "achievements") {
        return [
          {
            id,
            kind: "action",
            label,
            dom: { anchorId: anchor },
            action: {
              id: "open",
              label: open,
              trigger: {
                kind: "dialog",
                title: label,
                chrome: "body",
                body: dialogBody("achievements"),
              },
            },
          },
        ];
      }
      if (entry.id === "signature-text") {
        return [
          {
            id,
            kind: "action",
            label,
            dom: { anchorId: anchor },
            action: {
              id: "open",
              label: open,
              trigger: {
                kind: "dialog",
                title: label,
                chrome: "body",
                body: dialogBody("signature"),
              },
            },
          },
        ];
      }
      if (entry.id === "out-of-office") return [legacyRow(entry, label)];
      const isZero = entry.id === "get-me-to-zero";
      return [
        {
          id,
          kind: "action",
          label,
          labelHidden: true,
          dom: { anchorId: anchor },
          description: isZero
            ? translate(
                t,
                "get-me-to-zero-copy",
                "Clear older mail from your inbox by moving it to Done.",
              )
            : translate(
                t,
                "bulk-actions-copy",
                "Review the inbox cleanups you ran in the last 7 days and undo one.",
              ),
          action: {
            id: "open",
            label: translate(
              t,
              isZero ? "get-me-to-zero" : "bulk-actions",
              isZero ? "Clear Out My Inbox" : "Bulk Actions",
            ),
            trigger: {
              kind: "navigate",
              href: isZero ? "?getMeToZero=1" : "?bulkActions=1",
            },
          },
        },
      ];
    }

    if (entry.requires && !settings[entry.requires]) {
      return [
        {
          id,
          kind: "info",
          label,
          dom: { anchorId: anchor },
          value: translate(
            t,
            "unavailable.read-statuses",
            COPY.unavailable["read-statuses"],
          ),
        },
      ];
    }
    const value = settings[entry.key];
    const hasUnknownChoice =
      (entry.kind === "toggle" || entry.kind === "radio") && value === null;
    const unknown = hasUnknownChoice
      ? {
          status: {
            tone: "neutral" as const,
            message: translate(t, "unknown-default", COPY.unknownDefault),
          },
        }
      : {};
    const description: ReactNode =
      entry.description && entry.footer ? (
        <>
          {entry.description}
          <span className="block" data-mail-setting-footer>
            {entry.footer}
          </span>
        </>
      ) : entry.footer ? (
        <span data-mail-setting-footer>{entry.footer}</span>
      ) : (
        entry.description
      );
    const base = {
      id,
      label,
      dom: { anchorId: anchor },
      ...(description ? { description } : {}),
      ...(entry.ariaLabel ? { controlLabel: entry.ariaLabel } : {}),
      ...unknown,
    };

    switch (entry.kind) {
      case "toggle":
        return [
          {
            ...base,
            kind: "toggle",
            binding: {
              value: value === true,
              set: (next) => commit(entry.key, next),
            },
          },
        ];
      case "radio":
        return [
          {
            ...base,
            kind: "radio",
            binding: {
              value: value === null ? null : String(value),
              set: (next) =>
                commit(
                  entry.key,
                  entry.optionValueType === "number" ? Number(next) : next,
                ),
            },
            options: (entry.options ?? []).map((option) => ({
              value: option.value,
              label: translate(
                t,
                `option.${entry.id}.${option.translationId ?? option.value}`,
                option.label,
              ),
              ...(option.disabled ? { disabled: true } : {}),
              controlId: `mail-setting-option-${entry.id}-${option.value}`,
            })),
          },
        ];
      case "number":
        return [
          {
            ...base,
            kind: "number",
            dom: {
              anchorId: anchor,
              controlId: `mail-setting-control-${entry.id}`,
            },
            ...(entry.min !== undefined ? { min: entry.min } : {}),
            ...(entry.max !== undefined ? { max: entry.max } : {}),
            binding: {
              value: clearedKey === entry.key ? null : (value as number),
              set: (next) => {
                if (next === null) {
                  setClearedKey(entry.key);
                  return;
                }
                setClearedKey(null);
                if (Number.isFinite(next)) commit(entry.key, next);
              },
            },
          },
        ];
      case "time":
      case "text":
        return [
          {
            ...base,
            kind: entry.kind,
            binding: {
              value: value as string,
              set: (next) => {
                if (next === "") return new Promise<void>(() => {});
                commit(entry.key, next);
              },
            },
          },
        ];
      case "textarea":
        return [
          {
            ...base,
            kind: "textarea",
            binding: {
              value: value as string,
              set: (next) => commit(entry.key, next),
            },
          },
        ];
      case "multi-toggle": {
        const values = value as string[];
        return [
          {
            ...base,
            kind: "checkbox-group",
            binding: {
              value: values,
              set: (next) => commit(entry.key, [...next]),
            },
            options: (entry.options ?? []).map((option) => ({
              value: option.value,
              label: translate(
                t,
                `option.${entry.id}.${option.translationId ?? option.value}`,
                option.label,
              ),
              ...(option.disabled ? { disabled: true } : {}),
              controlId: `mail-setting-option-${entry.id}-${option.value}`,
            })),
          },
        ];
      }
      case "calendar-toggle-list": {
        const values = value as Record<string, boolean>;
        if (eligibleCalendars.length === 0) {
          const unavailable = !onEnableCalendar;
          return [
            {
              id,
              kind: "action",
              label,
              dom: { anchorId: anchor },
              description: translate(
                t,
                "calendarNotificationEmptySuffix",
                "to receive notifications",
              ),
              ...(unavailable
                ? {
                    condition: {
                      disabledReason: t(
                        /* i18n-key-ignore */
                        "settingsShell.integrationDetail.callout.unavailable",
                      ),
                    },
                  }
                : {}),
              action: {
                id: "enable-calendar",
                label: enableCalendarLabel ?? t("mail.calendar.calendar"),
                intent: "primary",
                condition: { disabled: unavailable },
                trigger: { kind: "invoke", run: () => onEnableCalendar?.() },
              },
            },
          ];
        }
        return [
          {
            ...base,
            kind: "checkbox-group",
            binding: {
              value: eligibleCalendars
                .filter((calendar) => values[calendar.id] === true)
                .map((calendar) => calendar.id),
              set: (next) =>
                commit(entry.key, {
                  ...values,
                  ...Object.fromEntries(
                    eligibleCalendars.map((calendar) => [
                      calendar.id,
                      next.includes(calendar.id),
                    ]),
                  ),
                }),
            },
            options: eligibleCalendars.map((calendar) => ({
              value: calendar.id,
              label: translate(
                t,
                `option.${entry.id}.${calendar.id}`,
                calendar.label,
              ),
              controlId: `mail-setting-option-${entry.id}-${calendar.id}`,
            })),
          },
        ];
      }
      case "split-selection": {
        const configuration = splitConfigurationQuery.data;
        const hiddenByConfiguration = (configuration?.settings.splits ?? [])
          .filter((split) => split.hideWhenEmpty)
          .map((split) => split.externalId);
        const selected = [
          ...new Set([...settings.hideEmptySplits, ...hiddenByConfiguration]),
        ];
        const eligibleSplits = hideEmptySplitChoices(
          INBOX_SPLITS,
          configuration,
        );
        const allSelected = selected.length === eligibleSplits.length;
        return [
          {
            ...base,
            kind: "checkbox-group",
            description:
              eligibleSplits.length === 0
                ? translate(
                    t,
                    "empty-state",
                    "There aren’t any active Split Inboxes to hide yet.",
                  )
                : translate(
                    t,
                    "subheader",
                    "Pick the Split Inboxes to hide when they’re empty.",
                  ),
            binding: {
              value: selected,
              set: (next) => commitHiddenSplits([...next]),
            },
            options: eligibleSplits.map((split) => ({
              value: split.id,
              label: translate(
                t,
                `option.${entry.id}.${split.id}`,
                localizedSplitName(split, t),
              ),
              controlId: `mail-setting-option-${entry.id}-${split.id}`,
            })),
          },
          {
            id: rowId(page.id, `${entry.id}-bulk-toggle`),
            kind: "action",
            label: translate(
              t,
              allSelected ? "unselect-all" : "select-all",
              allSelected ? COPY.unselectAll : COPY.selectAll,
            ),
            labelHidden: true,
            action: {
              id: "toggle-all",
              label: translate(
                t,
                allSelected ? "unselect-all" : "select-all",
                allSelected ? COPY.unselectAll : COPY.selectAll,
              ),
              trigger: {
                kind: "invoke",
                run: () =>
                  commitHiddenSplits(
                    allSelected ? [] : eligibleSplits.map((split) => split.id),
                  ),
              },
            },
          },
        ];
      }
      case "blocked-senders":
      case "list":
        return [legacyRow(entry, label)];
    }
  }

  const sections: SettingsSectionDefinition[] = page.groups
    .filter(
      (group) =>
        page.id !== "sales" || salesPackEnabled || group.id === "sales-pack",
    )
    .map((group) => ({
      id: group.id,
      headingId: `mail-settings-${page.id}-${group.id}`,
      label: translate(t, `group.${group.id}`, group.title),
      rows: group.settings
        .filter(
          (entry) =>
            entry.id !== "calendar-notification-lead-time" ||
            eligibleCalendars.length > 0,
        )
        .flatMap(rowsFor),
    }))
    .filter((section) => section.rows.length > 0);

  return (
    <div className="space-y-6">
      {leading}
      {sections.length ? <AppSettingsSections sections={sections} /> : null}
    </div>
  );
}

function ShortcutRows({
  group,
  tags,
}: {
  group: KeyboardHelpDisplayGroup;
  tags: Record<string, string>;
}) {
  const root = useMailHouseRoot("settings");
  return (
    <div {...tags} {...root} className="mail-house-shortcuts">
      {group.rows.map((row) => (
        <div
          className="mail-shortcuts-help-shortcut-row mail-house-shortcut"
          id={`mail-setting-keyboard-${row.id}`}
          key={row.id}
        >
          <span className="mail-house-shortcut__label">{row.label}</span>
          <div
            aria-label={row.keys.join(" ")}
            className="mail-house-shortcut__keys"
          >
            {row.keys.map((key, index) => (
              <kbd key={`${row.id}-${index}`}>{key}</kbd>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function MailHouseKeyboardHelpSettings({
  groups,
}: {
  groups: readonly KeyboardHelpDisplayGroup[];
}) {
  const sections = useMemo<SettingsSectionDefinition[]>(
    () =>
      groups.map((group) => ({
        id: group.id,
        headingId: `mail-settings-keyboard-${group.id}`,
        label: group.label,
        rows: [
          {
            id: rowId("keyboard", group.id),
            kind: "custom",
            label: group.label,
            component: ({ tags }) => <ShortcutRows group={group} tags={tags} />,
            reason:
              "Read-only list of shortcuts with key caps; the schema has no key-cap row.",
          },
        ],
      })),
    [groups],
  );
  return <AppSettingsSections sections={sections} />;
}
