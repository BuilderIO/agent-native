import { actionErrorCode, callAction } from "@agent-native/core/client/hooks";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type {
  EvaluateAiSplitBatchResult,
  EvaluateAiSplitStatus,
} from "../../../shared/mail-ai-split";
import type { MailSplitDefinition } from "../../../shared/mail-local-types";
import {
  AI_SPLIT_BATCH_SIZE,
  AI_SPLIT_LOOKBACK_LIMIT,
  isAiSplitDefinition,
} from "../../../shared/mail-split-definition";
import {
  compareThreadOrder,
  uniqueByThreadId,
} from "../../../shared/mail-thread-order";
import { MAIL_INBOX_PUSH_EVENT } from "../../lib/mail-inbox-push-events";
import type { InboxThreadItem } from "./types";

export const AI_SPLIT_FIRST_BATCH_SIZE = 10;
export const AI_SPLIT_PENDING_POLL_MS = 1_000;
export const AI_SPLIT_PENDING_POLL_MAX_MS = 15_000;
export const AI_SPLIT_PENDING_POLL_LIMIT = 8;

export interface AiSplitStreamState {
  active: boolean;
  items: InboxThreadItem[];
  initialLoading: boolean;
  streaming: boolean;
  evaluatedCount: number;
  totalCandidates: number;
  lookbackLimit: number;
  aiStatus: "idle" | EvaluateAiSplitStatus;
  errorReason: string | null;
  retry: () => void;
}

export type EvaluateAiSplitBatchFn = (input: {
  accountEmail: string;
  splitId: string;
  offset: number;
  batchSize: number;
  signal: AbortSignal;
  humanPreview?: boolean | undefined;
}) => Promise<EvaluateAiSplitBatchResult>;

const defaultEvaluateBatch: EvaluateAiSplitBatchFn = ({
  accountEmail,
  splitId,
  offset,
  batchSize,
  signal,
  humanPreview,
}) =>
  callAction<EvaluateAiSplitBatchResult>(
    "list-split-tagged-threads",
    {
      accountEmail,
      splitId,
      offset,
      batchSize,
      ...(humanPreview ? { humanPreview } : {}),
    },
    { method: "POST", uiOnly: true, signal },
  );

function mergeStreamedItems(
  previous: readonly InboxThreadItem[],
  incoming: readonly InboxThreadItem[],
): InboxThreadItem[] {
  if (!incoming.length) return [...previous];
  return uniqueByThreadId(
    [...previous, ...incoming],
    (item) => item.threadId,
  ).sort((left, right) =>
    compareThreadOrder(
      { sort: Date.parse(left.date), id: left.threadId },
      { sort: Date.parse(right.date), id: right.threadId },
    ),
  );
}

function isStillInInbox(
  item: InboxThreadItem,
  source: InboxThreadItem | undefined,
): boolean {
  const labels = item.labels ?? [];
  if (!labels.length) return !source?.labels?.length;
  let inInbox = false;
  for (const label of labels) {
    const upper = label.toUpperCase();
    if (upper === "TRASH" || upper === "SPAM") return false;
    if (upper === "INBOX") inInbox = true;
  }
  return inInbox;
}

export function useAiSplitStream({
  enabled,
  accountEmail,
  split,
  settingsRevision,
  overlayItems,
  evaluateBatch = defaultEvaluateBatch,
  humanPreview = false,
}: {
  enabled: boolean;
  accountEmail: string | undefined;
  split: MailSplitDefinition | undefined;
  settingsRevision: number;
  overlayItems?: (items: InboxThreadItem[]) => InboxThreadItem[];
  evaluateBatch?: EvaluateAiSplitBatchFn;
  humanPreview?: boolean;
}): AiSplitStreamState {
  const active = Boolean(
    enabled &&
    accountEmail?.trim() &&
    (isAiSplitDefinition(split) ||
      (humanPreview && split?.type === "custom" && !split.isDisabled)),
  );
  const splitId = active ? split!.externalId : "";
  const aiPrompt = active ? (split!.aiPrompt ?? "human-preview") : "";
  const query = active ? split!.query : "";
  const normalizedAccount = active ? accountEmail!.trim().toLowerCase() : "";

  const [retryToken, setRetryToken] = useState(0);
  const retry = useCallback(() => {
    setRetryToken((value) => value + 1);
  }, []);

  const scopeKey = active
    ? JSON.stringify([
        normalizedAccount,
        splitId,
        aiPrompt,
        query,
        settingsRevision,
        humanPreview,
      ])
    : "";

  const [state, setState] = useState<{
    scope: string;
    items: InboxThreadItem[];
    initialLoading: boolean;
    streaming: boolean;
    evaluatedCount: number;
    totalCandidates: number;
    lookbackLimit: number;
    aiStatus: "idle" | EvaluateAiSplitStatus;
    errorReason: string | null;
  }>({
    scope: "",
    items: [],
    initialLoading: false,
    streaming: false,
    evaluatedCount: 0,
    totalCandidates: 0,
    lookbackLimit: AI_SPLIT_LOOKBACK_LIMIT,
    aiStatus: "idle",
    errorReason: null,
  });

  useEffect(() => {
    if (!active) return;
    const onPush = (event: Event) => {
      const account = (event as CustomEvent<{ accountEmail?: string }>).detail
        ?.accountEmail;
      if (account === normalizedAccount) setRetryToken((value) => value + 1);
    };
    window.addEventListener(MAIL_INBOX_PUSH_EVENT, onPush);
    return () => window.removeEventListener(MAIL_INBOX_PUSH_EVENT, onPush);
  }, [active, normalizedAccount]);

  const pendingPollsRef = useRef(0);
  const evaluateBatchRef = useRef(evaluateBatch);
  evaluateBatchRef.current = evaluateBatch;
  useEffect(() => {
    pendingPollsRef.current = 0;
  }, [scopeKey]);

  useEffect(() => {
    if (!active || !scopeKey) return;
    const controller = new AbortController();
    let cancelled = false;
    let pendingPollTimer: ReturnType<typeof setTimeout> | undefined;
    setState((previous) =>
      previous.scope === scopeKey
        ? { ...previous, streaming: false, errorReason: null }
        : {
            scope: scopeKey,
            items: [],
            initialLoading: true,
            streaming: false,
            evaluatedCount: 0,
            totalCandidates: 0,
            lookbackLimit: AI_SPLIT_LOOKBACK_LIMIT,
            aiStatus: "idle",
            errorReason: null,
          },
    );

    void (async () => {
      let offset = 0;
      let first = true;
      let accumulated: InboxThreadItem[] = [];
      let classificationPending = false;
      try {
        while (!cancelled && !controller.signal.aborted) {
          const result = await evaluateBatchRef.current({
            accountEmail: normalizedAccount,
            splitId,
            offset,
            batchSize: first ? AI_SPLIT_FIRST_BATCH_SIZE : AI_SPLIT_BATCH_SIZE,
            signal: controller.signal,
            ...(humanPreview ? { humanPreview } : {}),
          });
          if (cancelled || controller.signal.aborted) return;
          first = false;
          classificationPending = result.classificationPending === true;
          accumulated = mergeStreamedItems(accumulated, result.matchedItems);
          const hasMore =
            result.hasMore &&
            result.nextOffset !== null &&
            result.nextOffset > offset &&
            result.aiStatus === "ok";
          const unfinished =
            hasMore || classificationPending || result.aiStatus === "failed";
          if (
            !unfinished &&
            result.aiStatus === "ok" &&
            hiddenRef.current.scope === scopeKey
          ) {
            const hidden = hiddenRef.current.items;
            for (const [id, row] of hidden) {
              if (row.restored) hidden.delete(id);
            }
          }
          const received = accumulated;
          setState((previous) => ({
            scope: scopeKey,
            items:
              unfinished && previous.scope === scopeKey
                ? mergeStreamedItems(received, previous.items)
                : received,
            initialLoading:
              result.classificationPending === true &&
              received.length === 0 &&
              (previous.scope !== scopeKey || previous.items.length === 0),
            streaming: hasMore,
            evaluatedCount: result.evaluatedCount,
            totalCandidates: result.totalCandidates,
            lookbackLimit: result.lookbackLimit,
            aiStatus: result.aiStatus,
            errorReason: result.aiErrorReason ?? null,
          }));
          if (!hasMore || result.nextOffset === null) break;
          offset = result.nextOffset;
        }
        if (cancelled || controller.signal.aborted) return;
        if (!classificationPending) {
          pendingPollsRef.current = 0;
          return;
        }
        if (pendingPollsRef.current >= AI_SPLIT_PENDING_POLL_LIMIT) {
          pendingPollsRef.current = 0;
          setState((current) =>
            current.scope === scopeKey
              ? {
                  ...current,
                  initialLoading: false,
                  streaming: false,
                  aiStatus: "failed",
                  errorReason: "classification_stalled",
                }
              : current,
          );
          return;
        }
        const delay = Math.min(
          AI_SPLIT_PENDING_POLL_MAX_MS,
          AI_SPLIT_PENDING_POLL_MS * 2 ** pendingPollsRef.current,
        );
        pendingPollsRef.current += 1;
        pendingPollTimer = setTimeout(
          () => setRetryToken((value) => value + 1),
          delay,
        );
      } catch (error) {
        if (
          cancelled ||
          controller.signal.aborted ||
          (error instanceof DOMException && error.name === "AbortError")
        ) {
          return;
        }
        setState((current) =>
          current.scope === scopeKey
            ? {
                ...current,
                initialLoading: false,
                streaming: false,
                aiStatus: "failed",
                errorReason: actionErrorCode(error) ?? "request_failed",
              }
            : current,
        );
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
      if (pendingPollTimer) clearTimeout(pendingPollTimer);
    };
  }, [active, normalizedAccount, scopeKey, splitId, retryToken, humanPreview]);

  const current = state.scope === scopeKey ? state : null;
  const rawItems = current?.items ?? [];
  const hiddenRef = useRef<{
    scope: string;
    items: Map<
      string,
      {
        item: InboxThreadItem;
        raw: InboxThreadItem | undefined;
        restored?: boolean;
      }
    >;
  }>({ scope: "", items: new Map() });
  const items = useMemo(() => {
    if (!active) return rawItems;
    if (hiddenRef.current.scope !== scopeKey)
      hiddenRef.current = { scope: scopeKey, items: new Map() };
    const hidden = hiddenRef.current.items;
    if (!rawItems.length && !hidden.size) return rawItems;
    const rawById = new Map(rawItems.map((item) => [item.threadId, item]));
    const candidates = [
      ...rawItems.map((item) => {
        const kept = hidden.get(item.threadId);
        if (kept?.raw === item) return kept.item;
        hidden.delete(item.threadId);
        return item;
      }),
      ...[...hidden.values()]
        .filter(({ item }) => !rawById.has(item.threadId))
        .map(({ item }) => item),
    ];
    const overlaid = overlayItems ? overlayItems(candidates) : candidates;
    const sources = new Map(candidates.map((item) => [item.threadId, item]));
    const visible: InboxThreadItem[] = [];
    for (const item of overlaid) {
      if (isStillInInbox(item, sources.get(item.threadId))) {
        visible.push(item);
        const kept = hidden.get(item.threadId);
        if (kept && !rawById.has(item.threadId)) kept.restored = true;
        else hidden.delete(item.threadId);
      } else
        hidden.set(item.threadId, { item, raw: rawById.get(item.threadId) });
    }
    return mergeStreamedItems([], visible);
  }, [active, overlayItems, rawItems, scopeKey]);

  if (!active) {
    return {
      active: false,
      items: [],
      initialLoading: false,
      streaming: false,
      evaluatedCount: 0,
      totalCandidates: 0,
      lookbackLimit: AI_SPLIT_LOOKBACK_LIMIT,
      aiStatus: "idle",
      errorReason: null,
      retry,
    };
  }

  return {
    active: true,
    items,
    initialLoading: current ? current.initialLoading : true,
    streaming: current ? current.streaming : false,
    evaluatedCount: current?.evaluatedCount ?? 0,
    totalCandidates: current?.totalCandidates ?? 0,
    lookbackLimit: current?.lookbackLimit ?? AI_SPLIT_LOOKBACK_LIMIT,
    aiStatus: current?.aiStatus ?? "idle",
    errorReason: current?.errorReason ?? null,
    retry,
  };
}
