import { agentNativePath } from "@agent-native/core/client/api-path";
import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import type { AgentMcpAppPayload } from "@agent-native/core/mcp-client";
import type {
  InstructionUpdate,
  OutputReviewDetail,
  OutputReviewListRow,
} from "@agent-native/core/observability/types";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

function observabilityBase(): string {
  return agentNativePath("/_agent-native/observability");
}

function fetchJson<T>(url: string): Promise<T> {
  return fetch(url).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json() as Promise<T>;
  });
}

export interface ObservabilityOverview {
  totalRuns: number;
  totalCostCents: number;
  costUnavailableRuns?: number;
  avgDurationMs: number;
  toolSuccessRate: number;
  avgFrustrationScore: number;
  thumbsUpRate: number;
  avgEvalScore: number;
}

export function useObservabilityOverview(sinceDays = 7) {
  const sinceMs = Date.now() - sinceDays * 86_400_000;
  return useQuery({
    queryKey: ["observability", "overview", sinceDays],
    queryFn: () =>
      fetchJson<ObservabilityOverview>(
        `${observabilityBase()}?since=${sinceMs}`,
      ),
    refetchInterval: 30_000,
  });
}

export interface TraceSummary {
  runId: string;
  threadId: string | null;
  totalSpans: number;
  llmCalls: number;
  toolCalls: number;
  successfulTools: number;
  failedTools: number;
  totalDurationMs: number;
  totalCostCentsX100: number;
  costUnavailable?: boolean;
  totalInputTokens: number;
  totalOutputTokens: number;
  model: string;
  createdAt: number;
}

export function useTraces(sinceDays = 7, limit = 100) {
  const sinceMs = Date.now() - sinceDays * 86_400_000;
  return useQuery({
    queryKey: ["observability", "traces", sinceDays, limit],
    queryFn: () =>
      fetchJson<TraceSummary[]>(
        `${observabilityBase()}/traces?since=${sinceMs}&limit=${limit}`,
      ),
    refetchInterval: 30_000,
  });
}

export function useOutputReviews(
  sinceDays = 7,
  limit = 100,
  cacheOrgId?: string,
) {
  const params = useMemo(
    () => ({
      sinceMs: Date.now() - sinceDays * 86_400_000,
      limit,
      ...(cacheOrgId ? { cacheOrgId } : {}),
    }),
    [cacheOrgId, sinceDays, limit],
  );
  const query = useActionQuery<OutputReviewListRow[]>(
    "list-observability-reviews",
    params,
    { enabled: Boolean(cacheOrgId), refetchInterval: 30_000 },
  );
  return query;
}

export function useOutputReviewApp(runId: string | null, orgId?: string) {
  return useActionQuery<AgentMcpAppPayload | null>(
    "get-observability-review-app",
    { runId: runId ?? "", ...(orgId ? { orgId } : {}) },
    { enabled: runId !== null, gcTime: 0 },
  );
}

export function useOutputReviewDetail(runId: string | null, orgId?: string) {
  return useActionQuery<OutputReviewDetail>(
    "get-observability-review-detail",
    { runId: runId ?? "", ...(orgId ? { orgId } : {}) },
    { enabled: runId !== null, gcTime: 0 },
  );
}

export function useSaveInstructionUpdate() {
  return useActionMutation<
    InstructionUpdate,
    {
      runId: string;
      threadId?: string | null;
      target: "agent" | "developer" | "skill";
      instruction: string;
      feedback?: string;
    }
  >("save-observability-instruction-update");
}

export interface TraceSpan {
  id: string;
  runId: string;
  threadId: string | null;
  parentSpanId: string | null;
  spanType: "llm_call" | "tool_call" | "agent_run";
  name: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costCentsX100: number;
  costUnavailable?: boolean;
  durationMs: number;
  status: "success" | "error" | "paused";
  errorMessage: string | null;
  errorDetail?: "full" | "signature" | "withheld" | "unrecorded";
  metadata: Record<string, unknown> | null;
  createdAt: number;
}

export interface TraceDetail {
  summary: TraceSummary;
  spans: TraceSpan[];
}

export function useTraceDetail(runId: string | null) {
  return useQuery({
    queryKey: ["observability", "trace", runId],
    queryFn: () =>
      fetchJson<TraceDetail>(
        `${observabilityBase()}/traces/${encodeURIComponent(runId!)}`,
      ),
    enabled: !!runId,
  });
}

export interface PromotedTraceEval {
  sourceRunId: string;
  dataset: { id: string; name: string };
  eval: {
    name: string;
    input: { prompt: string };
    threshold: number;
    source?: { kind: "trace"; runId: string };
  };
}

export function usePromoteTraceEval() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      runId: string;
      reviewedPrompt: string;
      mustContain?: string;
      datasetName?: string;
    }) => {
      const res = await fetch(
        `${observabilityBase()}/traces/${encodeURIComponent(payload.runId)}/promote`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reviewedPrompt: payload.reviewedPrompt,
            ...(payload.mustContain
              ? { mustContain: payload.mustContain }
              : {}),
            ...(payload.datasetName
              ? { datasetName: payload.datasetName }
              : {}),
          }),
        },
      );
      if (!res.ok) {
        let code = `HTTP ${res.status}`;
        try {
          const body = (await res.json()) as {
            error?: string;
            message?: string;
          };
          code = body.message ?? body.error ?? code;
        } catch {
          // coercion-ok: non-JSON error bodies keep the HTTP status text already stored in code
        }
        throw new Error(code);
      }
      return res.json() as Promise<PromotedTraceEval>;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["observability", "eval-stats"],
      });
    },
  });
}

export interface FeedbackEntry {
  id: string;
  runId: string | null;
  threadId: string | null;
  messageSeq: number | null;
  feedbackType: "thumbs_up" | "thumbs_down" | "category" | "text";
  value: string;
  userId: string | null;
  createdAt: number;
}

export function useFeedbackList(
  sinceDays = 7,
  limit = 100,
  feedbackType?: FeedbackEntry["feedbackType"],
  cacheOrgId?: string | null,
) {
  const sinceMs = Date.now() - sinceDays * 86_400_000;
  const typeQuery = feedbackType
    ? `&feedbackType=${encodeURIComponent(feedbackType)}`
    : "";
  return useQuery({
    queryKey: [
      "observability",
      "feedback",
      cacheOrgId,
      sinceDays,
      limit,
      feedbackType,
    ],
    queryFn: () =>
      fetchJson<FeedbackEntry[]>(
        `${observabilityBase()}/feedback?since=${sinceMs}&limit=${limit}${typeQuery}`,
      ),
    enabled: cacheOrgId !== undefined,
    refetchInterval: 30_000,
  });
}

export interface FeedbackStats {
  total: number;
  thumbsUp: number;
  thumbsDown: number;
  categories: Record<string, number>;
}

export function useFeedbackStats(sinceDays = 7, cacheOrgId?: string | null) {
  const sinceMs = Date.now() - sinceDays * 86_400_000;
  return useQuery({
    queryKey: ["observability", "feedback-stats", cacheOrgId, sinceDays],
    queryFn: () =>
      fetchJson<FeedbackStats>(
        `${observabilityBase()}/feedback/stats?since=${sinceMs}`,
      ),
    enabled: cacheOrgId !== undefined,
    refetchInterval: 30_000,
  });
}

export function useSubmitFeedback() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      threadId?: string;
      runId?: string;
      messageSeq?: number;
      feedbackType: string;
      value?: string;
      userId?: string;
    }) => {
      const res = await fetch(`${observabilityBase()}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json() as Promise<{ id: string }>;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["observability", "feedback"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["observability", "feedback-stats"],
      });
    },
  });
}

export function useSaveReviewFeedback() {
  return useActionMutation<
    FeedbackEntry,
    {
      runId: string;
      feedbackType: "thumbs_up" | "thumbs_down" | "text";
      value?: string;
    }
  >("save-observability-review-feedback");
}

export interface SatisfactionScore {
  id: string;
  threadId: string;
  frustrationScore: number;
  rephrasingScore: number;
  abandonmentScore: number;
  sentimentScore: number;
  lengthTrendScore: number;
  computedAt: number;
}

export function useSatisfaction(sinceDays = 7) {
  const sinceMs = Date.now() - sinceDays * 86_400_000;
  return useQuery({
    queryKey: ["observability", "satisfaction", sinceDays],
    queryFn: () =>
      fetchJson<SatisfactionScore[]>(
        `${observabilityBase()}/satisfaction?since=${sinceMs}`,
      ),
    refetchInterval: 30_000,
  });
}

export interface EvalStats {
  totalEvals: number;
  avgScore: number;
  byCriteria: Array<{ criteria: string; avgScore: number; count: number }>;
}

export function useEvalStats(sinceDays = 7) {
  const sinceMs = Date.now() - sinceDays * 86_400_000;
  return useQuery({
    queryKey: ["observability", "eval-stats", sinceDays],
    queryFn: () =>
      fetchJson<EvalStats>(
        `${observabilityBase()}/evals/stats?since=${sinceMs}`,
      ),
    refetchInterval: 30_000,
  });
}

export interface Experiment {
  id: string;
  name: string;
  status: "draft" | "running" | "paused" | "completed";
  variants: Array<{
    id: string;
    weight: number;
    config: Record<string, unknown>;
  }>;
  metrics: string[];
  assignmentLevel: "user" | "session";
  startedAt: number | null;
  endedAt: number | null;
  createdAt: number;
}

export function useExperiments() {
  return useQuery({
    queryKey: ["observability", "experiments"],
    queryFn: async () => {
      const experiments: Experiment[] = [];
      let before: { createdAt: number; id: string } | undefined;
      for (;;) {
        const query = new URLSearchParams({ limit: "100" });
        if (before) {
          query.set("beforeCreatedAt", String(before.createdAt));
          query.set("beforeId", before.id);
        }
        const page = await fetchJson<{
          items: Experiment[];
          nextCursor: { createdAt: number; id: string } | null;
          hasMore: boolean;
        }>(`${observabilityBase()}/experiments?${query}`);
        experiments.push(...page.items);
        if (!page.hasMore || !page.nextCursor) return experiments;
        const next = page.nextCursor;
        if (before?.createdAt === next.createdAt && before.id === next.id) {
          return experiments;
        }
        before = next;
      }
    },
    refetchInterval: 30_000,
  });
}

export function useExperimentDetail(id: string | null) {
  return useQuery({
    queryKey: ["observability", "experiment", id],
    queryFn: () =>
      fetchJson<Experiment>(
        `${observabilityBase()}/experiments/${encodeURIComponent(id!)}`,
      ),
    enabled: !!id,
  });
}

export interface ExperimentMetricResult {
  id: string;
  experimentId: string;
  variantId: string;
  metric: string;
  value: number;
  sampleSize: number;
  confidenceLow: number;
  confidenceHigh: number;
  computedAt: number;
}

export function useExperimentResults(id: string | null) {
  return useQuery({
    queryKey: ["observability", "experiment-results", id],
    queryFn: () =>
      fetchJson<ExperimentMetricResult[]>(
        `${observabilityBase()}/experiments/${encodeURIComponent(id!)}/results`,
      ),
    enabled: !!id,
  });
}
