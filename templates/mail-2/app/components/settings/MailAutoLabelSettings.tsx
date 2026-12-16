import { useT } from "@agent-native/core/client/i18n";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import {
  DEFAULT_MAIL_AUTO_LABEL_CONFIG,
  mailAutoLabelConfigSchema,
  type MailAutoLabelConfig,
  type MailAutoLabelSettings,
} from "../../../shared/mail-auto-label-settings.js";
import type { MailConnectionState } from "../../../shared/mail-connection-state.js";
import {
  actionErrorMessage,
  useActionMutation,
  useActionQuery,
} from "../../lib/mail-action-hooks";
import { MAIL_ADD_ACCOUNTS_PATH } from "../../lib/settings-panel-path";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";

type GmailLabel = { id: string; name: string; type?: "system" | "user" };

export function MailAutoLabelSettingsEditor({
  accountEmail: initialAccountEmail,
  providerLabels: availableProviderLabels,
}: {
  accountEmail?: string | null;
  providerLabels?: readonly GmailLabel[];
}) {
  const connectionQuery = useActionQuery(
    "get-mail-connection-state",
    {},
    { enabled: !initialAccountEmail },
  );
  const accounts =
    (connectionQuery.data as MailConnectionState | undefined)?.accounts.filter(
      (account) => account.status === "connected",
    ) ?? [];
  const [selectedAccountEmail, setSelectedAccountEmail] = useState("");
  const accountEmail =
    selectedAccountEmail ||
    initialAccountEmail ||
    accounts[0]?.accountEmail ||
    "";
  const settingsQuery = useActionQuery(
    "get-mail-auto-label-settings",
    { accountEmail },
    {
      enabled: Boolean(accountEmail),
      queryKeyScope: ["mail-auto-label-settings", accountEmail],
    },
  );
  const labelsQuery = useActionQuery(
    "list-gmail-labels",
    { accountEmail },
    {
      enabled: Boolean(accountEmail) && !availableProviderLabels,
      queryKeyScope: ["mail-auto-label-options", accountEmail],
    },
  );
  const updateMutation = useActionMutation("update-mail-auto-label-settings");
  const storedSettings = settingsQuery.data as
    | MailAutoLabelSettings
    | undefined;
  const [draft, setDraft] = useState<MailAutoLabelConfig>(
    DEFAULT_MAIL_AUTO_LABEL_CONFIG,
  );
  const dirtyRef = useRef(false);
  const hydratedAccountRef = useRef<string | null>(null);
  const activeAccountRef = useRef(accountEmail);
  activeAccountRef.current = accountEmail;
  const savingRef = useRef(false);
  const [saveError, setSaveError] = useState("");
  const [saveComplete, setSaveComplete] = useState(false);
  const providerLabels =
    availableProviderLabels ??
    (labelsQuery.data as { labels: GmailLabel[] } | undefined)?.labels ??
    [];
  const t = useT();
  const draftValidation = mailAutoLabelConfigSchema.safeParse(draft);
  const validDraft = draftValidation.success;
  const duplicateName =
    !draftValidation.success &&
    draftValidation.error.issues.some(
      (issue) =>
        issue.code === "custom" && issue.params?.reason === "duplicate_name",
    );

  const updateDraft = (
    updater: (current: MailAutoLabelConfig) => MailAutoLabelConfig,
  ) => {
    dirtyRef.current = true;
    setDraft(updater);
  };

  useEffect(() => {
    setSelectedAccountEmail(initialAccountEmail ?? "");
  }, [initialAccountEmail]);

  useEffect(() => {
    dirtyRef.current = false;
    hydratedAccountRef.current = null;
  }, [accountEmail]);

  useEffect(() => {
    const normalizedAccount = accountEmail.toLocaleLowerCase();
    if (
      !storedSettings ||
      storedSettings.accountEmail.toLocaleLowerCase() !== normalizedAccount
    ) {
      return;
    }
    if (dirtyRef.current && hydratedAccountRef.current === normalizedAccount) {
      return;
    }
    hydratedAccountRef.current = normalizedAccount;
    setDraft({
      canDisplayAutoLabels: storedSettings.canDisplayAutoLabels,
      canUseAutoLabels: storedSettings.canUseAutoLabels,
      labels: storedSettings.labels.map((label) => ({ ...label })),
    });
  }, [accountEmail, settingsQuery.data, storedSettings]);

  const save = async () => {
    if (savingRef.current || !accountEmail || !validDraft) return;
    const targetAccount = accountEmail;
    savingRef.current = true;
    setSaveError("");
    setSaveComplete(false);
    try {
      await updateMutation.mutateAsync({
        accountEmail: targetAccount,
        config: draft,
      });
    } catch (error) {
      if (activeAccountRef.current === targetAccount) {
        setSaveError(
          actionErrorMessage(error) ?? t("mail.autoLabelSettings.saveError"),
        );
      }
      savingRef.current = false;
      return;
    }
    savingRef.current = false;
    if (activeAccountRef.current === targetAccount) {
      dirtyRef.current = false;
      setSaveComplete(true);
    }
    await settingsQuery.refetch();
  };

  if (connectionQuery.isPending && !initialAccountEmail) {
    return (
      <div aria-busy="true" className="space-y-3" data-auto-labels-loading>
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-20 w-full rounded-lg" />
      </div>
    );
  }

  if (
    connectionQuery.isError &&
    !connectionQuery.data &&
    !initialAccountEmail
  ) {
    return (
      <div className="space-y-2" role="alert">
        <p className="text-sm text-destructive">
          {actionErrorMessage(connectionQuery.error) ??
            t("mail.autoLabelSettings.accountsLoadError")}
        </p>
        <Button
          onClick={() => void connectionQuery.refetch()}
          size="sm"
          type="button"
          variant="outline"
        >
          {t("mail.autoLabelSettings.tryAgain")}
        </Button>
      </div>
    );
  }

  if (!accountEmail) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted-foreground" role="status">
          {actionErrorMessage(connectionQuery.error) ??
            t("mail.autoLabelSettings.connectAccount")}
        </p>
        <Button asChild size="sm" variant="outline">
          <Link to={MAIL_ADD_ACCOUNTS_PATH}>
            {t("mail.workspace.connectGmail")}
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <section
      aria-label={t("mail.autoLabelSettings.sectionLabel")}
      className="space-y-4"
    >
      {accounts.length > 1 ? (
        <label className="grid max-w-sm gap-1.5 text-sm">
          <span>{t("mail.autoLabelSettings.gmailAccount")}</span>
          <select
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            onChange={(event) => {
              setSelectedAccountEmail(event.target.value);
              dirtyRef.current = false;
              setSaveError("");
              setSaveComplete(false);
            }}
            value={accountEmail}
          >
            {accounts.map((account) => (
              <option key={account.accountEmail} value={account.accountEmail}>
                {account.accountEmail}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <p className="text-sm text-muted-foreground">{accountEmail}</p>
      )}

      {settingsQuery.isPending ? (
        <div
          aria-busy="true"
          className="space-y-3"
          data-auto-labels-settings-loading
        >
          <Skeleton className="h-16 w-full rounded-lg" />
          <Skeleton className="h-12 w-full rounded-lg" />
        </div>
      ) : settingsQuery.isError && !storedSettings ? (
        <div className="space-y-2" role="alert">
          <p className="text-sm text-destructive">
            {actionErrorMessage(settingsQuery.error) ??
              t("mail.autoLabelSettings.loadError")}
          </p>
          <Button
            onClick={() => void settingsQuery.refetch()}
            size="sm"
            type="button"
            variant="outline"
          >
            {t("mail.autoLabelSettings.tryAgain")}
          </Button>
        </div>
      ) : storedSettings?.accountEmail.toLocaleLowerCase() ===
        accountEmail.toLocaleLowerCase() ? (
        <>
          <div className="space-y-3 rounded-lg border border-border/60 p-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                checked={draft.canDisplayAutoLabels}
                className="accent-primary"
                onChange={(event) =>
                  updateDraft((current) => ({
                    ...current,
                    canDisplayAutoLabels: event.target.checked,
                  }))
                }
                type="checkbox"
              />
              <span>{t("mail.autoLabelSettings.showInFolderPane")}</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                checked={draft.canUseAutoLabels}
                className="accent-primary"
                onChange={(event) =>
                  updateDraft((current) => ({
                    ...current,
                    canUseAutoLabels: event.target.checked,
                  }))
                }
                type="checkbox"
              />
              <span>{t("mail.autoLabelSettings.allowFromFolderPane")}</span>
            </label>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium">
                {t("mail.autoLabelSettings.mappings")}
              </h3>
              <Button
                onClick={() =>
                  updateDraft((current) => ({
                    ...current,
                    labels: [...current.labels, { name: "", providerId: null }],
                  }))
                }
                type="button"
                variant="outline"
              >
                {t("mail.autoLabelSettings.addLabel")}
              </Button>
            </div>
            {draft.labels.map((entry, index) => {
              const nameIsEmpty = !entry.name.trim();
              return (
                <div
                  className="grid gap-2 rounded-lg border border-border/60 p-3 sm:grid-cols-[1fr_1fr_auto]"
                  key={index}
                >
                  <label className="grid gap-1 text-xs text-muted-foreground">
                    <span>{t("mail.autoLabelSettings.name")}</span>
                    <input
                      aria-label={t("mail.autoLabelSettings.nameAria", {
                        index: index + 1,
                      })}
                      aria-describedby={
                        nameIsEmpty
                          ? `auto-label-name-error-${index}`
                          : undefined
                      }
                      aria-invalid={nameIsEmpty || undefined}
                      className="h-9 min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground"
                      onChange={(event) =>
                        updateDraft((current) => ({
                          ...current,
                          labels: current.labels.map((label, labelIndex) =>
                            labelIndex === index
                              ? { ...label, name: event.target.value }
                              : label,
                          ),
                        }))
                      }
                      value={entry.name}
                    />
                    {nameIsEmpty ? (
                      <span
                        className="text-destructive"
                        id={`auto-label-name-error-${index}`}
                        role="alert"
                      >
                        {t("mail.autoLabelSettings.nameRequired")}
                      </span>
                    ) : null}
                  </label>
                  <label className="grid gap-1 text-xs text-muted-foreground">
                    <span>{t("mail.autoLabelSettings.gmailLabel")}</span>
                    <select
                      aria-label={t("mail.autoLabelSettings.gmailLabelAria", {
                        index: index + 1,
                      })}
                      className="h-9 min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground"
                      onChange={(event) =>
                        updateDraft((current) => ({
                          ...current,
                          labels: current.labels.map((label, labelIndex) =>
                            labelIndex === index
                              ? {
                                  ...label,
                                  providerId: event.target.value || null,
                                }
                              : label,
                          ),
                        }))
                      }
                      value={entry.providerId ?? ""}
                    >
                      <option value="">
                        {t("mail.autoLabelSettings.noMapping")}
                      </option>
                      {entry.providerId &&
                      !providerLabels.some(
                        (label) => label.id === entry.providerId,
                      ) ? (
                        <option value={entry.providerId}>
                          {t("mail.autoLabelSettings.unavailableMapping", {
                            id: entry.providerId,
                          })}
                        </option>
                      ) : null}
                      {providerLabels.map((label) => (
                        <option key={label.id} value={label.id}>
                          {label.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    aria-label={t("mail.autoLabelSettings.removeAria", {
                      index: index + 1,
                    })}
                    className="self-end rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                    onClick={() =>
                      updateDraft((current) => ({
                        ...current,
                        labels: current.labels.filter(
                          (_label, labelIndex) => labelIndex !== index,
                        ),
                      }))
                    }
                    type="button"
                  >
                    {t("mail.autoLabelSettings.remove")}
                  </button>
                </div>
              );
            })}
            {labelsQuery.isPending && !availableProviderLabels ? (
              <div
                aria-busy="true"
                className="space-y-2"
                data-auto-labels-options-loading
              >
                <Skeleton className="h-9 w-full" />
              </div>
            ) : null}
            {labelsQuery.isError && !labelsQuery.data ? (
              <div className="space-y-2" role="alert">
                <p className="text-sm text-destructive">
                  {actionErrorMessage(labelsQuery.error) ??
                    t("mail.autoLabelSettings.labelsLoadError")}
                </p>
                <Button
                  onClick={() => void labelsQuery.refetch()}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {t("mail.autoLabelSettings.tryAgain")}
                </Button>
              </div>
            ) : null}
          </div>

          {duplicateName ? (
            <p className="text-sm text-destructive" role="alert">
              {t("mail.autoLabelSettings.duplicateName")}
            </p>
          ) : null}
          {saveError ? (
            <p className="text-sm text-destructive" role="alert">
              {saveError}
            </p>
          ) : null}
          {saveComplete ? (
            <p className="text-sm text-muted-foreground" role="status">
              {t("mail.autoLabelSettings.saved")}
            </p>
          ) : null}
          <Button
            disabled={!validDraft || updateMutation.isPending}
            onClick={() => void save()}
            type="button"
          >
            {updateMutation.isPending
              ? t("mail.autoLabelSettings.saving")
              : t("mail.autoLabelSettings.save")}
          </Button>
        </>
      ) : (
        <p className="text-sm text-muted-foreground" role="status">
          {t("mail.autoLabelSettings.unavailable")}
        </p>
      )}
    </section>
  );
}
