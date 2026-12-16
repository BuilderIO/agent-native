import {
  actionErrorCode,
  isTerminalActionError,
} from "@agent-native/core/client/hooks";
import { useCallback, useEffect, useRef, useState } from "react";

import type { InboxThreadsResult } from "../../../shared/inbox-threads";
import type { MailConnectionState } from "../../../shared/mail-connection-state";

// A lost or revoked provider connection needs a reconnect, not a retry. Both
// codes mean the same thing to the UI, so every terminal/reauth check treats
// them together instead of only recognising gmail_reconnect_required.
const RECONNECT_ERROR_CODES = new Set([
  "gmail_reconnect_required",
  "gmail_connection_unavailable",
]);

export function needsReconnectCode(code: string | undefined): boolean {
  return Boolean(code && RECONNECT_ERROR_CODES.has(code));
}

export type InboxConnectionResolutionInput = {
  enabled: boolean;
  mode?: "provider" | "local";
  blocked?: boolean;
  onTerminal?: (target: "summary" | "inbox") => void;
  scope: string;
  selectedAccountEmail: string;
  inbox: {
    data?: InboxThreadsResult | undefined;
    error?: unknown;
    isFetching?: boolean | undefined;
    refetch: () => Promise<{
      data?: InboxThreadsResult | undefined;
      error?: unknown;
    }>;
  };
  connection: {
    data?: MailConnectionState | undefined;
    error?: unknown;
    isPending?: boolean | undefined;
    isFetching?: boolean | undefined;
    refetch: () => Promise<unknown>;
  };
};
export type InboxConnectionResolution = {
  pending: boolean;
  error: boolean;
  retryAllowed: boolean;
  needsReauth: boolean;
  retry: () => Promise<void>;
};

export function useInboxConnectionResolution(
  input: InboxConnectionResolutionInput,
): InboxConnectionResolution | null {
  const activation = useRef({ scope: input.scope, generation: 0 });
  if (activation.current.scope !== input.scope)
    activation.current = {
      scope: input.scope,
      generation: activation.current.generation + 1,
    };
  const generation = activation.current.generation;
  const attemptKey = input.scope + "#" + generation;
  const mounted = useRef(true);
  const latest = useRef(input);
  latest.current = input;
  const attempted = useRef(new Set<string>());
  const stopped = useRef(new Set<string>());
  const reauthStopped = useRef(new Set<string>());
  const busy = useRef(new Set<string>());
  const [outcome, setOutcome] = useState<{
    scope: string;
    generation: number;
    pending: boolean;
    confirmedReauthAccount: string | null;
  } | null>(null);
  const [, notifyStop] = useState(0);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const localMode = input.mode === "local";
  const displayedLocalAccount =
    localMode &&
    input.inbox.data?.source === "gmail" &&
    "accountEmail" in input.inbox.data.connection
      ? input.inbox.data.connection.accountEmail
      : "";
  const attemptedReauth =
    !localMode &&
    attempted.current.has(attemptKey) &&
    input.inbox.data?.source === "gmail" &&
    input.inbox.data.connection.status === "needs_reauth";
  const displayedProviderReauthAccount =
    !localMode &&
    (!input.inbox.error || attemptedReauth) &&
    input.inbox.data?.source === "gmail" &&
    input.inbox.data.connection.status === "needs_reauth"
      ? input.inbox.data.connection.accountEmail
      : "";
  const accountForSummary =
    input.selectedAccountEmail.trim() ||
    displayedLocalAccount ||
    displayedProviderReauthAccount;
  const relevantAccounts =
    input.connection.data?.accounts.filter(
      (account) =>
        !accountForSummary ||
        account.accountEmail.trim().toLowerCase() ===
          accountForSummary.trim().toLowerCase(),
    ) ?? [];
  const localAccountUnsettled =
    localMode &&
    (Boolean(accountForSummary) ||
      !input.inbox.data ||
      input.inbox.data.connection.status === "not_connected") &&
    relevantAccounts.some((account) => account.status !== "connected");
  const statusOnlyReauth =
    !localMode &&
    !input.inbox.error &&
    input.inbox.data?.source === "gmail" &&
    input.inbox.data.connection.status === "needs_reauth";
  const transientProviderReauthError =
    !localMode &&
    Boolean(input.inbox.error) &&
    !isTerminalActionError(input.inbox.error) &&
    !needsReconnectCode(actionErrorCode(input.inbox.error)) &&
    input.inbox.data?.source === "gmail" &&
    input.inbox.data.connection.status === "needs_reauth" &&
    !attempted.current.has(attemptKey);
  const summaryNeedsReauth = needsReconnectCode(
    actionErrorCode(input.connection.error),
  );
  const negative =
    input.enabled &&
    ((input.inbox.data?.source === "gmail" &&
      (input.inbox.data.connection.status === "not_connected" ||
        (localMode &&
          input.inbox.data.connection.status === "needs_reauth"))) ||
      (localMode && !input.inbox.data) ||
      statusOnlyReauth ||
      attemptedReauth ||
      transientProviderReauthError ||
      localAccountUnsettled ||
      summaryNeedsReauth);
  const terminal = Boolean(
    input.enabled &&
    ((negative &&
      input.inbox.error &&
      isTerminalActionError(input.inbox.error)) ||
      ((negative || localMode) &&
        input.connection.error &&
        isTerminalActionError(input.connection.error))),
  );
  const newlyStopped = terminal && !stopped.current.has(input.scope);
  if (newlyStopped) {
    stopped.current.add(input.scope);
    if (
      needsReconnectCode(actionErrorCode(input.inbox.error)) ||
      summaryNeedsReauth
    )
      reauthStopped.current.add(input.scope);
    input.onTerminal?.(
      input.connection.error && isTerminalActionError(input.connection.error)
        ? "summary"
        : "inbox",
    );
  }
  useEffect(() => {
    if (newlyStopped) notifyStop((revision) => revision + 1);
  }, [newlyStopped]);
  const current = useCallback(
    () =>
      mounted.current &&
      activation.current.scope === input.scope &&
      activation.current.generation === generation &&
      latest.current.enabled &&
      latest.current.mode === input.mode,
    [generation, input.mode, input.scope],
  );
  const summaryPending = Boolean(
    input.connection.isPending ||
    input.connection.isFetching ||
    (!input.connection.data && !input.connection.error),
  );
  const connected = relevantAccounts.some(
    (account) => account.status === "connected",
  );
  const shouldReconcile =
    connected ||
    (statusOnlyReauth &&
      Boolean(input.selectedAccountEmail.trim()) &&
      relevantAccounts.length === 0);
  const implicitMissingReauth =
    (statusOnlyReauth || attemptedReauth) &&
    !input.selectedAccountEmail.trim() &&
    relevantAccounts.length === 0;
  const checking = relevantAccounts.some(
    (account) => account.status === "checking",
  );
  const needsReauth =
    relevantAccounts.some((account) => account.status === "needs_reauth") ||
    // A reconnect code on the inbox read means the connection is gone, not
    // transient: show Reconnect Gmail instead of a generic Try again. A plain
    // 503 without a reconnect code stays retryable (cached needs-reauth data
    // must not flip a transient failure back to Reconnect).
    needsReconnectCode(actionErrorCode(input.inbox.error)) ||
    summaryNeedsReauth;
  const summaryFailed = Boolean(
    input.connection.error ||
    relevantAccounts.some(
      (account) => account.status === "error" || account.status === "disabled",
    ),
  );
  const inboxFailed = Boolean(input.inbox.error);
  const stoppedHere = stopped.current.has(input.scope);
  const ownOutcome =
    outcome?.scope === input.scope && outcome.generation === generation
      ? outcome
      : null;
  const run = useCallback(
    async (target: "summary" | "inbox") => {
      const scope = input.scope;
      if (
        !current() ||
        (localMode && target === "inbox") ||
        latest.current.blocked ||
        stopped.current.has(scope) ||
        busy.current.has(scope)
      )
        return;
      busy.current.add(scope);
      if (target === "inbox") attempted.current.add(attemptKey);
      setOutcome({
        scope,
        generation,
        pending: true,
        confirmedReauthAccount: null,
      });
      let confirmedReauthAccount: string | null = null;
      try {
        let result: unknown;
        if (target === "summary")
          result = await latest.current.connection.refetch();
        else {
          const inboxResult = await latest.current.inbox.refetch();
          result = inboxResult;
          if (
            !inboxResult.error &&
            inboxResult.data?.source === "gmail" &&
            inboxResult.data.connection.status === "needs_reauth" &&
            inboxResult.data.connection.accountEmail.trim().toLowerCase() ===
              accountForSummary.trim().toLowerCase()
          )
            confirmedReauthAccount = inboxResult.data.connection.accountEmail;
        }
        const error =
          result && typeof result === "object" && "error" in result
            ? result.error
            : null;
        if (error && isTerminalActionError(error)) {
          stopped.current.add(scope);
          if (needsReconnectCode(actionErrorCode(error)))
            reauthStopped.current.add(scope);
          input.onTerminal?.(target);
          if (mounted.current) notifyStop((revision) => revision + 1);
        }
      } catch (error) {
        if (isTerminalActionError(error)) {
          stopped.current.add(scope);
          if (needsReconnectCode(actionErrorCode(error)))
            reauthStopped.current.add(scope);
          input.onTerminal?.(target);
          if (mounted.current) notifyStop((revision) => revision + 1);
        }
      } finally {
        busy.current.delete(scope);
        if (
          mounted.current &&
          activation.current.scope === scope &&
          activation.current.generation === generation
        )
          setOutcome({
            scope,
            generation,
            pending: false,
            confirmedReauthAccount,
          });
      }
    },
    [
      accountForSummary,
      attemptKey,
      current,
      generation,
      input.onTerminal,
      input.scope,
      localMode,
    ],
  );
  useEffect(() => {
    if (
      localMode ||
      !negative ||
      !shouldReconcile ||
      summaryPending ||
      summaryFailed ||
      inboxFailed ||
      stoppedHere ||
      input.inbox.isFetching ||
      attempted.current.has(attemptKey)
    )
      return;
    void run("inbox");
  }, [
    shouldReconcile,
    inboxFailed,
    input.inbox.isFetching,
    input.scope,
    localMode,
    negative,
    run,
    stoppedHere,
    summaryFailed,
    summaryPending,
  ]);
  const retry = useCallback(async () => {
    if (
      !current() ||
      latest.current.blocked ||
      stopped.current.has(input.scope)
    )
      return;
    await run(
      localMode ||
        summaryFailed ||
        needsReauth ||
        implicitMissingReauth ||
        Boolean(ownOutcome?.confirmedReauthAccount)
        ? "summary"
        : "inbox",
    );
  }, [
    current,
    implicitMissingReauth,
    input.scope,
    localMode,
    needsReauth,
    ownOutcome?.confirmedReauthAccount,
    run,
    summaryFailed,
  ]);
  if (!input.enabled) return null;
  if (stoppedHere || input.blocked)
    return {
      pending: false,
      error: true,
      retryAllowed: false,
      needsReauth: reauthStopped.current.has(input.scope),
      retry,
    };
  if (!negative) return null;
  if (localMode && inboxFailed && !summaryFailed && !summaryPending)
    return null;
  if (
    summaryPending ||
    checking ||
    ownOutcome?.pending ||
    // An unrelated list read must not hide an authoritative reconnect result.
    (shouldReconcile && input.inbox.isFetching && !needsReauth)
  )
    return {
      pending: true,
      error: false,
      retryAllowed: false,
      needsReauth: false,
      retry,
    };
  if (implicitMissingReauth && !summaryFailed)
    return {
      pending: false,
      error: true,
      retryAllowed: true,
      needsReauth: true,
      retry,
    };
  if (summaryFailed || inboxFailed)
    return {
      pending: false,
      error: true,
      retryAllowed: true,
      needsReauth,
      retry,
    };
  if (
    (!connected && needsReauth) ||
    implicitMissingReauth ||
    (statusOnlyReauth &&
      ownOutcome?.confirmedReauthAccount?.trim().toLowerCase() ===
        accountForSummary.trim().toLowerCase())
  )
    return {
      pending: false,
      error: true,
      retryAllowed: true,
      needsReauth: true,
      retry,
    };
  if (!shouldReconcile) return null;
  if (localMode)
    return {
      pending: true,
      error: false,
      retryAllowed: false,
      needsReauth: false,
      retry,
    };
  if (!attempted.current.has(attemptKey))
    return {
      pending: true,
      error: false,
      retryAllowed: false,
      needsReauth: false,
      retry,
    };
  // A positive summary is not proof that the Inbox adopted a connected result.
  return {
    pending: false,
    error: true,
    retryAllowed: true,
    needsReauth: false,
    retry,
  };
}
