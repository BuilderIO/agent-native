import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useOrgRole } from "@agent-native/core/client/org";
import { actionErrorMessage } from "@agent-native/core/client/use-action";
import {
  SettingsGroup,
  SettingsRow,
  type SettingsAppIntegration,
} from "@agent-native/toolkit/app/settings";
import { saveApiKeyValue } from "@agent-native/toolkit/app/settings/api-keys/api-keys-client";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";

// Pure module (no server imports), so the client shares the server's checks.
import {
  DBT_SEMANTIC_LAYER_TOKEN_KEY,
  validateEnvironmentId,
  validateSemanticLayerBaseUrl,
} from "../../../server/lib/dbt-connection";

type Translate = ReturnType<typeof useT>;

export const DBT_INTEGRATION_ID = "dbt";
const DBT_NAME = "dbt Cloud";
// Placeholder only: a real host is never prefilled.
const DBT_SEMANTIC_LAYER_URL_PLACEHOLDER =
  "https://<your-host>.semantic-layer.<region>.dbt.com";
const FIELD_CLASS = "w-80 max-w-full";

interface DbtRepository {
  owner: string;
  repo: string;
}

interface DbtConnection {
  connected: boolean;
  connectionId: string | null;
  status:
    | "connected"
    | "checking"
    | "needs_reauth"
    | "error"
    | "disabled"
    | null;
  environmentId: string | null;
  semanticLayerBaseUrl: string | null;
  tokenConfigured: boolean;
  canManage: boolean;
  // Several granted rows make the top-level fields null, so the page must say so.
  connections: Array<{ id: string }>;
}

interface DbtConnectionFields {
  environmentId: string;
  semanticLayerBaseUrl: string;
}

function useDbtConnection() {
  return useActionQuery("get-dbt-connection", undefined, {
    retry: false,
    staleTime: 30_000,
  });
}

/** dbt Cloud's tile and page on Settings › Integrations. */
export function useDbtSettingsIntegration(): SettingsAppIntegration {
  const query = useDbtConnection();
  const connection = query.data as DbtConnection | undefined;
  // An unreadable lookup is unknown, not disconnected.
  const connected = connection ? connection.connected : null;
  return useMemo(
    () => ({
      id: DBT_INTEGRATION_ID,
      name: DBT_NAME,
      connected,
      keywords: "dbt semantic layer metrics models github repository",
      content: <DbtIntegrationSettings />,
    }),
    [connected],
  );
}

function DbtIntegrationSettings() {
  return (
    <>
      <DbtConnectionGroup />
      <DbtRepositoryGroup />
    </>
  );
}

function dbtStatusLabel(connection: DbtConnection, t: Translate): string {
  if (connection.connected) return t("dataStatus.connected");
  switch (connection.status) {
    case "needs_reauth":
      return t("dataStatus.needsReauth");
    case "error":
      return t("dataStatus.error");
    case "checking":
      return t("indexPanel.dbtChecking");
    case "disabled":
      return t("indexPanel.dbtDisabled");
    // A "connected" row whose token was removed is not connected.
    case "connected":
    case null:
      return t("dataStatus.notConnected");
  }
}

function ReadOnlyValue({ children }: { children: string }) {
  return <span className="block truncate text-sm">{children}</span>;
}

function DbtConnectionGroup() {
  const t = useT();
  const queryClient = useQueryClient();
  const { canManageOrg, isLoading } = useOrgRole();
  const query = useDbtConnection();
  const save = useActionMutation("save-dbt-connection");
  const connection = query.data as DbtConnection | undefined;
  // Keyed on the saved value so a save elsewhere does not drop this unsaved edit.
  const savedKey = JSON.stringify(connection);
  const [draft, setDraft] = useState<{
    basedOn: string;
    fields: DbtConnectionFields;
  } | null>(null);
  const [token, setToken] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const title = t("navigation.semanticLayer");

  if (isLoading || (!connection && !query.isError)) {
    return (
      <SettingsGroup title={title}>
        <Skeleton className="m-5 h-24" />
      </SettingsGroup>
    );
  }
  if (!connection) {
    return (
      <SettingsGroup title={title}>
        <p role="alert" className="px-5 py-4 text-sm text-destructive sm:px-6">
          {t("indexPanel.dbtReadFailed")}
        </p>
      </SettingsGroup>
    );
  }
  // Blank fields here would read as "not connected" and invite a save that the
  // action refuses. With several rows, show the reason and no form.
  if (connection.connections.length > 1) {
    return (
      <SettingsGroup title={title}>
        <p
          role="alert"
          className="px-5 py-4 text-sm text-muted-foreground sm:px-6"
        >
          {t("indexPanel.dbtSeveralConnections")}
        </p>
      </SettingsGroup>
    );
  }

  const saved: DbtConnectionFields = {
    environmentId: connection.environmentId ?? "",
    semanticLayerBaseUrl: connection.semanticLayerBaseUrl ?? "",
  };
  const statusRow = (
    <SettingsRow
      id="dbt-status"
      label={t("indexPanel.dbtStatus")}
      description={canManageOrg ? undefined : t("indexPanel.dbtAdminOnly")}
      control={<Badge variant="outline">{dbtStatusLabel(connection, t)}</Badge>}
    />
  );

  if (!canManageOrg) {
    return (
      <SettingsGroup title={title}>
        {statusRow}
        <SettingsRow
          id="dbt-environment-id"
          label={t("indexPanel.dbtEnvironmentId")}
          control={
            <ReadOnlyValue>
              {saved.environmentId || t("indexPanel.notSet")}
            </ReadOnlyValue>
          }
        />
        <SettingsRow
          id="dbt-semantic-layer-url"
          label={t("indexPanel.dbtSemanticLayerUrl")}
          control={
            <ReadOnlyValue>
              {saved.semanticLayerBaseUrl || t("indexPanel.notSet")}
            </ReadOnlyValue>
          }
        />
      </SettingsGroup>
    );
  }

  const shown = draft && draft.basedOn === savedKey ? draft.fields : saved;
  const update = (patch: Partial<DbtConnectionFields>) =>
    setDraft({
      basedOn: savedKey,
      fields: { ...shown, ...patch },
    });
  const busy = saving || save.isPending;
  const canSave =
    !busy &&
    shown.environmentId.trim() !== "" &&
    shown.semanticLayerBaseUrl.trim() !== "" &&
    (connection.tokenConfigured || token.trim() !== "");

  async function saveConnection() {
    setSaveError("");
    // Checked before the token write: saveApiKeyValue overwrites the stored
    // token, and a bad field would otherwise leave that new token in place.
    const environment = validateEnvironmentId(shown.environmentId);
    if (!environment.ok) {
      setSaveError(environment.message);
      return;
    }
    const baseUrl = validateSemanticLayerBaseUrl(shown.semanticLayerBaseUrl);
    if (!baseUrl.ok) {
      setSaveError(baseUrl.message);
      return;
    }
    setSaving(true);
    try {
      // The token goes to the secrets route, never through an action, so it
      // stays out of agent tool history. It must exist before the connection
      // is saved; save-dbt-connection rejects the save when it does not.
      const value = token.trim();
      if (value) {
        await saveApiKeyValue({
          name: DBT_SEMANTIC_LAYER_TOKEN_KEY,
          value,
          registered: true,
        });
      }
      await save.mutateAsync({
        environmentId: environment.value,
        semanticLayerBaseUrl: baseUrl.value,
      });
      setToken("");
      for (const name of [
        "get-dbt-connection",
        "get-brain-overview",
        "data-source-status",
      ]) {
        void queryClient.invalidateQueries({ queryKey: ["action", name] });
      }
    } catch (error) {
      setSaveError(
        actionErrorMessage(error) ??
          (error instanceof Error && error.message
            ? error.message
            : t("indexPanel.dbtSaveFailed")),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <SettingsGroup title={title}>
        {statusRow}
        <SettingsRow
          id="dbt-environment-id"
          label={t("indexPanel.dbtEnvironmentId")}
          control={
            <Input
              aria-label={t("indexPanel.dbtEnvironmentId")}
              inputMode="numeric"
              autoComplete="off"
              value={shown.environmentId}
              disabled={busy}
              placeholder={t("indexPanel.dbtEnvironmentPlaceholder")}
              onChange={(e) => update({ environmentId: e.target.value })}
              className={FIELD_CLASS}
            />
          }
        />
        <SettingsRow
          id="dbt-semantic-layer-url"
          label={t("indexPanel.dbtSemanticLayerUrl")}
          control={
            <Input
              aria-label={t("indexPanel.dbtSemanticLayerUrl")}
              type="url"
              autoComplete="off"
              value={shown.semanticLayerBaseUrl}
              disabled={busy}
              placeholder={DBT_SEMANTIC_LAYER_URL_PLACEHOLDER}
              onChange={(e) => update({ semanticLayerBaseUrl: e.target.value })}
              className={FIELD_CLASS}
            />
          }
        />
        <SettingsRow
          id="dbt-token"
          label={t("indexPanel.dbtToken")}
          control={
            <Input
              aria-label={t("indexPanel.dbtToken")}
              type="password"
              autoComplete="new-password"
              value={token}
              disabled={busy}
              placeholder={
                connection.tokenConfigured
                  ? t("indexPanel.dbtTokenStored")
                  : t("indexPanel.dbtTokenPlaceholder")
              }
              onChange={(e) => setToken(e.target.value)}
              className={FIELD_CLASS}
            />
          }
        />
      </SettingsGroup>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {saveError ? (
          <p role="alert" className="me-auto text-sm text-destructive">
            {saveError}
          </p>
        ) : null}
        <Button
          size="sm"
          disabled={!canSave}
          onClick={() => void saveConnection()}
        >
          {busy ? <Spinner className="size-4" /> : null}
          {busy ? t("indexPanel.saving") : t("indexPanel.dbtSave")}
        </Button>
      </div>
    </div>
  );
}

function DbtRepositoryGroup() {
  const t = useT();
  const queryClient = useQueryClient();
  const { canManageOrg } = useOrgRole();
  const query = useActionQuery("get-dbt-repository", undefined, {
    retry: false,
    staleTime: 30_000,
  });
  const save = useActionMutation("set-dbt-repository", {
    errorNotification: "caller",
  });
  const saved = query.data as DbtRepository | null | undefined;
  // Keyed on the saved value so a save elsewhere does not drop this unsaved edit.
  const savedKey = JSON.stringify(saved);
  const [draft, setDraft] = useState<{
    basedOn: string;
    repository: DbtRepository;
  } | null>(null);
  const title = t("indexPanel.dbtRepository");
  const ownerLabel = t("dataDictionary.owner");
  const repoLabel = t("indexPanel.repository");

  if (saved === undefined) {
    return (
      <SettingsGroup title={title}>
        {query.isError ? (
          <p
            role="alert"
            className="px-5 py-4 text-sm text-destructive sm:px-6"
          >
            {t("indexPanel.repositoryReadFailed")}
          </p>
        ) : (
          <Skeleton className="m-5 h-10" />
        )}
      </SettingsGroup>
    );
  }

  const shown: DbtRepository = (draft && draft.basedOn === savedKey
    ? draft.repository
    : null) ??
    saved ?? { owner: "", repo: "" };
  const update = (patch: Partial<DbtRepository>) =>
    setDraft({
      basedOn: savedKey,
      repository: { ...shown, ...patch },
    });

  if (!canManageOrg) {
    return (
      <SettingsGroup title={title}>
        <SettingsRow
          id="dbt-repository"
          label={repoLabel}
          control={
            <ReadOnlyValue>
              {shown.owner && shown.repo
                ? `${shown.owner}/${shown.repo}`
                : t("indexPanel.notSet")}
            </ReadOnlyValue>
          }
        />
      </SettingsGroup>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <SettingsGroup title={title}>
        <SettingsRow
          id="dbt-repository-owner"
          label={ownerLabel}
          control={
            <Input
              aria-label={ownerLabel}
              value={shown.owner}
              disabled={save.isPending}
              onChange={(e) => update({ owner: e.target.value })}
              className={FIELD_CLASS}
            />
          }
        />
        <SettingsRow
          id="dbt-repository"
          label={repoLabel}
          control={
            <Input
              aria-label={repoLabel}
              value={shown.repo}
              disabled={save.isPending}
              onChange={(e) => update({ repo: e.target.value })}
              className={FIELD_CLASS}
            />
          }
        />
      </SettingsGroup>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {save.isError ? (
          <p role="alert" className="me-auto text-sm text-destructive">
            {actionErrorMessage(save.error) ?? t("indexPanel.repositoryFailed")}
          </p>
        ) : null}
        <Button
          size="sm"
          disabled={save.isPending}
          onClick={() =>
            save.mutate(
              { owner: shown.owner.trim(), repo: shown.repo.trim() },
              {
                onSuccess: (next) => {
                  // Write the saved repository into the cache now so the
                  // previous value does not flash back during the refetch.
                  queryClient.setQueriesData<DbtRepository | null>(
                    { queryKey: ["action", "get-dbt-repository"] },
                    next as DbtRepository,
                  );
                  setDraft(null);
                },
              },
            )
          }
        >
          {save.isPending ? <Spinner className="size-4" /> : null}
          {t("indexPanel.saveRepository")}
        </Button>
      </div>
    </div>
  );
}
