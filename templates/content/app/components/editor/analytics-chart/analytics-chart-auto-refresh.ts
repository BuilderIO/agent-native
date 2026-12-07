import { callAction } from "@agent-native/core/client/hooks";
import {
  EMBED_COPY_REFRESH_INTERVAL_MS,
  isEmbedCopyDue,
} from "@agent-native/core/shared";
import {
  sameAnalyticsChartCopy,
  type AnalyticsChartData,
} from "@shared/analytics-chart-block";
import { useEffect, useRef } from "react";

const ASKED_STORAGE_KEY = "content:analytics-chart-refresh-asked";

type RefreshTarget = {
  data: AnalyticsChartData;
  onChange: (chart: AnalyticsChartData) => void;
};

type CaptureResult =
  | { status: "captured"; chart: AnalyticsChartData }
  | { status: "needs_confirmation"; chart: AnalyticsChartData };

const targets = new Map<string, { current: RefreshTarget }>();
const pending = new Set<string>();
let askedAt: Map<string, number> | null = null;
let queue: Promise<void> = Promise.resolve();

function readAskedAt(): Map<string, number> {
  if (askedAt) return askedAt;
  const times = new Map<string, number>();
  askedAt = times;
  let saved: unknown;
  try {
    saved = JSON.parse(window.localStorage.getItem(ASKED_STORAGE_KEY) ?? "{}");
  } catch {
    return times;
  }
  if (saved && typeof saved === "object" && !Array.isArray(saved)) {
    for (const [key, at] of Object.entries(saved)) {
      if (typeof at === "number" && Number.isFinite(at)) times.set(key, at);
    }
  }
  return times;
}

function rememberAsk(key: string, at: number): void {
  const times = readAskedAt();
  times.set(key, at);
  for (const [entry, time] of times) {
    if (at - time >= EMBED_COPY_REFRESH_INTERVAL_MS) times.delete(entry);
  }
  try {
    window.localStorage.setItem(
      ASKED_STORAGE_KEY,
      JSON.stringify(Object.fromEntries(times)),
    );
  } catch {
    return;
  }
}

function sameSource(left: AnalyticsChartData, right: AnalyticsChartData) {
  return (
    left.dashboard.id === right.dashboard.id &&
    left.panel.id === right.panel.id &&
    left.capturedAt === right.capturedAt
  );
}

async function refreshChart(
  key: string,
  documentId: string,
  blockId: string,
): Promise<void> {
  const target = targets.get(key)?.current;
  if (!target) return;
  const asked = target.data;
  rememberAsk(key, Date.now());
  let result: CaptureResult;
  try {
    result = (await callAction("capture-analytics-chart", {
      documentId,
      dashboardId: asked.dashboard.id,
      panelId: asked.panel.id,
      filters: asked.filters,
      purpose: "refresh",
      blockId,
    })) as CaptureResult;
  } catch {
    return;
  }
  const current = targets.get(key)?.current;
  if (
    result.status !== "captured" ||
    !current ||
    !sameSource(current.data, asked) ||
    sameAnalyticsChartCopy(result.chart, current.data)
  ) {
    return;
  }
  current.onChange(result.chart);
}

export function useAnalyticsChartAutoRefresh({
  documentId,
  blockId,
  data,
  enabled,
  onChange,
}: {
  documentId: string | null | undefined;
  blockId: string;
  data: AnalyticsChartData;
  enabled: boolean;
  onChange: (chart: AnalyticsChartData) => void;
}): void {
  const key = documentId ? `${documentId}:${blockId}` : null;
  const target = useRef<RefreshTarget>({ data, onChange });

  useEffect(() => {
    target.current = { data, onChange };
  });

  useEffect(() => {
    if (!key) return;
    targets.set(key, target);
    return () => {
      if (targets.get(key) === target) targets.delete(key);
    };
  }, [key]);

  useEffect(() => {
    if (!key || !documentId || !enabled || pending.has(key)) return;
    const due = isEmbedCopyDue({
      copiedAt: data.capturedAt,
      lastAskedAt: readAskedAt().get(key) ?? null,
      now: Date.now(),
    });
    if (!due) return;
    pending.add(key);
    const run = queue
      .then(() => refreshChart(key, documentId, blockId))
      .finally(() => pending.delete(key));
    queue = run.catch(() => undefined);
  }, [key, documentId, blockId, enabled, data.capturedAt]);
}
