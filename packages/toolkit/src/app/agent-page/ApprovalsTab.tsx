import { agentNativePath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import { Switch } from "@agent-native/toolkit/ui/switch";
import { useEffect, useId, useState, type ReactNode } from "react";

import { SettingsGroup, SettingsRow } from "../settings/SettingsRow.js";

const NO_APPROVALS_KEY = "no-approvals";
const ASK_BEFORE_ROW_CHANGES_KEY = "ask-before-reversible-writes";
const ASK_BEFORE_ROW_CHANGES_CAPABILITY =
  "x-agent-native-ask-before-row-changes";

function settingPath(key: string): string {
  return agentNativePath(`/_agent-native/settings/${key}`);
}

export async function fetchEnabledSetting(
  key: string,
): Promise<boolean | null> {
  const response = await fetch(settingPath(key), { credentials: "include" });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Could not load the ${key} setting.`);
  const body = (await response.json()) as { enabled?: unknown };
  if (typeof body.enabled !== "boolean") {
    throw new Error(`The ${key} setting is not a boolean.`);
  }
  return body.enabled;
}

export async function saveEnabledSetting(
  key: string,
  enabled: boolean,
): Promise<void> {
  const response = await fetch(settingPath(key), {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enabled }),
  });
  if (!response.ok) throw new Error(`Could not save the ${key} setting.`);
}

export async function fetchAskBeforeRowChangesAvailable(): Promise<boolean> {
  const response = await fetch(
    agentNativePath("/_agent-native/agent-chat/capabilities"),
    { credentials: "include" },
  );
  if (!response.ok) return false;
  const body = (await response.json()) as Record<string, unknown>;
  return body[ASK_BEFORE_ROW_CHANGES_CAPABILITY] === true;
}

function useAskBeforeRowChangesAvailable(): boolean {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let live = true;
    fetchAskBeforeRowChangesAvailable()
      .then((value) => live && setAvailable(value))
      .catch(() => live && setAvailable(false));
    return () => {
      live = false;
    };
  }, []);

  return available;
}

interface EnabledSetting {
  enabled: boolean | null;
  failed: boolean;
  toggle: (next: boolean) => void;
}

function useEnabledSetting(key: string): EnabledSetting {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetchEnabledSetting(key)
      .then((value) => live && setEnabled(value ?? false))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [key]);

  const toggle = (next: boolean) => {
    const previous = enabled;
    setEnabled(next);
    setFailed(false);
    saveEnabledSetting(key, next).catch(() => {
      setEnabled(previous);
      setFailed(true);
    });
  };

  return { enabled, failed, toggle };
}

function ApprovalSwitchRow({
  id,
  label,
  description,
  setting,
  overridden = false,
}: {
  id: string;
  label: string;
  description?: ReactNode;
  setting: EnabledSetting;
  overridden?: boolean;
}) {
  const descriptionId = useId();
  return (
    <SettingsRow
      id={id}
      label={label}
      description={
        description ? <span id={descriptionId}>{description}</span> : null
      }
      control={
        <Switch
          checked={setting.enabled === true}
          disabled={(setting.enabled === null && !setting.failed) || overridden}
          onCheckedChange={setting.toggle}
          aria-label={label}
          aria-describedby={description ? descriptionId : undefined}
          aria-invalid={setting.failed}
        />
      }
    />
  );
}

export function ApprovalsSettingsGroup({
  className = "",
}: {
  className?: string;
}) {
  const t = useT();
  const noApprovals = useEnabledSetting(NO_APPROVALS_KEY);
  const askBeforeRowChanges = useEnabledSetting(ASK_BEFORE_ROW_CHANGES_KEY);
  const rowChangesAvailable = useAskBeforeRowChangesAvailable();
  const overridden = noApprovals.enabled === true;
  const showRowChanges =
    rowChangesAvailable ||
    askBeforeRowChanges.enabled === true ||
    askBeforeRowChanges.failed;

  return (
    <SettingsGroup className={className}>
      <ApprovalSwitchRow
        id="no-approvals"
        label={t("agentChat.approvalsTab.noApprovals")}
        setting={noApprovals}
      />
      {showRowChanges ? (
        <ApprovalSwitchRow
          id="ask-before-row-changes"
          label={t("agentChat.approvalsTab.askBeforeRowChanges")}
          description={
            <>
              <span className="block">
                {t("agentChat.approvalsTab.askBeforeRowChangesDescription")}
              </span>
              {overridden ? (
                <span className="block">
                  {t("agentChat.approvalsTab.askBeforeRowChangesOverridden")}
                </span>
              ) : null}
            </>
          }
          setting={askBeforeRowChanges}
          overridden={overridden}
        />
      ) : null}
    </SettingsGroup>
  );
}

export function ApprovalsTab() {
  return <ApprovalsSettingsGroup className="mx-auto w-full max-w-5xl" />;
}
