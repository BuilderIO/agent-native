import {
  agentNativePath,
  appMountedPath,
} from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import {
  listRegisteredSecrets,
  type SecretSource,
  type SecretStatus,
} from "@agent-native/core/client/secrets";
import {
  buildSettingsRoute,
  STANDARD_APP_ROUTES,
} from "@agent-native/core/navigation";
import { Picker, TextField } from "@agent-native/toolkit/design-system";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/tooltip";
import { cn } from "@agent-native/toolkit/utils";
import {
  IconCheck,
  IconChevronRight,
  IconExternalLink,
  IconLoader2,
  IconLock,
  IconPlugConnected,
  IconTrash,
  IconRefresh,
} from "@tabler/icons-react";
import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";

import { useOrgSwitcherAppLinks } from "../org/workspace-app-links.js";
import { PrimitiveButton as Button } from "../PrimitiveButton.js";
import { credentialMethodLabelKey } from "../shared/credential-label.js";
import { CredentialChoiceButton } from "./CredentialChoiceButton.js";
import { KeyProviderTile } from "./KeyProviderTile.js";
import { NewKeyMenu, normalizeKeyName } from "./NewKeyMenu.js";
import { SettingsCrossLinkHint } from "./SettingsCrossLinkHint.js";
import { SettingsSkeleton } from "./SettingsSkeleton.js";
import { useCredentialSaveScope } from "./use-credential-save-scope.js";

const SOURCE_LABEL_KEY: Record<Exclude<SecretSource, "personal">, string> = {
  vault: "secrets.sourceVault",
  workspace: "secrets.sourceWorkspace",
};

const OUTLINE_LINK_CLASSNAME =
  "inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[10px] no-underline text-muted-foreground hover:text-foreground";

const SECRETS_REQUEST_TIMEOUT_MS = 15_000;

function secretsEndpoint(): string {
  return agentNativePath("/_agent-native/secrets");
}

function fetchResolvedPath(
  resolvePath: () => string,
  init?: RequestInit,
): Promise<Response> {
  return Promise.resolve().then(() => fetch(resolvePath(), init));
}

function hasValueInEffect(secret: SecretStatus): boolean {
  return secret.status === "set" || secret.status === "invalid";
}

function notifySecretsChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("agent-engine:configured-changed", {
      detail: { source: "secrets" },
    }),
  );
}

/**
 * OAuth app credentials are entered as a pair. A link to one half (for example
 * `#secrets:HUBSPOT_MCP_CLIENT_ID`) must also show the other half, or once the
 * ID is saved the secret the integration still needs has no visible row.
 */
export function credentialPartnerKey(key: string): string | null {
  const match = /^(.+_CLIENT_)(ID|SECRET)$/.exec(key);
  if (!match) return null;
  return `${match[1]}${match[2] === "ID" ? "SECRET" : "ID"}`;
}

export interface SecretsSectionProps {
  focusKey?: string;
}

export function SecretsSection({ focusKey }: SecretsSectionProps) {
  const t = useT();
  const [secrets, setSecrets] = useState<SecretStatus[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [openSecretKey, setOpenSecretKey] = useState<string | null>(
    focusKey ?? null,
  );
  const [customKeyOpen, setCustomKeyOpen] = useState<{
    open: boolean;
    initialName?: string;
  }>({ open: false });
  const { isWorkspace, dispatchVaultHref } = useOrgSwitcherAppLinks(true);
  const vaultHref = isWorkspace ? dispatchVaultHref : null;

  useEffect(() => {
    let cancelled = false;
    const controller =
      typeof AbortController === "undefined" ? null : new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const request = listRegisteredSecrets({
      ...(controller ? { signal: controller.signal } : {}),
    });
    const timeout = new Promise<never>((_resolve, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error("Secrets request timed out after 15 seconds"));
        controller?.abort();
      }, SECRETS_REQUEST_TIMEOUT_MS);
    });
    void Promise.race([request, timeout])
      .then((data) => {
        if (!cancelled) setSecrets(data);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error("Failed to load registered secrets", err);
          setError(err?.message ?? "Failed to load");
        }
      })
      .finally(() => {
        if (timeoutId !== undefined) clearTimeout(timeoutId);
        controller?.abort();
      });
    return () => {
      cancelled = true;
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      controller?.abort();
    };
  }, [reloadToken]);

  const reload = useCallback(() => setReloadToken((t) => t + 1), []);
  const retry = useCallback(() => {
    setError(null);
    setSecrets(null);
    setReloadToken((t) => t + 1);
  }, []);

  useEffect(() => {
    if (focusKey) {
      setCustomKeyOpen({ open: false });
      setOpenSecretKey(focusKey);
    }
  }, [focusKey]);

  const focusPartnerKey = focusKey ? credentialPartnerKey(focusKey) : null;
  // When the linked half is already saved, open the half that still needs a value.
  const focusResolvedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!focusKey || !secrets || focusResolvedFor.current === focusKey) return;
    focusResolvedFor.current = focusKey;
    const focused = secrets.find((secret) => secret.key === focusKey);
    const partner = secrets.find((secret) => secret.key === focusPartnerKey);
    if (focused && focused.status !== "unset" && partner?.status === "unset")
      setOpenSecretKey(partner.key);
  }, [focusKey, focusPartnerKey, secrets]);

  if (error) {
    return (
      <div
        className="flex items-center gap-2 text-xs text-destructive"
        role="alert"
      >
        <span>{t("agentChat.common.chunkLoadFailed")}</span>
        <Button type="button" onClick={retry}>
          {t("agentChat.common.retry")}
        </Button>
      </div>
    );
  }
  if (secrets === null) {
    return <SettingsSkeleton lines={2} />;
  }
  if (secrets.length === 0) {
    return (
      <div className="space-y-3">
        <KeysHeader
          onCustomKey={(initialName) =>
            setCustomKeyOpen({ open: true, initialName })
          }
        />
        <AdHocKeysSection
          showForm={customKeyOpen.open}
          initialName={customKeyOpen.initialName}
          onShowFormChange={(open) => setCustomKeyOpen({ open })}
          showEmptyState
          vaultHref={vaultHref}
        />
      </div>
    );
  }

  const isPinned = (key: string) =>
    key === openSecretKey || key === focusKey || key === focusPartnerKey;
  const visibleSecrets = secrets.filter(
    (secret) => secret.status !== "unset" || isPinned(secret.key),
  );
  const availableSecrets = secrets.filter(
    (secret) => secret.status === "unset" && !isPinned(secret.key),
  );
  const hasOwnKey = visibleSecrets.some(
    (secret) => hasValueInEffect(secret) && secret.managedHere !== false,
  );
  const showProviderEmptyState = !hasOwnKey && !customKeyOpen.open;

  return (
    <div className="space-y-3">
      <KeysHeader
        availableSecrets={availableSecrets}
        onSecret={(key) => {
          setCustomKeyOpen({ open: false });
          setOpenSecretKey(key);
        }}
        onCustomKey={(initialName) => {
          setOpenSecretKey(null);
          setCustomKeyOpen({ open: true, initialName });
        }}
      />
      {visibleSecrets.length > 0 && (
        <div className="overflow-hidden rounded-md border border-border">
          {visibleSecrets.map((secret) => (
            <SecretCard
              key={secret.key}
              secret={secret}
              onChanged={reload}
              vaultHref={vaultHref}
              open={openSecretKey === secret.key}
              onOpenChange={(open) => {
                if (open) setCustomKeyOpen({ open: false });
                setOpenSecretKey(open ? secret.key : null);
              }}
              focusInput={openSecretKey === secret.key}
            />
          ))}
        </div>
      )}
      {showProviderEmptyState && (
        <KeysEmptyState
          availableSecrets={availableSecrets}
          showTitle={visibleSecrets.length === 0}
          onPick={(key) => {
            setCustomKeyOpen({ open: false });
            setOpenSecretKey(key);
          }}
        />
      )}
      <AdHocKeysSection
        showForm={customKeyOpen.open}
        initialName={customKeyOpen.initialName}
        onShowFormChange={(open) => setCustomKeyOpen({ open })}
        showEmptyState={visibleSecrets.length === 0 && !showProviderEmptyState}
        vaultHref={vaultHref}
      />
    </div>
  );
}

const TILE_PRIORITY = [
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "JEV_API_KEY",
  "OPENROUTER_API_KEY",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "GITHUB_TOKEN",
  "FIGMA_ACCESS_TOKEN",
];

function tilePriority(key: string): number {
  const idx = TILE_PRIORITY.indexOf(key);
  if (idx !== -1) return idx;
  if (key.startsWith("NOTION_")) return TILE_PRIORITY.length;
  if (key.startsWith("SLACK_")) return TILE_PRIORITY.length + 1;
  return Infinity;
}

const MAX_EMPTY_STATE_TILES = 8;

function KeysEmptyState({
  availableSecrets,
  showTitle,
  onPick,
}: {
  availableSecrets: SecretStatus[];
  showTitle: boolean;
  onPick: (key: string) => void;
}) {
  const t = useT();
  const tiles = availableSecrets
    .filter(
      (secret) =>
        secret.kind !== "oauth" && !/_CLIENT_(ID|SECRET)$/.test(secret.key),
    )
    .sort((a, b) => {
      const rank = tilePriority(a.key) - tilePriority(b.key);
      return rank !== 0 ? rank : a.label.localeCompare(b.label);
    });
  const shown = tiles.slice(0, MAX_EMPTY_STATE_TILES);
  const remaining = tiles.length - shown.length;

  return (
    <div className="space-y-2">
      <p className="text-[11px] text-muted-foreground">
        {showTitle && `${t("secrets.emptyTitle")} `}
        {t("secrets.emptyHint")}
      </p>
      <div className="grid grid-cols-4 gap-2 max-[360px]:grid-cols-3">
        {shown.map((secret) => (
          <KeyProviderTile
            key={secret.key}
            label={secret.label}
            secretKey={secret.key}
            onClick={() => onPick(secret.key)}
          />
        ))}
      </div>
      {remaining > 0 && (
        <p className="text-[10px] text-muted-foreground">
          {t("secrets.emptyMore", { count: remaining })}
        </p>
      )}
    </div>
  );
}

function KeysHeader({
  availableSecrets = [],
  onSecret,
  onCustomKey,
}: {
  availableSecrets?: SecretStatus[];
  onSecret?: (key: string) => void;
  onCustomKey: (initialName?: string) => void;
}) {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-3">
      <SettingsCrossLinkHint
        text={t("integrations.lookingForProviders")}
        linkText={t("integrations.goToIntegrations")}
        href={appMountedPath(
          buildSettingsRoute("integrations"),
          STANDARD_APP_ROUTES.settings,
        )}
      />
      <NewKeyMenu
        options={availableSecrets}
        onPick={(option) => onSecret?.(option.key)}
        onCustom={onCustomKey}
      />
    </div>
  );
}

interface SecretCardProps {
  secret: SecretStatus;
  onChanged: () => void;
  vaultHref: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  focusInput?: boolean;
}

function SecretCard({
  secret,
  onChanged,
  vaultHref,
  open,
  onOpenChange,
  focusInput,
}: SecretCardProps) {
  const t = useT();
  const [value, setValue] = useState("");
  const [isRotating, setIsRotating] = useState(false);
  const [busy, setBusy] = useState<
    null | "save" | "delete" | "test" | "test-candidate"
  >(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, setToast] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);
  const [testState, setTestState] = useState<
    | { phase: "pending" }
    | { phase: "done"; kind: "ok" | "partial" | "err"; text: string }
    | null
  >(null);
  const testRunRef = React.useRef(0);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const invalidateTest = React.useCallback(() => {
    testRunRef.current += 1;
    setTestState(null);
    setBusy((current) =>
      current === "test" || current === "test-candidate" ? null : current,
    );
  }, []);

  useEffect(() => {
    invalidateTest();
  }, [invalidateTest, secret.key, secret.scope]);

  useEffect(() => {
    if (!open) {
      setValue("");
      setIsRotating(false);
      invalidateTest();
      return;
    }
    if ((focusInput || isRotating) && inputRef.current) {
      inputRef.current.focus();
    }
  }, [focusInput, invalidateTest, isRotating, open]);

  const setToastAndClear = (kind: "ok" | "err", text: string, ms = 2500) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), ms);
  };

  const handleSave = async () => {
    if (!value.trim() || busy) return;
    setBusy("save");
    try {
      const res = await fetchResolvedPath(
        () => `${secretsEndpoint()}/${encodeURIComponent(secret.key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ value: value.trim() }),
        },
      );
      if (!res.ok) {
        let body: { error?: string; validationCode?: string } | null;
        try {
          body = (await res.json()) as {
            error?: string;
            validationCode?: string;
          } | null;
        } catch (error) {
          if (!(error instanceof SyntaxError)) throw error;
          setToastAndClear("err", `Save failed (${res.status})`);
          return;
        }
        if (
          secret.key === "FIGMA_ACCESS_TOKEN" &&
          body?.validationCode === "figma_file_url_as_token"
        ) {
          setToastAndClear("err", t("agentChat.secrets.figmaTokenMustBeToken"));
          return;
        }
        setToastAndClear("err", body?.error ?? `Save failed (${res.status})`);
        return;
      }
      setValue("");
      setIsRotating(false);
      setConfirmDelete(false);
      setToastAndClear("ok", "Saved");
      notifySecretsChanged();
      onChanged();
    } catch {
      setToastAndClear("err", t("agentChat.common.chunkLoadFailed"));
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async () => {
    if (busy) return;
    setBusy("delete");
    try {
      const res = await fetchResolvedPath(
        () => `${secretsEndpoint()}/${encodeURIComponent(secret.key)}`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
        },
      );
      if (!res.ok) {
        const err = await res
          .json()
          .then((j: { error?: string }) => j.error)
          .catch(() => null);
        setToastAndClear("err", err ?? `Delete failed (${res.status})`);
        return;
      }
      invalidateTest();
      setToastAndClear("ok", "Removed");
      setConfirmDelete(false);
      notifySecretsChanged();
      onChanged();
    } catch {
      setToastAndClear("err", t("agentChat.common.chunkLoadFailed"));
    } finally {
      setBusy(null);
    }
  };

  const handleTest = async (candidateValue?: string) => {
    if (busy) return;
    const isCandidate = candidateValue !== undefined;
    const run = ++testRunRef.current;
    setBusy(isCandidate ? "test-candidate" : "test");
    setTestState({ phase: "pending" });
    const finish = (kind: "ok" | "partial" | "err", text: string) => {
      if (run === testRunRef.current) {
        setTestState({ phase: "done", kind, text });
      }
    };
    try {
      const res = await fetchResolvedPath(
        () => `${secretsEndpoint()}/${encodeURIComponent(secret.key)}/test`,
        {
          method: "POST",
          ...(isCandidate
            ? {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ value: candidateValue }),
              }
            : {}),
        },
      );
      const body = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        note?: string;
      };
      if (res.ok && body.ok && body.note) {
        finish("partial", t("secrets.cannotCheckAlone"));
      } else if (res.ok && body.ok) {
        finish(
          "ok",
          isCandidate
            ? t("secrets.candidateValueWorking")
            : t("secrets.storedValueWorking"),
        );
      } else {
        finish(
          "err",
          body.error ??
            (body.ok === false
              ? t("secrets.invalid")
              : t("secrets.testFailed")),
        );
      }
    } catch {
      finish("err", t("agentChat.common.chunkLoadFailed"));
    } finally {
      if (run === testRunRef.current) setBusy(null);
    }
  };

  const isManagedSet = hasValueInEffect(secret) && secret.managedHere !== false;
  const isShadowedSet =
    hasValueInEffect(secret) && secret.managedHere === false;

  const pill = useMemo(() => {
    if (secret.status === "set") {
      const sourceLabel =
        !isManagedSet && secret.source && secret.source !== "personal"
          ? t(SOURCE_LABEL_KEY[secret.source])
          : null;
      return (
        // guard:allow-raw-color — no success token exists; green-500 on a light card is 2.2:1, below the 4.5:1 text floor
        <span className="flex items-center gap-1 text-[10px] text-green-700 dark:text-green-500">
          <IconCheck size={10} />
          {sourceLabel ? `Set · ${sourceLabel}` : "Set"}
        </span>
      );
    }
    if (secret.status === "invalid") {
      return (
        <span
          className="rounded-full bg-destructive/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-destructive"
          title={secret.error}
        >
          {t("secrets.invalid")}
        </span>
      );
    }
    if (secret.status === "unreadable") {
      return (
        <span
          className="rounded-full bg-destructive/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-destructive"
          title={t("secrets.unreadableHelp")}
        >
          {t("secrets.unreadable")}
        </span>
      );
    }
    if (secret.status === "unknown") {
      return (
        <span
          className="rounded-full bg-accent/60 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground"
          title={secret.error}
        >
          {t("secrets.statusUnavailable")}
        </span>
      );
    }
    if (secret.required) {
      return (
        <span className="rounded-full bg-red-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-red-500">
          Required
        </span>
      );
    }
    return (
      <span className="rounded-full bg-accent/60 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
        Optional
      </span>
    );
  }, [
    isManagedSet,
    secret.status,
    secret.required,
    secret.source,
    secret.error,
    t,
  ]);

  const methodKey = secret.method
    ? credentialMethodLabelKey(secret.method)
    : undefined;
  const credentialSummary = [
    methodKey ? t(methodKey) : undefined,
    secret.secretScope === "user"
      ? t("agentChat.credentials.scopeUser")
      : secret.secretScope === "org"
        ? t("agentChat.credentials.scopeOrg")
        : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
  const isOAuth = secret.kind === "oauth";
  const showRotationForm =
    (!hasValueInEffect(secret) && secret.status !== "unknown") || isRotating;

  return (
    <div className="border-b border-border last:border-b-0">
      <Button
        type="button"
        intent="neutral"
        emphasis="ghost"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="flex w-full items-center gap-2 px-2.5 py-2 text-start transition-colors hover:bg-accent/30"
      >
        <IconChevronRight
          size={13}
          className={`shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`}
        />
        <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-foreground">
          {secret.label}
        </span>
        {hasValueInEffect(secret) && credentialSummary && (
          <span className="shrink-0 text-[10px] text-muted-foreground">
            {credentialSummary}
          </span>
        )}
        {hasValueInEffect(secret) && secret.last4 && (
          <code className="text-[10px] text-muted-foreground">
            ••••{secret.last4}
          </code>
        )}
        <span className="shrink-0">{pill}</span>
      </Button>

      {open && (
        <div className="border-t border-border/60 bg-accent/20 px-3 pb-3 pt-2.5">
          {secret.description && (
            <p className="mb-2 text-[10px] leading-relaxed text-muted-foreground">
              {secret.description}
            </p>
          )}
          {isOAuth ? (
            <div className="mt-2 flex items-center gap-1.5">
              {secret.oauthConnectUrl && (
                <a
                  href={secret.oauthConnectUrl}
                  className="inline-flex items-center gap-1 rounded bg-primary px-2 py-1 text-[10px] font-medium text-primary-foreground no-underline"
                >
                  <IconPlugConnected size={10} />
                  {secret.status === "set" ? "Reconnect" : "Connect"}
                </a>
              )}
              {secret.docsUrl && (
                <a
                  href={secret.docsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={OUTLINE_LINK_CLASSNAME}
                >
                  Docs
                  <IconExternalLink size={10} />
                </a>
              )}
            </div>
          ) : secret.status === "unknown" ? (
            <p className="mt-2 text-[10px] text-destructive">{secret.error}</p>
          ) : (
            <div className="mt-2 space-y-2">
              {secret.status === "unreadable" && (
                <div className="flex items-start gap-2">
                  <p className="min-w-0 flex-1 text-[10px] text-destructive">
                    {t("secrets.unreadableHelp")}
                  </p>
                  {!confirmDelete && (
                    <Button
                      type="button"
                      intent="danger"
                      emphasis="outline"
                      onClick={() => setConfirmDelete(true)}
                      disabled={busy !== null}
                      className="inline-flex shrink-0 items-center gap-1 rounded border border-border px-2 py-1 text-[10px] text-muted-foreground hover:text-destructive disabled:opacity-40"
                    >
                      <IconTrash size={10} />
                      {t("secrets.confirmRemove")}
                    </Button>
                  )}
                </div>
              )}
              {isManagedSet && (
                <>
                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                    <span>Stored value ending in</span>
                    <code className="mt-1 block w-fit rounded bg-background px-1 py-0.5 text-foreground">
                      {secret.last4}
                    </code>
                  </div>
                  {secret.overrides && (
                    <p className="text-[10px] text-muted-foreground">
                      {secret.orgChoosable ? (
                        <>
                          {t(
                            secret.overrides === "vault"
                              ? "agentChat.credentialChoice.secretsMineInUseVault"
                              : "agentChat.credentialChoice.secretsMineInUse",
                          )}{" "}
                          <CredentialChoiceButton
                            name={secret.key}
                            use="shared"
                            onChanged={onChanged}
                          />
                        </>
                      ) : (
                        t(
                          secret.overrides === "vault"
                            ? "secrets.overridesVault"
                            : "secrets.overridesWorkspace",
                        )
                      )}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      intent="neutral"
                      emphasis="outline"
                      onClick={() => handleTest()}
                      disabled={busy !== null}
                      className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[10px] text-muted-foreground hover:text-foreground disabled:opacity-40"
                    >
                      {busy === "test" ? (
                        <>
                          <IconLoader2 size={10} className="animate-spin" />
                          {t("secrets.testing")}
                        </>
                      ) : (
                        t("secrets.testStoredValue")
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="default"
                      intent="primary"
                      emphasis="solid"
                      onClick={() => setIsRotating(true)}
                      disabled={busy !== null}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium disabled:opacity-40"
                    >
                      <IconRefresh size={10} />
                      Rotate
                    </Button>

                    <Button
                      type="button"
                      intent="danger"
                      emphasis="outline"
                      onClick={() => setConfirmDelete(true)}
                      disabled={busy !== null}
                      className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[10px] text-muted-foreground hover:text-red-500 disabled:opacity-40"
                    >
                      <IconTrash size={10} />
                      Delete
                    </Button>
                  </div>
                </>
              )}
              {isShadowedSet && (
                <>
                  <p className="text-[10px] text-muted-foreground">
                    {secret.personalUnused === "policy" ? (
                      secret.source === "vault" ? (
                        t("agentChat.credentialChoice.secretsOrgRequiredVault")
                      ) : (
                        t("agentChat.credentialChoice.secretsOrgRequired")
                      )
                    ) : secret.personalUnused ? (
                      <>
                        {t("agentChat.credentialChoice.secretsOrgsInUse")}{" "}
                        <CredentialChoiceButton
                          name={secret.key}
                          use="personal"
                          onChanged={onChanged}
                        />
                      </>
                    ) : secret.source === "vault" ? (
                      t("secrets.managedInVault")
                    ) : (
                      t("secrets.setForWorkspace")
                    )}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      intent="neutral"
                      emphasis="outline"
                      onClick={() => handleTest()}
                      disabled={busy !== null}
                      className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[10px] text-muted-foreground hover:text-foreground disabled:opacity-40"
                    >
                      {busy === "test" ? (
                        <>
                          <IconLoader2 size={10} className="animate-spin" />
                          {t("secrets.testing")}
                        </>
                      ) : (
                        t("secrets.testStoredValue")
                      )}
                    </Button>
                    {secret.source === "vault" && vaultHref && (
                      <a
                        href={vaultHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={OUTLINE_LINK_CLASSNAME}
                      >
                        {t("secrets.openVault")}
                        <IconExternalLink size={10} />
                      </a>
                    )}
                    {secret.scope === "user" && !secret.personalUnused && (
                      <Button
                        type="button"
                        intent="neutral"
                        emphasis="outline"
                        onClick={() => setIsRotating(true)}
                        disabled={busy !== null}
                        className="rounded border border-border px-2 py-1 text-[10px] text-muted-foreground hover:text-foreground disabled:opacity-40"
                      >
                        {t("secrets.usePersonalKey")}
                      </Button>
                    )}
                  </div>
                </>
              )}
              {showRotationForm && (
                <div className="space-y-1.5">
                  <hr className="my-4" />
                  <TextField
                    inputRef={inputRef}
                    type="password"
                    aria-label={secret.label}
                    value={value}
                    onChange={(next) => {
                      invalidateTest();
                      setValue(next);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") void handleSave();
                    }}
                    placeholder={
                      hasValueInEffect(secret)
                        ? "Enter new value to rotate"
                        : "Paste key"
                    }
                    className="w-full text-[11px]"
                  />
                  {isShadowedSet && secret.source === "vault" && (
                    <p className="text-[10px] text-muted-foreground">
                      {t("secrets.scopePersonalDescription")}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      intent="neutral"
                      emphasis="outline"
                      onClick={() => handleTest(value.trim())}
                      disabled={!value.trim() || busy !== null}
                      className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[10px] text-muted-foreground hover:text-foreground disabled:opacity-40"
                    >
                      {busy === "test-candidate" ? (
                        <>
                          <IconLoader2 size={10} className="animate-spin" />
                          {t("secrets.testing")}
                        </>
                      ) : (
                        t("secrets.testStoredValue")
                      )}
                    </Button>
                    {secret.docsUrl && (
                      <a
                        href={secret.docsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={OUTLINE_LINK_CLASSNAME}
                      >
                        Get key
                        <IconExternalLink size={10} />
                      </a>
                    )}
                    {isRotating && (
                      <Button
                        type="button"
                        intent="neutral"
                        emphasis="outline"
                        onClick={() => {
                          setValue("");
                          setIsRotating(false);
                        }}
                        disabled={busy !== null}
                        className="rounded border border-border px-2 py-1 text-[10px] text-muted-foreground hover:text-foreground disabled:opacity-40"
                      >
                        Discard
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="default"
                      intent="primary"
                      emphasis="solid"
                      onClick={handleSave}
                      disabled={!value.trim() || busy !== null}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium disabled:opacity-40"
                    >
                      {busy === "save" ? (
                        <IconLoader2 size={10} className="animate-spin" />
                      ) : (
                        "Save"
                      )}
                    </Button>
                  </div>
                </div>
              )}
              {confirmDelete && (
                <div className="flex items-center gap-1.5 rounded border border-red-500/30 bg-red-500/10 px-2 py-1.5 text-[10px] text-red-500">
                  <span className="min-w-0 flex-1">
                    Remove this saved value?
                  </span>
                  <Button
                    type="button"
                    intent="danger"
                    emphasis="solid"
                    onClick={handleDelete}
                    disabled={busy !== null}
                    className="inline-flex items-center gap-1 rounded border border-red-500/40 px-1.5 py-0.5 font-medium disabled:opacity-40"
                  >
                    {busy === "delete" ? (
                      <IconLoader2 size={10} className="animate-spin" />
                    ) : (
                      "Confirm"
                    )}
                  </Button>
                  <Button
                    type="button"
                    intent="neutral"
                    emphasis="outline"
                    onClick={() => setConfirmDelete(false)}
                    disabled={busy !== null}
                    className="rounded border border-border px-1.5 py-0.5 text-muted-foreground hover:text-foreground disabled:opacity-40"
                  >
                    Cancel
                  </Button>
                </div>
              )}
            </div>
          )}

          {testState && (
            <p
              role="status"
              data-testid="secret-test-result"
              className={`mt-1.5 text-[10px] ${
                testState.phase === "done" && testState.kind === "err"
                  ? "text-destructive"
                  : testState.phase === "done" && testState.kind === "ok"
                    ? "text-foreground"
                    : "text-muted-foreground"
              }`}
            >
              {testState.phase === "pending"
                ? t("secrets.testing")
                : testState.text}
            </p>
          )}

          {toast && (
            <p
              className={`mt-1.5 text-[10px] ${
                toast.kind === "ok" ? "text-green-500" : "text-red-500"
              }`}
            >
              {toast.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

interface AdHocKey {
  name: string;
  scope: "user" | "workspace" | "org";
  scopeId: string;
  source: "personal" | "workspace" | "vault";
  description: string | null;
  last4: string;
  createdAt: number;
  updatedAt: number;
  /** Present when another Settings surface owns this key. */
  managedBy?: { id: string; owner: string; route: string };
}

function adHocSecretsEndpoint(): string {
  return agentNativePath("/_agent-native/secrets/adhoc");
}

/** One name can be listed once per scope, so rows are told apart by both. */
function adHocKeyId(key: AdHocKey): string {
  return `${key.scope}-${key.name}`;
}

function AdHocKeysSection({
  showForm,
  initialName,
  onShowFormChange,
  showEmptyState,
  vaultHref,
}: {
  showForm: boolean;
  initialName?: string;
  onShowFormChange: (show: boolean) => void;
  showEmptyState: boolean;
  vaultHref: string | null;
}) {
  const t = useT();
  const [keys, setKeys] = useState<AdHocKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [formName, setFormName] = useState("");
  const [formValue, setFormValue] = useState("");
  const [formDescription, setFormDescription] = useState("");
  // Owners and admins save for the workspace unless they pick personal.
  const saveScope = useCredentialSaveScope();
  const [pickedScope, setFormScope] = useState<"user" | "workspace" | null>(
    null,
  );
  const formScope =
    pickedScope ??
    (saveScope.scope === "org"
      ? "workspace"
      : saveScope.scope === "user"
        ? "user"
        : null);
  const [formBusy, setFormBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const showToast = useCallback(
    (kind: "ok" | "err", text: string, ms = 2500) => {
      setToast({ kind, text });
      setTimeout(() => setToast(null), ms);
    },
    [],
  );

  const reload = useCallback(() => setReloadToken((t) => t + 1), []);

  useEffect(() => {
    if (showForm && initialName) setFormName(initialName);
  }, [showForm, initialName]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadFailed(false);
    void fetchResolvedPath(adHocSecretsEndpoint)
      .then(async (r) => {
        if (!r.ok) throw new Error(`Failed to load (${r.status})`);
        return (await r.json()) as AdHocKey[];
      })
      .then((data) => {
        if (!cancelled) {
          setKeys(data);
          setLoading(false);
          setLoadFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
          setLoadFailed(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const resetForm = useCallback(() => {
    onShowFormChange(false);
    setFormName("");
    setFormValue("");
    setFormDescription("");
    setFormScope(null);
    setFormError(null);
  }, [onShowFormChange]);

  const handleAdd = useCallback(async () => {
    const name = formName.trim();
    const value = formValue.trim();
    if (!name || !value || !formScope || formBusy) return;
    setFormBusy(true);
    setFormError(null);
    try {
      const res = await fetchResolvedPath(adHocSecretsEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          value,
          description: formDescription.trim() || undefined,
          scope: formScope,
        }),
      });
      if (!res.ok) {
        const body = await res
          .json()
          .then((j: { error?: string }) => j.error)
          .catch(() => null);
        setFormError(body ?? `Save failed (${res.status})`);
        return;
      }
      resetForm();
      showToast("ok", "Key saved");
      notifySecretsChanged();
      reload();
    } catch {
      setFormError(t("agentChat.common.chunkLoadFailed"));
    } finally {
      setFormBusy(false);
    }
  }, [
    formName,
    formValue,
    formDescription,
    formScope,
    formBusy,
    t,
    resetForm,
    showToast,
    reload,
  ]);

  const handleDelete = useCallback(
    async (key: AdHocKey) => {
      setDeletingId(adHocKeyId(key));
      try {
        const res = await fetchResolvedPath(
          () =>
            `${adHocSecretsEndpoint()}/${encodeURIComponent(key.name)}?scope=${key.scope}`,
          {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
          },
        );
        if (!res.ok) {
          const err = await res
            .json()
            .then((j: { error?: string }) => j.error)
            // coercion-ok: the error body is optional; the toast still reports the failure.
            .catch(() => null);
          showToast("err", err ?? "Failed to delete key");
          return;
        }
        const body = (await res.json()) as { removed?: boolean };
        if (!body.removed) {
          showToast("err", "Failed to delete key");
          return;
        }
        showToast("ok", "Key deleted");
        setConfirmDeleteId(null);
        notifySecretsChanged();
        reload();
      } catch {
        showToast("err", t("agentChat.common.chunkLoadFailed"));
      } finally {
        setDeletingId(null);
      }
    },
    [showToast, reload, t],
  );

  return (
    <div className="space-y-2">
      {showForm && (
        <div className="rounded-md border border-border px-2.5 py-2 bg-accent/30 space-y-1.5">
          <TextField
            value={formName}
            onChange={(value) => setFormName(normalizeKeyName(value))}
            className="w-full text-[11px]"
            aria-label="Key name"
            placeholder="KEY_NAME"
          />
          <TextField
            type="password"
            aria-label="Secret value"
            value={formValue}
            onChange={setFormValue}
            className="w-full text-[11px]"
            placeholder="Secret value"
          />
          <TextField
            value={formDescription}
            aria-label="Description"
            onChange={setFormDescription}
            className="w-full text-[11px]"
            placeholder="Description (optional)"
          />
          {saveScope.canChoose && formScope ? (
            <Picker
              mode="select"
              options={[
                { value: "user", label: t("secrets.scopePersonal") },
                { value: "workspace", label: t("secrets.scopeWorkspace") },
              ]}
              value={formScope}
              onChange={(value) => {
                if (value === "user" || value === "workspace") {
                  setFormScope(value);
                }
              }}
              aria-label={t("secrets.scopeLabel")}
              description={t(
                formScope === "user"
                  ? "secrets.scopePersonalDescription"
                  : "secrets.scopeWorkspaceDescription",
              )}
              className="text-[11px]"
            />
          ) : null}
          <div className="flex items-center justify-end gap-1.5">
            <Button
              type="button"
              intent="neutral"
              emphasis="outline"
              onClick={resetForm}
              className="rounded border border-border px-2 py-1 text-[10px] font-medium text-muted-foreground hover:text-foreground"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="default"
              intent="primary"
              emphasis="solid"
              onClick={handleAdd}
              disabled={
                !formName.trim() || !formValue.trim() || !formScope || formBusy
              }
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-medium disabled:opacity-40"
            >
              {formBusy ? (
                <IconLoader2 size={10} className="animate-spin" />
              ) : (
                "Save"
              )}
            </Button>
          </div>
          {formError && (
            <p className="text-[10px] text-destructive" role="alert">
              {formError}
            </p>
          )}
        </div>
      )}

      {loading && keys.length === 0 && <SettingsSkeleton lines={2} />}
      {loadFailed && (
        <div
          className="flex items-center gap-2 text-xs text-destructive"
          role="alert"
        >
          <span>{t("agentChat.common.chunkLoadFailed")}</span>
          <Button
            type="button"
            intent="neutral"
            emphasis="outline"
            onClick={reload}
          >
            {t("agentChat.common.retry")}
          </Button>
        </div>
      )}
      {!loading &&
        !loadFailed &&
        keys.length === 0 &&
        !showForm &&
        showEmptyState && (
          <p className="text-[10px] text-muted-foreground">
            No keys added yet.
          </p>
        )}
      {keys.length > 0 && (
        <div className="overflow-hidden rounded-md border border-border">
          {keys.map((key) => (
            <div
              key={adHocKeyId(key)}
              className="border-b border-border px-2.5 py-2 last:border-b-0"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <code className="text-[11px] font-medium text-foreground font-mono truncate">
                      {key.name}
                    </code>
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide",
                        key.source === "vault"
                          ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                          : key.source === "workspace"
                            ? "bg-primary/15 text-primary"
                            : "bg-accent/60 text-muted-foreground",
                      )}
                    >
                      {key.source === "vault"
                        ? t("secrets.sourceVault")
                        : key.source === "workspace"
                          ? "workspace"
                          : "personal"}
                    </span>
                  </div>
                  {key.description && (
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {key.description}
                    </p>
                  )}
                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                    <span>
                      Ending in{" "}
                      <code className="rounded bg-background px-1 py-0.5 text-foreground">
                        {key.last4}
                      </code>
                    </span>
                  </div>
                </div>
                <div className="shrink-0">
                  {/* Org rows are written by the Vault or Builder Connect;
                      the ad-hoc delete route never touches them. */}
                  {key.scope === "org" ? (
                    key.source === "vault" &&
                    vaultHref && (
                      <a
                        href={vaultHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={OUTLINE_LINK_CLASSNAME}
                      >
                        {t("secrets.openVault")}
                        <IconExternalLink size={10} />
                      </a>
                    )
                  ) : key.managedBy ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span
                          tabIndex={0}
                          aria-label={t("secrets.managedByOwner", {
                            owner: key.managedBy.owner,
                          })}
                          className="inline-flex p-1 text-muted-foreground"
                        >
                          <IconLock size={12} />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        {t("secrets.managedByOwner", {
                          owner: key.managedBy.owner,
                        })}
                      </TooltipContent>
                    </Tooltip>
                  ) : confirmDeleteId === adHocKeyId(key) ? (
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        intent="danger"
                        emphasis="solid"
                        onClick={() => handleDelete(key)}
                        disabled={deletingId === adHocKeyId(key)}
                        className="rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide bg-red-500/15 text-red-500 hover:bg-red-500/25 disabled:opacity-40"
                      >
                        {deletingId === adHocKeyId(key) ? (
                          <IconLoader2 size={10} className="animate-spin" />
                        ) : (
                          "Confirm"
                        )}
                      </Button>
                      <Button
                        type="button"
                        intent="neutral"
                        emphasis="solid"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide bg-accent/60 text-muted-foreground hover:text-foreground"
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          intent="danger"
                          emphasis="ghost"
                          onClick={() => setConfirmDeleteId(adHocKeyId(key))}
                          className="text-muted-foreground hover:text-red-500"
                        >
                          <IconTrash size={12} />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Delete</TooltipContent>
                    </Tooltip>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {toast && (
        <p
          className={`text-[10px] ${toast.kind === "ok" ? "text-green-500" : "text-red-500"}`}
          role={toast.kind === "err" ? "alert" : undefined}
        >
          {toast.text}
        </p>
      )}
    </div>
  );
}
