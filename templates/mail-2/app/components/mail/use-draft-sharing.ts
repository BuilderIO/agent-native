import { callAction } from "@agent-native/core/client/hooks";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
  resolveDraftShareStatus,
  type MailDraftShareStatus,
  type MailDraftSharing,
} from "../../../shared/mail-draft-collaboration.js";
import { MAIL_DRAFT_SHARING_CHANGED_EVENT } from "../../lib/mail-inbox-push-events";

export interface DraftSharingState {
  sharing: MailDraftSharing | null;
  status: MailDraftShareStatus;
  isResolved: boolean;
  canToggle: boolean;
  isSaving: boolean;
  error: string | null;
  setShared: (shared: boolean) => Promise<boolean>;
  refresh: () => Promise<void>;
}

function requireSharingField(
  result:
    | Partial<Record<"sharing" | "current", MailDraftSharing | null>>
    | undefined,
  key: "sharing" | "current",
): MailDraftSharing | null {
  const value = result?.[key];
  if (value === undefined) throw new Error("");
  return value;
}

function formatDraftSharingError(cause: unknown, fallback: string): string {
  if (cause instanceof Error && cause.message.trim()) return cause.message;
  if (typeof cause === "string" && cause.trim()) return cause;
  return fallback;
}

/**
 * Loads and updates a draft's collaboration record through the app actions.
 * The record lives in local app state, so no provider account or message is
 * changed and a reload keeps the same sharing status.
 */
export function useDraftSharing({
  draftId,
  enabled,
}: {
  draftId: string | null;
  enabled: boolean;
}): DraftSharingState {
  const [sharing, setSharing] = useState<MailDraftSharing | null>(null);
  const [loadedDraftId, setLoadedDraftId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);
  const loadedDraftIdRef = useRef<string | null>(null);
  const currentDraftIdRef = useRef(draftId);
  currentDraftIdRef.current = enabled ? draftId : null;

  useEffect(() => {
    setIsSaving(false);
  }, [draftId, enabled]);

  const refresh = useCallback(async () => {
    const request = requestRef.current + 1;
    requestRef.current = request;
    if (!enabled || !draftId) {
      loadedDraftIdRef.current = null;
      setLoadedDraftId(null);
      setSharing(null);
      setError(null);
      return;
    }
    if (loadedDraftIdRef.current !== draftId) {
      loadedDraftIdRef.current = null;
      setLoadedDraftId(null);
      setSharing(null);
    }
    try {
      const result = await callAction<{ sharing: MailDraftSharing | null }>(
        "get-draft-sharing",
        { draftId },
        { method: "GET", uiOnly: true },
      );
      if (requestRef.current !== request) return;
      loadedDraftIdRef.current = draftId;
      setLoadedDraftId(draftId);
      setSharing(requireSharingField(result, "sharing"));
      setError(null);
    } catch (cause) {
      if (requestRef.current !== request) return;
      setError(
        formatDraftSharingError(cause, "Could not load draft sharing status."),
      );
    }
  }, [draftId, enabled]);

  useEffect(() => {
    void refresh();
    return () => {
      requestRef.current += 1;
    };
  }, [refresh]);

  useEffect(() => {
    if (!enabled || !draftId || typeof window === "undefined") return;
    const onChanged = (event: Event) => {
      const changed = (event as CustomEvent<{ draftId?: string }>).detail
        .draftId;
      if (changed === draftId) void refresh();
    };
    window.addEventListener(MAIL_DRAFT_SHARING_CHANGED_EVENT, onChanged);
    return () => {
      window.removeEventListener(MAIL_DRAFT_SHARING_CHANGED_EVENT, onChanged);
    };
  }, [draftId, enabled, refresh]);

  const setShared = useCallback(
    async (shared: boolean) => {
      if (!draftId) return false;
      setIsSaving(true);
      setError(null);
      requestRef.current += 1;
      try {
        const result = await callAction<{ current: MailDraftSharing | null }>(
          "manage-draft-sharing",
          { draftId, operation: shared ? "share" : "unshare" },
          { method: "POST", uiOnly: true },
        );
        const current = requireSharingField(result, "current");
        if (currentDraftIdRef.current === draftId) {
          loadedDraftIdRef.current = draftId;
          setLoadedDraftId(draftId);
          setSharing(current);
        }
        return true;
      } catch (cause) {
        const message = formatDraftSharingError(
          cause,
          "Could not update draft sharing status.",
        );
        if (currentDraftIdRef.current === draftId) setError(message);
        toast.error(message);
        return false;
      } finally {
        if (currentDraftIdRef.current === draftId) setIsSaving(false);
      }
    },
    [draftId],
  );

  const isResolved = !enabled || !draftId || loadedDraftId === draftId;
  const currentSharing =
    enabled && draftId && loadedDraftId === draftId ? sharing : null;
  const status = resolveDraftShareStatus(currentSharing);
  return {
    sharing: currentSharing,
    status,
    isResolved,
    canToggle: isResolved && status !== "team-shared",
    isSaving,
    error,
    setShared,
    refresh,
  };
}
