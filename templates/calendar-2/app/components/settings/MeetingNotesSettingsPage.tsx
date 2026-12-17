import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";
import { useEffect, useState } from "react";

import { CalendarChoice } from "@/components/house/CalendarChoice";
import { Button, Switch } from "@/components/house/forms";

import {
  saveWorkspaceSettingOptimistically,
  type WorkspaceSettingValue,
} from "./settings-behavior";

export type MeetingNotesDatabaseOption = {
  id: string;
  label: string;
};

export type MeetingNotesWorkspaceSettings = {
  id: string;
  label: string;
  requiresLogin?: boolean;
  databases: MeetingNotesDatabaseOption[];
  defaultDatabaseId: string | null;
  autoShareWithParticipants: boolean;
};

export type MeetingNotesSettingsPageProps = {
  initialWorkspaceId?: string;
  workspaces: MeetingNotesWorkspaceSettings[];
  onDefaultDatabaseChange?: (
    workspaceId: string,
    databaseId: string | null,
  ) => Promise<void> | void;
  onAutoShareChange?: (
    workspaceId: string,
    enabled: boolean,
  ) => Promise<void> | void;
  onReconnectWorkspace?: (workspaceId: string) => Promise<void>;
  onDisconnectWorkspace?: (workspaceId: string) => Promise<void>;
  onDisconnectComplete?: (workspaceId: string) => void;
};

export function MeetingNotesSettingsPage({
  initialWorkspaceId,
  workspaces,
  onDefaultDatabaseChange,
  onAutoShareChange,
  onReconnectWorkspace,
  onDisconnectWorkspace,
  onDisconnectComplete,
}: MeetingNotesSettingsPageProps) {
  const t = useT();
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string | null>(
    initialWorkspaceId ?? null,
  );
  const [databaseOverride, setDatabaseOverride] =
    useState<WorkspaceSettingValue<string | null> | null>(null);
  const [autoShareOverride, setAutoShareOverride] =
    useState<WorkspaceSettingValue<boolean> | null>(null);
  const [pending, setPending] = useState<
    "database" | "sharing" | "reconnect" | "disconnect" | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  const workspace =
    workspaces.find((entry) => entry.id === selectedWorkspaceId) ??
    workspaces[0];
  const databaseId =
    databaseOverride && databaseOverride.workspaceId === workspace?.id
      ? databaseOverride.value
      : (workspace?.defaultDatabaseId ?? null);
  const autoShare =
    autoShareOverride && autoShareOverride.workspaceId === workspace?.id
      ? autoShareOverride.value
      : (workspace?.autoShareWithParticipants ?? false);
  const showDatabaseSetting =
    Boolean(onDefaultDatabaseChange) &&
    Boolean(workspace && (workspace.databases.length > 0 || databaseId));
  const showAutoShareSetting = Boolean(workspace && onAutoShareChange);
  const showWorkspaceActions = Boolean(
    workspace &&
    ((workspace.requiresLogin && onReconnectWorkspace) ||
      onDisconnectWorkspace),
  );

  useEffect(() => {
    setSelectedWorkspaceId(initialWorkspaceId ?? null);
  }, [initialWorkspaceId]);

  useEffect(() => {
    setDatabaseOverride(null);
    setAutoShareOverride(null);
    setError(null);
  }, [
    workspace?.id,
    workspace?.defaultDatabaseId,
    workspace?.autoShareWithParticipants,
  ]);

  const updateDefaultDatabase = async (nextId: string | null) => {
    if (!workspace || !onDefaultDatabaseChange || pending) return;
    const previousId = databaseId;
    setPending("database");
    setError(null);
    try {
      await saveWorkspaceSettingOptimistically({
        workspaceId: workspace.id,
        previousValue: previousId,
        nextValue: nextId,
        onValueChange: setDatabaseOverride,
        onSave: onDefaultDatabaseChange,
      });
    } catch {
      setError(t("calendarStudio.changeFailed"));
      sonnerToast.error(t("calendarStudio.changeFailed"));
    } finally {
      setPending(null);
    }
  };

  const updateAutoShare = async (enabled: boolean) => {
    if (!workspace || !onAutoShareChange || pending) return;
    const previousValue = autoShare;
    setPending("sharing");
    setError(null);
    try {
      await saveWorkspaceSettingOptimistically({
        workspaceId: workspace.id,
        previousValue,
        nextValue: enabled,
        onValueChange: setAutoShareOverride,
        onSave: onAutoShareChange,
      });
    } catch {
      setError(t("calendarStudio.changeFailed"));
      sonnerToast.error(t("calendarStudio.changeFailed"));
    } finally {
      setPending(null);
    }
  };

  const runWorkspaceAction = async (action: "reconnect" | "disconnect") => {
    if (!workspace || pending) return;
    const onAction =
      action === "reconnect" ? onReconnectWorkspace : onDisconnectWorkspace;
    if (!onAction) return;
    setPending(action);
    setError(null);
    try {
      await onAction(workspace.id);
      if (action === "disconnect") onDisconnectComplete?.(workspace.id);
    } catch {
      setError(
        t(/* i18n-key-ignore */ "calendarStudio.settings.workspaceActionError", {
          defaultValue: "Workspace could not be updated. Try again.",
        }),
      );
      sonnerToast.error(
        t(/* i18n-key-ignore */ "calendarStudio.settings.workspaceActionError", {
          defaultValue: "Workspace could not be updated. Try again.",
        }),
      );
    } finally {
      setPending(null);
    }
  };

  return (
    <div
      className="calendar-settings-page calendar-settings-meeting-notes-page"
      data-settings-page="meeting-notes"
    >
      {!workspace ||
      (!showDatabaseSetting &&
        !showAutoShareSetting &&
        !showWorkspaceActions) ? (
        <p className="calendar-settings-description" role="status">
          {t(/* i18n-key-ignore */ "calendarStudio.settings.meetingNotesUnavailable", {
            defaultValue: "Meeting notes settings are unavailable.",
          })}
        </p>
      ) : (
        <>
          {workspaces.length > 1 ? (
            <div className="calendar-settings-field">
              <label
                className="calendar-settings-field-label"
                htmlFor="calendar-settings-meeting-notes-workspace"
              >
                {t("calendarStudio.settings.workspaceTitle", {
                  defaultValue: "Workspace",
                })}
              </label>
              <CalendarChoice
                onValueChange={(value) => {
                  setSelectedWorkspaceId(value);
                  setDatabaseOverride(null);
                  setAutoShareOverride(null);
                  setError(null);
                }}
                value={workspace.id}
                label={t("calendarStudio.settings.workspaceTitle", {
                  defaultValue: "Workspace",
                })}
                className="calendar-settings-select"
                id="calendar-settings-meeting-notes-workspace"
                items={[
                  ...workspaces.map(({ id, label }) => ({ value: id, label })),
                ]}
              />
            </div>
          ) : null}

          {workspace.requiresLogin && onReconnectWorkspace ? (
            <div className="calendar-settings-field">
              <Button
                disabled={pending !== null}
                onClick={() => void runWorkspaceAction("reconnect")}
                size="sm"
                type="button"
                variant="outline"
              >
                {t(/* i18n-key-ignore */ "calendarStudio.settings.reconnectWorkspace", {
                  defaultValue: "Reconnect workspace",
                })}
              </Button>
            </div>
          ) : null}

          {showDatabaseSetting ? (
            <section className="calendar-settings-section">
              <div className="calendar-settings-field">
                <label
                  className="calendar-settings-field-label"
                  htmlFor="calendar-settings-meeting-notes-database"
                >
                  {t(/* i18n-key-ignore */ "calendarStudio.settings.defaultMeetingDatabase", {
                    defaultValue: "Default meeting database",
                  })}
                </label>
                <div className="calendar-settings-meeting-notes-database-row">
                  {workspace.databases.length > 0 ? (
                    <CalendarChoice
                      disabled={pending !== null}
                      onValueChange={(value) =>
                        void updateDefaultDatabase(value)
                      }
                      value={databaseId ?? ""}
                      label={t(/* i18n-key-ignore */ 
                        "calendarStudio.settings.defaultMeetingDatabase",
                        { defaultValue: "Default meeting database" },
                      )}
                      className="calendar-settings-select"
                      id="calendar-settings-meeting-notes-database"
                      placeholder={t(/* i18n-key-ignore */ "calendarStudio.chooseDatabase", {
                        defaultValue: "Choose a database",
                      })}
                      items={[
                        ...workspace.databases.map(({ id, label }) => ({
                          value: id,
                          label,
                        })),
                      ]}
                    />
                  ) : null}
                  {databaseId && onDefaultDatabaseChange ? (
                    <Button
                      disabled={pending !== null}
                      onClick={() => void updateDefaultDatabase(null)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {t(/* i18n-key-ignore */ "calendarStudio.remove", { defaultValue: "Remove" })}
                    </Button>
                  ) : null}
                </div>
              </div>
            </section>
          ) : null}

          {showAutoShareSetting ? (
            <section className="calendar-settings-section calendar-settings-section-last">
              <div className="calendar-settings-switch-row">
                <Switch
                  checked={autoShare}
                  disabled={pending !== null}
                  id="calendar-settings-meeting-notes-auto-share"
                  onCheckedChange={(checked) => void updateAutoShare(checked)}
                  size="sm"
                />
                <label htmlFor="calendar-settings-meeting-notes-auto-share">
                  {t(/* i18n-key-ignore */ "calendarStudio.settings.autoShareMeetingNotes", {
                    defaultValue: "Auto-share meeting notes with participants",
                  })}
                </label>
              </div>
            </section>
          ) : null}
          {onDisconnectWorkspace ? (
            <div className="calendar-settings-field">
              <Button
                disabled={pending !== null}
                onClick={() => void runWorkspaceAction("disconnect")}
                size="sm"
                type="button"
                variant="destructive"
              >
                {t(/* i18n-key-ignore */ "calendarStudio.settings.disconnectWorkspace", {
                  defaultValue: "Disconnect workspace",
                })}
              </Button>
            </div>
          ) : null}
        </>
      )}
      {error ? (
        <p aria-live="assertive" className="calendar-settings-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
