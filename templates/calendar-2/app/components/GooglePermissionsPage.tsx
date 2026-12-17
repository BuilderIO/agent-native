import { agentNativePath } from "@agent-native/core/client/api-path";
import { useT } from "@agent-native/core/client/i18n";
import { workspaceProviderOAuthUrl } from "@agent-native/core/client/integrations";
import { sonnerToast } from "@/components/ui/sonner";
import { IconCheck, IconExternalLink } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  useActionMutation,
  useActionQuery,
  useSession,
} from "@/lib/calendar-action-hooks";
import { calendarConnectReturnPath } from "@/lib/calendar-connect-return";
import {
  probeGoogleConsentStart,
  startGoogleCalendarConnect,
  type GoogleConsentStartOutcome,
} from "@/lib/calendar-google-connect";

const permissionRows = [324, 288, 252, 324, 288];
const permissionHelpUrl =
  "https://www.agent-native.com/docs/template-calendar-features#connect-your-calendar";

type ScopeStatus = "granted" | "missing" | "unknown";
type ConnectionStatus =
  | "connected"
  | "not_connected"
  | "needs_grant"
  | "needs_reauth"
  | "error"
  | "disabled"
  | "checking";
type ScopeCapabilities = {
  eventRead: ScopeStatus;
  eventWrite: ScopeStatus;
  calendarList: ScopeStatus;
};
type GoogleConnection = {
  id: string;
  label: string;
  accountLabel: string | null;
  accountEmail?: string | null;
  status: ConnectionStatus;
  grantedToApp: boolean;
  canReconnect: boolean;
  reconnectScope: "user" | "organization" | "app" | null;
  scopeCapabilities: ScopeCapabilities;
};
export type GoogleConnectionStatus = {
  status: ConnectionStatus;
  connected: boolean;
  canGrant: boolean;
  connections: GoogleConnection[];
};

type GooglePermissionsPageProps = {
  connectionStatus?: GoogleConnectionStatus | null;
};

const scopeRows: Array<{
  key: keyof ScopeCapabilities;
  labelKey:
    | "calendarStudio.eventReadScope"
    | "calendarStudio.eventWriteScope"
    | "calendarStudio.calendarVisibilityScope";
}> = [
  { key: "eventRead", labelKey: "calendarStudio.eventReadScope" },
  { key: "eventWrite", labelKey: "calendarStudio.eventWriteScope" },
  { key: "calendarList", labelKey: "calendarStudio.calendarVisibilityScope" },
];

function PermissionPreviewRows() {
  return (
    <div className="google-permissions-illustration" aria-hidden="true">
      <div className="google-permissions-illustration-inner">
        {permissionRows.map((width, index) => (
          <div className="google-permissions-row" key={`${width}-${index}`}>
            <span className="google-permissions-row-bar" style={{ width }} />
            <span className="google-permissions-row-check">
              <IconCheck size={14} stroke={2.4} />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function leaveAppInPopup(url: string) {
  window.location.assign(url);
}

export function GooglePermissionsPage({
  connectionStatus: providedConnectionStatus,
}: GooglePermissionsPageProps = {}) {
  const t = useT();
  const session = useSession();
  const sessionEmail = session.session?.email ?? null;
  const search =
    typeof window === "undefined"
      ? new URLSearchParams()
      : new URLSearchParams(window.location.search);
  const inOAuthPopup = search.get("oauthPopup") === "1";
  const inAddAccountFlow = search.get("intent") === "add-account";
  const shouldLoadConnection =
    !inAddAccountFlow &&
    providedConnectionStatus === undefined &&
    session.status === "authenticated" &&
    sessionEmail !== null;
  const connectionQuery = useActionQuery<GoogleConnectionStatus | null>(
    "get-google-calendar-connection",
    {},
    {
      enabled: shouldLoadConnection,
      queryKeyScope: [sessionEmail],
      staleTime: 0,
      refetchOnMount: "always",
    },
  );
  const connectionStatus =
    providedConnectionStatus === undefined
      ? connectionQuery.data
      : (providedConnectionStatus ?? undefined);
  const grantMutation = useActionMutation<
    { connectionId: string; granted: true },
    { connectionId: string }
  >("grant-google-calendar-access", {
    onSuccess: () =>
      shouldLoadConnection
        ? connectionQuery.refetch({ cancelRefetch: false })
        : undefined,
  });
  const [grantFailed, setGrantFailed] = useState(false);
  const [grantingConnectionId, setGrantingConnectionId] = useState<
    string | null
  >(null);
  const [grantedHere, setGrantedHere] = useState(false);
  const grantingRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const hasMissingScope = (connection: GoogleConnection) =>
    Object.values(connection.scopeCapabilities).includes("missing");
  const needsReconnect = (connection: GoogleConnection) =>
    connection.status === "needs_reauth" ||
    connection.status === "error" ||
    connection.status === "not_connected" ||
    hasMissingScope(connection);
  const recoveryConnections =
    connectionStatus?.connections.filter(
      (connection) =>
        connection.status !== "connected" ||
        !connection.grantedToApp ||
        hasMissingScope(connection),
    ) ?? [];
  const scopeStatusLabel = (status: ScopeStatus) =>
    status === "granted"
      ? t("calendarStudio.scopeGranted")
      : status === "missing"
        ? t("calendarStudio.scopeMissing")
        : t("calendarStudio.scopeUnknown");

  // The add-account dialog opens this page as an OAuth popup ("?oauthPopup=1").
  // In that mode the OAuth round trip must return to the framework completion
  // page, which posts the completion message to the opener and closes this tab.
  // Returning here instead (the old behaviour) left the permissions tab open
  // and the add-account dialog stuck on "Connect Google Calendar" forever.
  // The opener's completion id: the completion page records it in storage, which reaches the
  // opener even after the provider's consent page severs `window.opener`.
  const popupResume =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("resume")
      : null;

  // Every consent start from this page goes through here, so the scopes-prompt
  // Continue (which runs the reconnect scope) lands on the completion page just
  // like the plain Continue does. Both are the same popup when the dialog
  // opened it.
  const [consentFailure, setConsentFailure] =
    useState<GoogleConsentStartOutcome | null>(null);
  const consentUnavailable = consentFailure === "not-configured";
  const consentStartingRef = useRef(false);

  const startGoogleConsent = async (
    scope: "user" | "organization" | "app",
    targetAccountEmail?: string | null,
  ) => {
    if (consentStartingRef.current) return;
    const normalizedTarget = targetAccountEmail?.trim() || undefined;
    const target = normalizedTarget
      ? { targetAccountEmail: normalizedTarget }
      : {};
    const returnPath = calendarConnectReturnPath();
    const consentUrl = workspaceProviderOAuthUrl(
      "google_calendar",
      inOAuthPopup
        ? {
            appId: "calendar-2",
            scope,
            ...target,
            serverReturnPath: `/_agent-native/oauth/popup?complete=workspace-connection${popupResume ? `&resume=${encodeURIComponent(popupResume)}` : ""}`,
          }
        : { appId: "calendar-2", scope, ...target, returnPath },
    );
    if (!inOAuthPopup && window.top !== window.self) {
      setConsentFailure(null);
      startGoogleCalendarConnect({ scope, ...target, returnPath }, () => {
        sonnerToast.error(t("calendarStudio.googleConnectPopupBlocked"));
      });
      return;
    }
    consentStartingRef.current = true;
    setConsentFailure(null);
    let outcome: GoogleConsentStartOutcome;
    try {
      outcome = await probeGoogleConsentStart(consentUrl);
    } finally {
      consentStartingRef.current = false;
    }
    if (!mountedRef.current) return;
    if (outcome !== "ok") {
      setConsentFailure(outcome);
      return;
    }
    if (!inOAuthPopup) {
      startGoogleCalendarConnect({ scope, ...target, returnPath }, () =>
        sonnerToast.error(t("calendarStudio.googleConnectPopupBlocked")),
      );
      return;
    }
    leaveAppInPopup(consentUrl);
  };

  const consentFailureNote =
    consentFailure === "not-configured" ? (
      <div
        className="google-permissions-consent-failure"
        role="alert"
        data-consent-failure="not-configured"
      >
        <p className="google-permissions-scope-hint">
          {t("calendarStudio.googleConnectNotConfigured")}
        </p>
        <p className="google-permissions-scope-hint">
          {t("calendarStudio.googleConnectNotConfiguredHint")}
        </p>
        {inOAuthPopup ? (
          <Button
            className="google-permissions-consent-back"
            type="button"
            variant="ghost"
            onClick={() => window.close()}
          >
            {t("calendarStudio.googleBackToCalendar")}
          </Button>
        ) : (
          <Button
            asChild
            className="google-permissions-consent-back"
            variant="ghost"
          >
            <a href={calendarConnectReturnPath()}>
              {t("calendarStudio.googleBackToCalendar")}
            </a>
          </Button>
        )}
      </div>
    ) : consentFailure === "retry" ? (
      <div
        className="google-permissions-consent-failure"
        role="alert"
        data-consent-failure="retry"
      >
        <p className="google-permissions-scope-hint">
          {t("calendarStudio.googleConnectStartFailed")}
        </p>
        <p className="google-permissions-scope-hint">
          {t("calendarStudio.googleConnectStartFailedHint")}
        </p>
        {inOAuthPopup ? (
          <Button
            className="google-permissions-consent-back"
            type="button"
            variant="ghost"
            onClick={() => window.close()}
          >
            {t("calendarStudio.googleBackToCalendar")}
          </Button>
        ) : (
          <Button
            asChild
            className="google-permissions-consent-back"
            variant="ghost"
          >
            <a href={calendarConnectReturnPath()}>
              {t("calendarStudio.googleBackToCalendar")}
            </a>
          </Button>
        )}
      </div>
    ) : null;

  const continueToGooglePermissions = () => {
    void startGoogleConsent("user");
  };

  const reconnectGoogleCalendar = (connection: GoogleConnection) => {
    if (!connection.canReconnect) return;
    void startGoogleConsent(
      connection.reconnectScope ?? "user",
      connection.accountEmail,
    );
  };

  const grantGoogleCalendarAccess = async (connectionId: string) => {
    if (!connectionStatus?.canGrant || grantingRef.current !== null) return;
    grantingRef.current = connectionId;
    setGrantingConnectionId(connectionId);
    setGrantFailed(false);
    try {
      await grantMutation.mutateAsync({ connectionId });
      if (mountedRef.current) {
        setGrantedHere(true);
        sonnerToast(t("calendarStudio.accessGranted"));
      }
    } catch {
      if (mountedRef.current) {
        setGrantFailed(true);
        sonnerToast.error(t("calendarStudio.grantingAccessFailed"), {
          description: t("calendarStudio.accessWasNotGranted"),
        });
      }
    } finally {
      grantingRef.current = null;
      if (mountedRef.current) {
        setGrantingConnectionId(null);
      }
    }
  };

  const connectionStatusLabel = (connection: GoogleConnection) => {
    if (connection.status === "needs_reauth" || hasMissingScope(connection)) {
      if (
        connection.scopeCapabilities.eventRead === "granted" &&
        connection.scopeCapabilities.eventWrite === "granted" &&
        connection.scopeCapabilities.calendarList === "missing"
      ) {
        return t("calendarStudio.connectionCalendarVisibilityMissing");
      }
      return t("calendarStudio.connectionReauth");
    }
    if (connection.status === "error")
      return t("calendarStudio.connectionError");
    if (connection.status === "disabled")
      return t("calendarStudio.connectionDisabled");
    if (connection.status === "checking")
      return t("calendarStudio.checkingConnection");
    if (connection.status === "connected" && !connection.grantedToApp)
      return t("calendarStudio.connectionGrantNeeded");
    return t("calendarStudio.connectionUnavailable");
  };

  const renderRecoveryAccount = (connection: GoogleConnection) => (
    <section
      className="google-permissions-recovery-account"
      data-connection-status={connection.status}
      key={connection.id}
      aria-label={connection.accountLabel ?? connection.label}
    >
      <div className="google-permissions-recovery-account-header">
        <div>
          <h2>{connection.accountLabel ?? connection.label}</h2>
          <p>{connectionStatusLabel(connection)}</p>
        </div>
        {connection.status === "connected" &&
        !connection.grantedToApp &&
        !hasMissingScope(connection) ? (
          connectionStatus?.canGrant === true ? (
            <Button
              className="google-permissions-reconnect"
              type="button"
              variant="outline"
              disabled={grantingConnectionId === connection.id}
              aria-busy={grantingConnectionId === connection.id}
              onClick={() => void grantGoogleCalendarAccess(connection.id)}
            >
              {grantingConnectionId === connection.id
                ? t("calendarStudio.grantingCalendarAccess")
                : t("calendarStudio.grantCalendarAccess")}
            </Button>
          ) : (
            <p className="google-permissions-admin-hint">
              {t("calendarStudio.connectionGrantAdminOnly")}
            </p>
          )
        ) : connection.canReconnect && needsReconnect(connection) ? (
          <Button
            className="google-permissions-reconnect"
            type="button"
            variant="outline"
            disabled={consentUnavailable}
            onClick={() => reconnectGoogleCalendar(connection)}
          >
            {t("calendarStudio.reconnectGoogleCalendar")}
          </Button>
        ) : needsReconnect(connection) ? (
          <p className="google-permissions-admin-hint">
            {!connection.grantedToApp && hasMissingScope(connection)
              ? t("calendarStudio.connectionReconnectGrantPrerequisite")
              : t("calendarStudio.connectionReconnectAdminOnly")}
          </p>
        ) : null}
      </div>
      <ul
        className="google-permissions-scopes"
        aria-label={t("calendarStudio.recordedPermissionScopes")}
      >
        {scopeRows.map(({ key, labelKey }) => {
          const status = connection.scopeCapabilities[key];
          const label = scopeStatusLabel(status);
          return (
            <li
              className="google-permissions-scope"
              aria-label={`${t(labelKey)}: ${label}`}
              data-scope-status={status}
              key={key}
            >
              <span>{t(labelKey)}</span>
              <span data-scope-status={status}>{label}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );

  const recoveryPopupResolved =
    inOAuthPopup &&
    !inAddAccountFlow &&
    grantedHere &&
    Boolean(connectionStatus?.connections.length) &&
    recoveryConnections.length === 0;
  useEffect(() => {
    if (!recoveryPopupResolved) return;
    leaveAppInPopup(
      agentNativePath(
        `/_agent-native/oauth/popup?complete=workspace-connection${popupResume ? `&resume=${encodeURIComponent(popupResume)}` : ""}`,
      ),
    );
  }, [popupResume, recoveryPopupResolved]);

  const checkingConnection =
    recoveryPopupResolved ||
    (!inAddAccountFlow &&
      providedConnectionStatus === undefined &&
      (session.status === "loading" ||
        (shouldLoadConnection && connectionQuery.isPending && inOAuthPopup)));
  if (checkingConnection) {
    return (
      <main className="google-permissions-page">
        <section
          className="google-permissions-panel google-permissions-status-panel"
          aria-label={t("calendarStudio.checkingConnection")}
          aria-busy="true"
        >
          <div className="google-permissions-status-skeleton" />
        </section>
      </main>
    );
  }

  if (
    !inAddAccountFlow &&
    ((shouldLoadConnection && connectionQuery.isError) ||
      (providedConnectionStatus === undefined &&
        session.status === "unavailable") ||
      (shouldLoadConnection &&
        !connectionQuery.isPending &&
        connectionStatus == null))
  ) {
    return (
      <main className="google-permissions-page">
        <section className="google-permissions-panel google-permissions-status-panel">
          <p className="google-permissions-status-message" role="status">
            {t("calendarStudio.connectionCouldNotLoad")}
          </p>
          <footer className="google-permissions-status-footer">
            <Button
              className="google-permissions-continue"
              type="button"
              size="lg"
              onClick={() => {
                if (session.status === "unavailable") session.retry();
                else void connectionQuery.refetch();
              }}
            >
              {t("calendarStudio.retry")}
            </Button>
          </footer>
        </section>
      </main>
    );
  }

  const scopePromptConnections = recoveryConnections.filter(
    (connection) =>
      connection.status === "connected" &&
      connection.grantedToApp &&
      hasMissingScope(connection) &&
      connection.canReconnect,
  );
  const otherRecoveryConnections = recoveryConnections.filter(
    (connection) => !scopePromptConnections.includes(connection),
  );
  if (!inAddAccountFlow && scopePromptConnections.length > 0) {
    const showScopeAccountHeader =
      scopePromptConnections.length > 1 || otherRecoveryConnections.length > 0;
    return (
      <main className="google-permissions-page">
        <section
          className="google-permissions-panel"
          aria-labelledby="google-permissions-title"
        >
          <header className="google-permissions-copy">
            <h1 id="google-permissions-title">
              {t("calendarStudio.googleScopesPromptTitle")}
            </h1>
            <p>
              {t("calendarStudio.googlePermissionsBodyBeforeEmphasis")}
              <strong>
                {t("calendarStudio.googlePermissionsBodyEmphasis")}
              </strong>
              {t("calendarStudio.googlePermissionsBodyAfterEmphasis")}{" "}
              <a
                className="google-permissions-learn-link google-permissions-help-link"
                href={permissionHelpUrl}
                rel="noreferrer"
                target="_blank"
              >
                {t("calendarStudio.googleScopesLearnPermissions")}
                <IconExternalLink
                  aria-hidden="true"
                  className="google-permissions-help-icon"
                  size={12}
                  stroke={1.75}
                />
              </a>
            </p>
          </header>
          <PermissionPreviewRows />
          {!showScopeAccountHeader ? (
            <footer className="google-permissions-footer">
              <Button
                className="google-permissions-reconnect google-permissions-continue"
                type="button"
                size="lg"
                disabled={consentUnavailable}
                onClick={() =>
                  reconnectGoogleCalendar(scopePromptConnections[0]!)
                }
              >
                {t("calendarStudio.googleContinueToPermissions")}
              </Button>
            </footer>
          ) : (
            <div className="google-permissions-recovery-list">
              {scopePromptConnections.map((connection) => (
                <section
                  className="google-permissions-recovery-account"
                  data-connection-status={connection.status}
                  key={connection.id}
                  aria-label={connection.accountLabel ?? connection.label}
                >
                  <div className="google-permissions-recovery-account-header">
                    <h2>{connection.accountLabel ?? connection.label}</h2>
                  </div>
                  <Button
                    className="google-permissions-reconnect"
                    type="button"
                    disabled={consentUnavailable}
                    onClick={() => reconnectGoogleCalendar(connection)}
                  >
                    {t("calendarStudio.googleContinueToPermissions")}
                  </Button>
                </section>
              ))}
            </div>
          )}
          {otherRecoveryConnections.length > 0 ? (
            <div className="google-permissions-recovery-list">
              {otherRecoveryConnections.map(renderRecoveryAccount)}
            </div>
          ) : null}
          {grantFailed ? (
            <p className="google-permissions-scope-hint" role="alert">
              {t("calendarStudio.connectionGrantFailed")}
            </p>
          ) : null}
          {consentFailureNote}
        </section>
      </main>
    );
  }

  if (!inAddAccountFlow && recoveryConnections.length > 0) {
    return (
      <main className="google-permissions-page">
        <section
          className="google-permissions-panel google-permissions-recovery-panel"
          aria-labelledby="google-permissions-title"
        >
          <header className="google-permissions-copy">
            <h1 id="google-permissions-title">
              {t("calendarStudio.connectionNeedsAttention")}
            </h1>
          </header>
          <div className="google-permissions-recovery-list">
            {recoveryConnections.map(renderRecoveryAccount)}
          </div>
          {grantFailed ? (
            <p className="google-permissions-scope-hint" role="alert">
              {t("calendarStudio.connectionGrantFailed")}
            </p>
          ) : null}
          {consentFailureNote}
          <p className="google-permissions-scope-hint">
            {t("calendarStudio.recordedPermissionScopeHint")}
          </p>
        </section>
      </main>
    );
  }

  if (
    connectionStatus?.connections.length &&
    !inOAuthPopup &&
    !inAddAccountFlow
  ) {
    return (
      <main className="google-permissions-page">
        <section
          className="google-permissions-panel google-permissions-status-panel google-permissions-connected-panel"
          aria-labelledby="google-permissions-title"
        >
          <h1
            className="google-permissions-connected-title"
            id="google-permissions-title"
          >
            {t("calendarStudio.googleCalendarConnected")}
          </h1>
          <ul className="google-permissions-connected-accounts">
            {connectionStatus.connections.map((connection) => (
              <li key={connection.id}>
                {connection.accountLabel ?? connection.label}
              </li>
            ))}
          </ul>
          <footer className="google-permissions-status-footer">
            <Button asChild className="google-permissions-continue" size="lg">
              <a
                className="google-permissions-back-to-calendar"
                href={calendarConnectReturnPath()}
              >
                {t("calendarStudio.googleBackToCalendar")}
              </a>
            </Button>
          </footer>
        </section>
      </main>
    );
  }

  return (
    <main className="google-permissions-page">
      <section
        className="google-permissions-panel"
        aria-labelledby="google-permissions-title"
      >
        <header className="google-permissions-copy">
          <h1 id="google-permissions-title">
            {t("calendarStudio.googlePermissionsTitle")}
          </h1>
          <p>
            {t("calendarStudio.googlePermissionsBodyBeforeEmphasis")}
            <strong>{t("calendarStudio.googlePermissionsBodyEmphasis")}</strong>
            {t("calendarStudio.googlePermissionsBodyAfterEmphasis")}{" "}
            <a
              className="google-permissions-help-link"
              href={permissionHelpUrl}
              target="_blank"
              rel="noreferrer"
            >
              {t("calendarStudio.googleScopesLearnPermissions")}
              <IconExternalLink
                aria-hidden="true"
                className="google-permissions-help-icon"
                size={12}
                stroke={1.75}
              />
            </a>
          </p>
        </header>

        <PermissionPreviewRows />

        {consentFailureNote}
        <footer className="google-permissions-footer">
          <Button
            className="google-permissions-continue"
            type="button"
            size="lg"
            disabled={consentUnavailable}
            onClick={continueToGooglePermissions}
          >
            {t("calendarStudio.googlePermissionsContinue")}
          </Button>
        </footer>
      </section>
    </main>
  );
}
