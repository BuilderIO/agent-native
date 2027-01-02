import { callAction } from "@agent-native/core/client/hooks";
import {
  sameAnalyticsChartCopy,
  type AnalyticsChartData,
} from "@shared/analytics-chart-block";
import { useEffect, useRef } from "react";

import { createEmbedRefreshAsks } from "../embed-refresh-asks";

const asks = createEmbedRefreshAsks("content:analytics-chart-refresh-asked");

export type AnalyticsChartCaptureResult =
  | { status: "captured"; chart: AnalyticsChartData }
  | { status: "needs_confirmation"; chart: AnalyticsChartData };

type RefreshTarget = {
  data: AnalyticsChartData;
  enabled: boolean;
  onChange: (chart: AnalyticsChartData) => void;
};

const targets = new Map<string, Array<{ current: RefreshTarget }>>();
const pending = new Set<string>();
const queues = new Map<string, Promise<void>>();

export async function captureAnalyticsChartRefresh({
  documentId,
  blockId,
  data,
  acknowledgeWiderAudience = false,
}: {
  documentId: string;
  blockId: string;
  data: AnalyticsChartData;
  acknowledgeWiderAudience?: boolean;
}): Promise<AnalyticsChartCaptureResult> {
  return (await callAction("capture-analytics-chart", {
    documentId,
    dashboardId: data.dashboard.id,
    panelId: data.panel.id,
    filters: data.filters,
    purpose: "refresh",
    blockId,
    ...(acknowledgeWiderAudience ? { acknowledgeWiderAudience } : {}),
  })) as AnalyticsChartCaptureResult;
}

function currentTarget(key: string): RefreshTarget | undefined {
  const views = (targets.get(key) ?? []).filter((view) => view.current.enabled);
  return views[views.length - 1]?.current;
}

function unchangedSince(
  current: AnalyticsChartData,
  asked: AnalyticsChartData,
): boolean {
  return (
    current.capturedAt === asked.capturedAt &&
    sameAnalyticsChartCopy(current, asked)
  );
}

async function refreshChart(
  key: string,
  documentId: string,
  blockId: string,
): Promise<void> {
  const target = currentTarget(key);
  if (!target || !asks.due(key, target.data.capturedAt)) return;
  const asked = target.data;
  asks.remember(key, Date.now());
  let result: AnalyticsChartCaptureResult;
  try {
    result = await captureAnalyticsChartRefresh({
      documentId,
      blockId,
      data: asked,
    });
  } catch {
    return;
  }
  const current = currentTarget(key);
  if (
    result.status !== "captured" ||
    !current ||
    !unchangedSince(current.data, asked) ||
    sameAnalyticsChartCopy(result.chart, current.data)
  ) {
    return;
  }
  current.onChange(result.chart);
}

function enqueue(documentId: string, job: () => Promise<void>): Promise<void> {
  const run = (queues.get(documentId) ?? Promise.resolve()).then(job);
  const tail = run.catch(() => undefined);
  queues.set(documentId, tail);
  void tail.then(() => {
    if (queues.get(documentId) === tail) queues.delete(documentId);
  });
  return tail;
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
  const target = useRef<RefreshTarget>({ data, enabled, onChange });

  useEffect(() => {
    target.current = { data, enabled, onChange };
  });

  useEffect(() => {
    if (!key) return;
    targets.set(key, [...(targets.get(key) ?? []), target]);
    return () => {
      const others = (targets.get(key) ?? []).filter((view) => view !== target);
      if (others.length > 0) targets.set(key, others);
      else targets.delete(key);
    };
  }, [key]);

  useEffect(() => {
    if (!key || !documentId || !enabled || pending.has(key)) return;
    if (!asks.due(key, data.capturedAt)) return;
    pending.add(key);
    void enqueue(documentId, () => refreshChart(key, documentId, blockId)).then(
      () => pending.delete(key),
    );
  }, [key, documentId, blockId, enabled, data.capturedAt]);
}
