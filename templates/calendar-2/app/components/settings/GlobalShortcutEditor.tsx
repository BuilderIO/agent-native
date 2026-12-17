import { useT } from "@agent-native/core/client/i18n";
import { useState } from "react";
import type { KeyboardEvent } from "react";

import { Button } from "@/components/house/forms";

import {
  formatCalendarGlobalShortcut,
  getDefaultCalendarGlobalShortcuts,
  validateCalendarGlobalShortcut,
} from "./settings-behavior";
import type {
  CalendarGlobalShortcutAction,
  CalendarGlobalShortcuts,
  CalendarReservedShortcutAction,
  CalendarShortcutKeyInput,
  CalendarShortcutPlatform,
} from "./settings-behavior";

type GlobalShortcutEditorProps = {
  action: CalendarGlobalShortcutAction;
  featureEnabled?: boolean;
  label: string;
  platform: CalendarShortcutPlatform;
  shortcuts?: Partial<CalendarGlobalShortcuts>;
  /** Reserved-action descriptions, so a collision error can name the action. */
  reservedShortcutLabels?: Partial<
    Record<CalendarReservedShortcutAction, string>
  >;
  onShortcutChange?: (
    platform: CalendarShortcutPlatform,
    action: CalendarGlobalShortcutAction,
    shortcut: string | null,
  ) => void | Promise<void>;
};

export function GlobalShortcutEditor({
  action,
  featureEnabled = true,
  label,
  platform,
  shortcuts,
  reservedShortcutLabels,
  onShortcutChange,
}: GlobalShortcutEditorProps) {
  const t = useT();
  const defaults = getDefaultCalendarGlobalShortcuts(platform);
  const value =
    shortcuts?.[action] === undefined
      ? defaults[action]
      : (shortcuts[action] ?? null);
  const otherAction =
    action === "toggle-menu-bar-calendar"
      ? "join-upcoming-meeting"
      : "toggle-menu-bar-calendar";
  const otherValue =
    shortcuts?.[otherAction] === undefined
      ? defaults[otherAction]
      : (shortcuts[otherAction] ?? null);
  const available = featureEnabled && onShortcutChange !== undefined;
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (shortcut: string | null) => {
    if (!onShortcutChange) return;
    setError(null);
    try {
      const result = onShortcutChange(platform, action, shortcut);
      if (result && typeof result.then === "function") {
        void result.catch(() =>
          setError(
            t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.shortcutSaveFailed", {
              defaultValue: "The shortcut could not be saved.",
            }),
          ),
        );
      }
    } catch {
      setError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.shortcutSaveFailed", {
          defaultValue: "The shortcut could not be saved.",
        }),
      );
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!recording) return;
    if (event.key === "Tab") {
      setRecording(false);
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Escape") {
      setRecording(false);
      setError(null);
      event.currentTarget.blur();
      return;
    }

    const input: CalendarShortcutKeyInput = {
      key: event.key,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
    };
    const validation = validateCalendarGlobalShortcut(
      input,
      platform,
      otherValue,
    );
    if (!validation) return;
    if (!validation.valid) {
      setRecording(false);
      if (validation.reason === "reserved") {
        // The error names the conflicting action, formatted as "<shortcut> is already used:
        // <description>".
        setError(
          t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.reservedShortcutErrorMessage", {
            shortcut: formatCalendarGlobalShortcut(validation.chord, platform),
            shortcutDescription:
              reservedShortcutLabels?.[validation.reservedAction] ??
              validation.reservedAction,
          }),
        );
      } else {
        setError(
          validation.reason === "modifier-required"
            ? t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.shortcutModifierRequired", {
                defaultValue:
                  platform === "macos"
                    ? "Include Control, Option, or Command in the shortcut."
                    : "Include Control or Alt in the shortcut.",
              })
            : t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.shortcutDuplicate", {
                defaultValue: "That shortcut is already assigned.",
              }),
        );
      }
      event.currentTarget.blur();
      return;
    }

    setRecording(false);
    if (validation.chord === value) return;
    update(validation.chord);
  };

  return (
    <div
      className="calendar-settings-global-shortcut-row"
      data-global-shortcut-action={action}
      role="group"
      aria-label={label}
    >
      <span className="calendar-settings-global-shortcut-label">{label}</span>
      <div className="calendar-settings-global-shortcut-controls">
        <Button
          aria-label={t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.recordShortcutFor", {
            label,
            defaultValue: "Record shortcut for {{label}}",
          })}
          aria-pressed={recording}
          disabled={!available}
          onClick={() => {
            setError(null);
            setRecording(true);
          }}
          onKeyDown={onKeyDown}
          size="sm"
          type="button"
          variant="outline"
        >
          {recording
            ? t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.recordingShortcut", {
                defaultValue: "Type shortcut…",
              })
            : formatCalendarGlobalShortcut(value, platform)}
        </Button>
        <Button
          aria-label={t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.clearShortcutFor", {
            label,
            defaultValue: "Clear shortcut for {{label}}",
          })}
          disabled={!available || value === null}
          onClick={() => update(null)}
          size="sm"
          type="button"
          variant="ghost"
        >
          {t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.clearShortcut", {
            defaultValue: "Clear",
          })}
        </Button>
        <Button
          aria-label={t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.restoreShortcutFor", {
            label,
            defaultValue: "Restore default for {{label}}",
          })}
          disabled={!available || value === defaults[action]}
          onClick={() => {
            const restored = defaults[action];
            if (restored !== null && restored === otherValue) {
              setError(
                t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.shortcutDuplicate", {
                  defaultValue: "That shortcut is already assigned.",
                }),
              );
              return;
            }
            update(restored);
          }}
          size="sm"
          type="button"
          variant="ghost"
        >
          {t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.restoreShortcut", {
            defaultValue: "Restore default",
          })}
        </Button>
      </div>
      {!available ? (
        <span className="calendar-settings-unavailable-status">
          {onShortcutChange
            ? t(/* i18n-key-ignore */ "calendarStudio.settings.menuBar.shortcutRequiresMenuBar", {
                defaultValue: "Enable the menu bar calendar to use shortcuts.",
              })
            : t("calendarStudio.settings.desktopUnavailable", {
                defaultValue: "Unavailable in this browser",
              })}
        </span>
      ) : null}
      {error ? (
        <p className="calendar-settings-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
