import { useCallback, useEffect, useRef, useState } from "react";

import { isComposeBodyEmpty } from "../lib/compose-body-empty.js";
import {
  subscribeMailComposeDraftChanges,
  type StoredMailComposeDraft,
  type useMailComposeDrafts,
} from "./use-mail-compose-drafts.js";

export interface LocalComposeDraftRow {
  draftId: string;
  to: string;
  subject: string;
  preview: string;
  updatedAt: string;
  attachmentCount: number;
}

type DraftStore = ReturnType<typeof useMailComposeDrafts>;

interface DraftStoreOperations {
  read: DraftStore["read"];
  list: DraftStore["list"];
}

export type DraftListFailure =
  | { kind: "storage-unavailable" }
  | { kind: "list-failed"; error: unknown }
  | { kind: "read-failed"; draftId: string; error: unknown };

export type DraftListState =
  | { kind: "disabled"; signature: string | null }
  | { kind: "waiting-for-store"; signature: string }
  | {
      kind: "reading";
      signature: string;
      run: number;
      previousDrafts?: LocalComposeDraftRow[];
    }
  | { kind: "ready"; signature: string; drafts: LocalComposeDraftRow[] }
  | { kind: "failed"; signature: string; cause: DraftListFailure };

export type DraftListEvent =
  | { type: "DISABLE"; signature: string | null }
  | { type: "WAIT_FOR_STORE"; signature: string }
  | { type: "STORAGE_FAILED"; signature: string }
  | {
      type: "START_READ";
      signature: string;
      run: number;
      preservePreviousDrafts: boolean;
    }
  | {
      type: "READ_SUCCEEDED";
      signature: string;
      run: number;
      drafts: LocalComposeDraftRow[];
    }
  | {
      type: "READ_FAILED";
      signature: string;
      run: number;
      cause: DraftListFailure;
    };

export interface UseLocalComposeDraftsResult {
  state: DraftListState;
  refresh: () => void;
}

interface DraftListRecord {
  operations: DraftStoreOperations | null;
  state: DraftListState;
}

const INITIAL_RECORD: DraftListRecord = {
  operations: null,
  state: { kind: "disabled", signature: null },
};

function assertNever(value: never): never {
  throw new Error(`Unhandled DraftListState transition: ${String(value)}`);
}

export function reduceDraftListState(
  state: DraftListState,
  event: DraftListEvent,
): DraftListState {
  switch (event.type) {
    case "DISABLE":
      return { kind: "disabled", signature: event.signature };
    case "WAIT_FOR_STORE":
      return { kind: "waiting-for-store", signature: event.signature };
    case "STORAGE_FAILED":
      return {
        kind: "failed",
        signature: event.signature,
        cause: { kind: "storage-unavailable" },
      };
    case "START_READ": {
      const previousDrafts =
        event.preservePreviousDrafts && state.signature === event.signature
          ? state.kind === "ready"
            ? state.drafts
            : state.kind === "reading"
              ? state.previousDrafts
              : undefined
          : undefined;
      return {
        kind: "reading",
        signature: event.signature,
        run: event.run,
        ...(previousDrafts !== undefined ? { previousDrafts } : {}),
      };
    }
    case "READ_SUCCEEDED":
      if (
        state.kind !== "reading" ||
        state.signature !== event.signature ||
        state.run !== event.run
      ) {
        return state;
      }
      return {
        kind: "ready",
        signature: event.signature,
        drafts: event.drafts,
      };
    case "READ_FAILED":
      if (
        state.kind !== "reading" ||
        state.signature !== event.signature ||
        state.run !== event.run
      ) {
        return state;
      }
      return {
        kind: "failed",
        signature: event.signature,
        cause: event.cause,
      };
    default:
      return assertNever(event);
  }
}

function projectDraftListState({
  enabled,
  scopeSignature,
  ready,
  storageFailed,
  record,
  operations,
}: {
  enabled: boolean;
  scopeSignature: string | null;
  ready: boolean;
  storageFailed: boolean;
  record: DraftListRecord;
  operations: DraftStoreOperations;
}): DraftListState {
  if (!enabled || scopeSignature === null) {
    return { kind: "disabled", signature: scopeSignature };
  }
  if (storageFailed) {
    return {
      kind: "failed",
      signature: scopeSignature,
      cause: { kind: "storage-unavailable" },
    };
  }
  if (!ready) {
    return { kind: "waiting-for-store", signature: scopeSignature };
  }
  if (
    record.operations !== operations ||
    record.state.signature !== scopeSignature
  ) {
    return { kind: "reading", signature: scopeSignature, run: 0 };
  }
  switch (record.state.kind) {
    case "disabled":
    case "waiting-for-store":
      return { kind: "reading", signature: scopeSignature, run: 0 };
    case "reading":
    case "ready":
      return record.state;
    case "failed":
      return record.state.cause.kind === "storage-unavailable"
        ? { kind: "reading", signature: scopeSignature, run: 0 }
        : record.state;
    default:
      return assertNever(record.state);
  }
}

function hasMeaningfulContent(
  draft: StoredMailComposeDraft,
  signature: string,
): boolean {
  return Boolean(
    draft.toText?.trim() ||
    draft.to.length ||
    draft.cc.some((value) => value.trim()) ||
    draft.bcc?.some((value) => value.trim()) ||
    Object.values(draft.pendingRecipients ?? {}).some((value) =>
      value.trim(),
    ) ||
    draft.subject.trim() ||
    !isComposeBodyEmpty(draft.bodyText, draft.bodyHtml, signature) ||
    (draft.attachments?.length ?? 0) > 0 ||
    draft.pendingSend,
  );
}

function toRow(draft: StoredMailComposeDraft): LocalComposeDraftRow {
  return {
    draftId: draft.draftId,
    to: draft.toText ?? draft.to.join(", "),
    subject: draft.subject,
    preview: draft.bodyText,
    updatedAt: draft.updatedAt,
    attachmentCount: draft.attachments?.length ?? 0,
  };
}

/**
 * Lists the compose snapshots that only exist in this device's local cache.
 *
 * The store's list/read run against the verified viewer/org/account epoch. A
 * held read is only published while the render scope and run generation still
 * match the ones it started under, so an account or epoch swap can never leak
 * another actor's rows into the Drafts view.
 */
export function useLocalComposeDrafts({
  enabled,
  refreshKey = 0,
  signature: composeSignature = "",
  store,
}: {
  enabled: boolean;
  refreshKey?: number;
  signature?: string;
  store: DraftStore;
}): UseLocalComposeDraftsResult {
  const [record, setRecord] = useState<DraftListRecord>(INITIAL_RECORD);
  const [generation, setGeneration] = useState(0);
  const runRef = useRef(0);
  const scopeSignature = store.scopeSignature;
  const ready = store.ready;
  const storageFailed = store.storageFailed;
  const liveScopeRef = useRef({ signature: scopeSignature, ready });
  liveScopeRef.current = { signature: scopeSignature, ready };

  const operationsRef = useRef<DraftStoreOperations>({
    read: store.read,
    list: store.list,
  });
  if (
    operationsRef.current.read !== store.read ||
    operationsRef.current.list !== store.list
  ) {
    operationsRef.current = { read: store.read, list: store.list };
  }
  const operations = operationsRef.current;

  const refresh = useCallback(() => setGeneration((value) => value + 1), []);

  useEffect(
    () => (enabled ? subscribeMailComposeDraftChanges(refresh) : undefined),
    [enabled, refresh],
  );

  useEffect(() => {
    const signature = store.scopeSignature;
    const isCurrent = (run: number) =>
      run === runRef.current &&
      operationsRef.current === operations &&
      liveScopeRef.current.signature === signature &&
      liveScopeRef.current.ready;

    if (!enabled || !signature) {
      runRef.current += 1;
      setRecord((previous) => ({
        operations: null,
        state: reduceDraftListState(previous.state, {
          type: "DISABLE",
          signature,
        }),
      }));
      return;
    }
    if (store.storageFailed) {
      runRef.current += 1;
      setRecord((previous) => ({
        operations,
        state: reduceDraftListState(previous.state, {
          type: "STORAGE_FAILED",
          signature,
        }),
      }));
      return;
    }
    if (!store.ready) {
      runRef.current += 1;
      setRecord((previous) => ({
        operations,
        state: reduceDraftListState(previous.state, {
          type: "WAIT_FOR_STORE",
          signature,
        }),
      }));
      return;
    }
    const run = ++runRef.current;
    setRecord((previous) => ({
      operations,
      state: reduceDraftListState(previous.state, {
        type: "START_READ",
        signature,
        run,
        preservePreviousDrafts: previous.operations === operations,
      }),
    }));
    void (async () => {
      let ids: string[];
      try {
        ids = await store.list();
      } catch (error) {
        if (!isCurrent(run)) return;
        setRecord((previous) => {
          if (previous.operations !== operations) return previous;
          return {
            operations,
            state: reduceDraftListState(previous.state, {
              type: "READ_FAILED",
              signature,
              run,
              cause: { kind: "list-failed", error },
            }),
          };
        });
        return;
      }
      if (!isCurrent(run)) return;
      const snapshots: StoredMailComposeDraft[] = [];
      for (const id of ids) {
        let snapshot: StoredMailComposeDraft | null;
        try {
          snapshot = await store.read(id);
        } catch (error) {
          if (!isCurrent(run)) return;
          setRecord((previous) => {
            if (previous.operations !== operations) return previous;
            return {
              operations,
              state: reduceDraftListState(previous.state, {
                type: "READ_FAILED",
                signature,
                run,
                cause: { kind: "read-failed", draftId: id, error },
              }),
            };
          });
          return;
        }
        if (!isCurrent(run)) return;
        if (snapshot) snapshots.push(snapshot);
      }
      if (!isCurrent(run)) return;
      const drafts = snapshots
        .filter((draft) => !draft.providerDraftId)
        .filter((draft) => hasMeaningfulContent(draft, composeSignature))
        .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .map(toRow);
      setRecord((previous) => {
        if (previous.operations !== operations) return previous;
        return {
          operations,
          state: reduceDraftListState(previous.state, {
            type: "READ_SUCCEEDED",
            signature,
            run,
            drafts,
          }),
        };
      });
    })();
    return () => {
      runRef.current += 1;
    };
  }, [
    enabled,
    generation,
    refreshKey,
    composeSignature,
    scopeSignature,
    store.list,
    store.read,
    store.ready,
    store.storageFailed,
    operations,
  ]);

  const state = projectDraftListState({
    enabled,
    scopeSignature,
    ready,
    storageFailed,
    record,
    operations,
  });

  return { state, refresh };
}
