import { agentNativePath } from "@agent-native/core/client/api-path";
import { callAction, useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { Badge } from "@agent-native/toolkit/ui/badge";
import { Button } from "@agent-native/toolkit/ui/button";
import { Switch } from "@agent-native/toolkit/ui/switch";
import {
  useIsMutating,
  useMutation,
  useMutationState,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useId, useState, type ReactNode } from "react";

import { SettingsGroup, SettingsRow } from "../settings/SettingsRow.js";

const NO_APPROVALS_KEY = "no-approvals";
const ASK_BEFORE_ROW_CHANGES_KEY = "ask-before-reversible-writes";
const ASK_BEFORE_ROW_CHANGES_CAPABILITY =
  "x-agent-native-ask-before-row-changes";
const LIST_ACTION = "list-tool-approval-policies";
const LIST_QUERY_KEY = ["action", LIST_ACTION, {}] as const;
const SAVE_KEY = ["approvals-save"] as const;
const NO_APPROVALS_SAVE_KEY = [...SAVE_KEY, "no-approvals"] as const;
const CHOICE_SAVE_KEY = [...SAVE_KEY, "choice"] as const;

/** One row of `list-tool-approval-policies`. */
export interface ApprovalActionRow {
  toolName: string;
  title: string;
  description?: string;
  asks: "always" | "some-calls";
  locked: boolean;
  choice: "ask" | "dont-ask";
}

/** What `list-tool-approval-policies` returns. */
export interface ApprovalActionList {
  noApprovals: boolean;
  actions: ApprovalActionRow[];
}

interface ChoiceSave {
  toolName: string;
  ask: boolean;
}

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

function withChoice(
  list: ApprovalActionList,
  toolName: string,
  choice: ApprovalActionRow["choice"],
): ApprovalActionList {
  return {
    ...list,
    actions: list.actions.map((row) =>
      row.toolName === toolName ? { ...row, choice } : row,
    ),
  };
}

function savingToolName(variables: unknown): string | null {
  return typeof variables === "object" &&
    variables !== null &&
    "toolName" in variables &&
    typeof variables.toolName === "string"
    ? variables.toolName
    : null;
}

function ActionRow({
  row,
  noApprovals,
  saving,
  failed,
  onChoose,
}: {
  row: ApprovalActionRow;
  noApprovals: boolean;
  saving: boolean;
  failed: boolean;
  onChoose: (row: ApprovalActionRow, ask: boolean) => void;
}) {
  const t = useT();
  const asks = row.locked || (!noApprovals && row.choice === "ask");
  const note = failed ? (
    <span role="alert" className="block text-destructive">
      {t("agentChat.approvals.saveError")}
    </span>
  ) : row.locked ? (
    <span className="block">{t("agentChat.approvals.lockedReason")}</span>
  ) : noApprovals ? (
    <span className="block">
      {t("agentChat.approvals.coveredByNoApprovals")}
    </span>
  ) : null;
  const status =
    row.locked || row.asks === "some-calls" ? (
      <span className="flex flex-wrap gap-1">
        {row.locked ? (
          <Badge variant="outline">{t("agentChat.approvals.locked")}</Badge>
        ) : null}
        {row.asks === "some-calls" ? (
          <Badge variant="outline">{t("agentChat.approvals.someCalls")}</Badge>
        ) : null}
      </span>
    ) : null;
  return (
    <SettingsRow
      id={`approval-${row.toolName}`}
      label={row.title}
      status={status}
      description={
        row.description || note ? (
          <>
            {row.description ? (
              <span className="block">{row.description}</span>
            ) : null}
            {note}
          </>
        ) : undefined
      }
      control={
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {asks
              ? t("agentChat.approvals.ask")
              : t("agentChat.approvals.dontAsk")}
          </span>
          <Switch
            checked={asks}
            onCheckedChange={(next) => onChoose(row, next)}
            disabled={row.locked || noApprovals || saving}
            aria-label={t("agentChat.approvals.askLabel", {
              action: row.title,
            })}
          />
        </div>
      }
    />
  );
}

export function ApprovalsTab() {
  const t = useT();
  const queryClient = useQueryClient();
  const list = useActionQuery<ApprovalActionList>(
    LIST_ACTION,
    {},
    { uiOnly: true },
  );
  const [failedTool, setFailedTool] = useState<string | null>(null);
  const askBeforeRowChanges = useEnabledSetting(ASK_BEFORE_ROW_CHANGES_KEY);
  const rowChangesAvailable = useAskBeforeRowChangesAvailable();

  const showSaving = async (
    apply: (current: ApprovalActionList) => ApprovalActionList,
  ) => {
    await queryClient.cancelQueries({ queryKey: LIST_QUERY_KEY });
    queryClient.setQueryData<ApprovalActionList>(LIST_QUERY_KEY, (current) =>
      current ? apply(current) : current,
    );
  };
  const rereadAfterLastSave = () => {
    if (queryClient.isMutating({ mutationKey: SAVE_KEY }) === 1) {
      void queryClient.invalidateQueries({ queryKey: LIST_QUERY_KEY });
    }
  };

  const noApprovalsSave = useMutation({
    mutationKey: NO_APPROVALS_SAVE_KEY,
    mutationFn: (next: boolean) => saveEnabledSetting(NO_APPROVALS_KEY, next),
    onMutate: async (next: boolean) => {
      const previous =
        queryClient.getQueryData<ApprovalActionList>(
          LIST_QUERY_KEY,
        )?.noApprovals;
      await showSaving((current) => ({ ...current, noApprovals: next }));
      return { previous };
    },
    onError: (_error, _next, context) => {
      const previous = context?.previous;
      if (previous === undefined) return;
      queryClient.setQueryData<ApprovalActionList>(LIST_QUERY_KEY, (current) =>
        current ? { ...current, noApprovals: previous } : current,
      );
    },
    onSettled: rereadAfterLastSave,
  });

  const choiceSave = useMutation({
    mutationKey: CHOICE_SAVE_KEY,
    mutationFn: ({ toolName, ask }: ChoiceSave) =>
      callAction("set-tool-approval-policy", { toolName, enabled: !ask }),
    onMutate: async ({ toolName, ask }: ChoiceSave) => {
      setFailedTool(null);
      const previous = queryClient
        .getQueryData<ApprovalActionList>(LIST_QUERY_KEY)
        ?.actions.find((row) => row.toolName === toolName)?.choice;
      await showSaving((current) =>
        withChoice(current, toolName, ask ? "ask" : "dont-ask"),
      );
      return { previous };
    },
    onError: (_error, { toolName }, context) => {
      const previous = context?.previous;
      if (previous) {
        queryClient.setQueryData<ApprovalActionList>(
          LIST_QUERY_KEY,
          (current) =>
            current ? withChoice(current, toolName, previous) : current,
        );
      }
      setFailedTool(toolName);
    },
    onSettled: rereadAfterLastSave,
  });

  const savingNoApprovals =
    useIsMutating({ mutationKey: NO_APPROVALS_SAVE_KEY }) > 0;
  const savingTools = new Set(
    useMutationState({
      filters: { mutationKey: CHOICE_SAVE_KEY, status: "pending" },
      select: (mutation) => savingToolName(mutation.state.variables),
    }),
  );

  const noApprovalsOn = list.data?.noApprovals ?? false;
  const showRowChanges =
    rowChangesAvailable ||
    askBeforeRowChanges.enabled === true ||
    askBeforeRowChanges.failed;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <SettingsGroup>
        <SettingsRow
          id="no-approvals"
          label={t("agentChat.approvals.noApprovals")}
          description={
            <>
              <span className="block">
                {t("agentChat.approvals.noApprovalsDescription")}
              </span>
              {noApprovalsSave.isError ? (
                <span role="alert" className="block text-destructive">
                  {t("agentChat.approvals.saveError")}
                </span>
              ) : null}
            </>
          }
          control={
            <Switch
              checked={noApprovalsOn}
              onCheckedChange={(next) => noApprovalsSave.mutate(next)}
              disabled={!list.data || savingNoApprovals}
              aria-label={t("agentChat.approvals.noApprovals")}
            />
          }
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
                {noApprovalsOn ? (
                  <span className="block">
                    {t("agentChat.approvalsTab.askBeforeRowChangesOverridden")}
                  </span>
                ) : null}
              </>
            }
            setting={askBeforeRowChanges}
            overridden={noApprovalsOn}
          />
        ) : null}
      </SettingsGroup>
      <SettingsGroup
        title={t("agentChat.approvals.actionsTitle")}
        description={t("agentChat.approvals.actionsDescription")}
      >
        {list.isError && !list.data ? (
          <SettingsRow
            label={t("agentChat.approvals.loadError")}
            control={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void list.refetch()}
              >
                {t("agentChat.approvals.retry")}
              </Button>
            }
          />
        ) : list.data?.actions.length === 0 ? (
          <SettingsRow label={t("agentChat.approvals.empty")} />
        ) : (
          list.data?.actions.map((row) => (
            <ActionRow
              key={row.toolName}
              row={row}
              noApprovals={noApprovalsOn}
              saving={savingTools.has(row.toolName) || savingNoApprovals}
              failed={failedTool === row.toolName}
              onChoose={(target, ask) =>
                choiceSave.mutate({ toolName: target.toolName, ask })
              }
            />
          ))
        )}
      </SettingsGroup>
    </div>
  );
}
