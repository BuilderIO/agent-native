import { useEffect, useReducer, useRef, useState } from "react";

import type { MailConnectionState } from "../../../shared/mail-connection-state";
import { useActionMutation, useActionQuery } from "../../lib/mail-action-hooks";

type SavedAccount = { accountEmail: string | null };

export function useRememberedMailAccount(input: {
  viewerKey: string | null;
  sampleMode: boolean;
  selectedAccountEmail: string;
  connectionState: MailConnectionState | undefined;
  connectionPending: boolean;
  connectionPlaceholder?: boolean;
  updateParams: (updates: Record<string, string | null>) => void;
}) {
  const enabled = Boolean(input.viewerKey) && !input.sampleMode;
  const saved = useActionQuery<SavedAccount>(
    "get-last-used-mail-account",
    {},
    {
      method: "GET",
      enabled,
      queryKeyScope: [input.viewerKey],
      staleTime: 0,
      retry: false,
    },
  );
  const { mutateAsync } = useActionMutation<
    SavedAccount,
    { accountEmail: string }
  >("remember-mail-account", {
    skipActionQueryInvalidation: true,
    retry: false,
  });
  const latest = useRef(input);
  latest.current = input;
  const latestSavedFetching = useRef(saved.isFetching);
  latestSavedFetching.current = saved.isFetching;
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const attempt = useRef<string | null>(null);
  const [retryEpoch, retrySave] = useReducer((value: number) => value + 1, 0);
  const [dismissedError, dismiss] = useState<unknown>(null);
  const [remembered, setRemembered] = useState<{
    viewerKey: string;
    accountEmail: string;
  } | null>(null);
  const [confirmed, setConfirmed] = useState<{
    viewerKey: string;
    accountEmail: string;
    confirmedAt: number;
    awaitingInFlightRead: boolean;
  } | null>(null);
  const [failure, setFailure] = useState<{
    viewerKey: string;
    accountEmail: string;
    error: unknown;
  } | null>(null);
  const selected = input.selectedAccountEmail.trim().toLowerCase();
  const connectionVerified =
    !input.connectionPending && !input.connectionPlaceholder;
  const available =
    input.connectionState?.accounts.filter(
      (account) =>
        account.status === "connected" || account.status === "needs_reauth",
    ) ?? [];
  const requestedAccountExists = Boolean(
    input.connectionState?.accounts.some(
      (account) => account.accountEmail.trim().toLowerCase() === selected,
    ),
  );
  const rejectUnknownSelection = Boolean(
    enabled &&
    selected &&
    connectionVerified &&
    input.connectionState &&
    !requestedAccountExists,
  );
  const currentConfirmation =
    confirmed?.viewerKey === input.viewerKey &&
    (confirmed.awaitingInFlightRead ||
      saved.dataUpdatedAt <= confirmed.confirmedAt)
      ? confirmed
      : null;
  const previous =
    remembered?.viewerKey === input.viewerKey && currentConfirmation
      ? remembered.accountEmail
      : saved.data?.accountEmail;
  const savedReady =
    saved.data !== undefined &&
    !saved.isPending &&
    !saved.isFetching &&
    !saved.error;
  const previousAccount = previous
    ? available.find(
        (account) =>
          account.accountEmail.toLowerCase() === previous.toLowerCase(),
      )
    : undefined;
  const defaultAccount =
    savedReady &&
    !previousAccount &&
    available.length === 1 &&
    available[0]?.status === "connected" &&
    !input.connectionState?.accounts.some(
      (account) => account.status === "checking",
    )
      ? available[0].accountEmail
      : undefined;
  const restore =
    !selected && savedReady
      ? (previousAccount?.accountEmail ?? defaultAccount)
      : undefined;
  const checkingSavedAccount =
    !selected &&
    input.connectionState?.accounts.some(
      (account) =>
        account.status === "checking" &&
        (!previous ||
          account.accountEmail.toLowerCase() === previous.toLowerCase() ||
          available.length === 0),
    );

  useEffect(() => {
    if (rejectUnknownSelection)
      input.updateParams({
        account: null,
        thread: null,
        selected: null,
        sample: null,
      });
  }, [input.updateParams, rejectUnknownSelection]);

  useEffect(() => {
    if (enabled && connectionVerified && restore)
      input.updateParams({ account: restore });
  }, [enabled, connectionVerified, input.updateParams, restore]);

  useEffect(() => {
    if (!confirmed?.awaitingInFlightRead || saved.isFetching) return;
    setConfirmed((prev) =>
      prev && prev.awaitingInFlightRead
        ? {
            ...prev,
            awaitingInFlightRead: false,
            confirmedAt: Math.max(prev.confirmedAt, saved.dataUpdatedAt),
          }
        : prev,
    );
  }, [confirmed?.awaitingInFlightRead, saved.dataUpdatedAt, saved.isFetching]);

  const serverAccount =
    currentConfirmation?.accountEmail ?? saved.data?.accountEmail;
  const savedMatchesSelected = Boolean(
    selected &&
    !saved.error &&
    serverAccount?.trim().toLowerCase() === selected,
  );

  useEffect(() => {
    const viewerKey = input.viewerKey;
    const connected = available.some(
      (account) =>
        account.status === "connected" &&
        account.accountEmail.toLowerCase() === selected,
    );
    if (
      !enabled ||
      !connectionVerified ||
      !viewerKey ||
      !selected ||
      !connected
    )
      return;
    const key = JSON.stringify([viewerKey, selected]);
    if (savedMatchesSelected) {
      attempt.current = null;
      return;
    }
    if (attempt.current === key) return;
    attempt.current = key;
    // Serialize writes so a slow previous account cannot overwrite a newer
    // choice. Recheck the actor and selection before each queued request.
    queue.current = queue.current
      .catch(() => {})
      .then(async () => {
        const current = latest.current;
        if (
          !mounted.current ||
          current.viewerKey !== viewerKey ||
          current.sampleMode ||
          current.connectionPending ||
          current.connectionPlaceholder ||
          current.selectedAccountEmail.trim().toLowerCase() !== selected ||
          !current.connectionState?.accounts.some(
            (account) =>
              account.status === "connected" &&
              account.accountEmail.toLowerCase() === selected,
          )
        ) {
          if (attempt.current === key) attempt.current = null;
          return;
        }
        try {
          const result = await mutateAsync({ accountEmail: selected });
          if (
            mounted.current &&
            latest.current.viewerKey === viewerKey &&
            latest.current.selectedAccountEmail.trim().toLowerCase() ===
              selected &&
            result.accountEmail
          ) {
            setRemembered({ viewerKey, accountEmail: result.accountEmail });
            setFailure(null);
          }
          // oxlint-disable-next-line typescript/no-unnecessary-condition -- mounted.current can change across await
          if (mounted.current && result.accountEmail)
            setConfirmed({
              viewerKey,
              accountEmail: result.accountEmail,
              confirmedAt: Date.now(),
              awaitingInFlightRead: latestSavedFetching.current,
            });
        } catch (error) {
          if (
            mounted.current &&
            latest.current.viewerKey === viewerKey &&
            latest.current.selectedAccountEmail.trim().toLowerCase() ===
              selected
          )
            setFailure({ viewerKey, accountEmail: selected, error });
        }
      });
  }, [
    enabled,
    input.viewerKey,
    input.connectionState,
    connectionVerified,
    selected,
    savedMatchesSelected,
    mutateAsync,
    retryEpoch,
  ]);

  const saveError =
    !savedMatchesSelected &&
    failure?.viewerKey === input.viewerKey &&
    failure.accountEmail === selected
      ? failure.error
      : null;
  const error = enabled ? (saveError ?? saved.error ?? null) : null;
  const failureKind = error
    ? saveError
      ? ("save" as const)
      : ("read" as const)
    : null;
  return {
    pending: Boolean(
      enabled &&
      !selected &&
      (!connectionVerified ||
        checkingSavedAccount ||
        saved.isPending ||
        saved.isFetching ||
        (saved.error && saved.error !== dismissedError) ||
        restore),
    ),
    error: error === dismissedError ? null : error,
    failureKind,
    dismissError: () => dismiss(error),
    retry: () => {
      dismiss(null);
      if (failureKind === "save") {
        attempt.current = null;
        retrySave();
      } else if (failureKind === "read") {
        void saved.refetch();
      }
    },
  };
}
