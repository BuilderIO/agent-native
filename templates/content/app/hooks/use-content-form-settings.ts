import { appPath } from "@agent-native/core/client/api-path";
import { callAction, useActionQuery } from "@agent-native/core/client/hooks";
import type {
  ContentFormAudience,
  ContentFormSettings,
} from "@shared/content-forms";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

export interface ContentFormTarget {
  databaseId: string;
  viewId: string;
}

export interface ContentFormSettingsChange {
  audience?: ContentFormAudience;
  oneAnswerPerPerson?: boolean;
  acceptingAnswers?: boolean;
  thankYouMessage?: string;
  rotateLink?: boolean;
}

export const CONTENT_FORM_SETTINGS_QUERY_KEY = [
  "action",
  "get-content-form-settings",
] as const;

function settingsQueryKey(form: ContentFormTarget) {
  return [...CONTENT_FORM_SETTINGS_QUERY_KEY, form] as const;
}

export function useContentFormSettings(form: ContentFormTarget | null) {
  return useActionQuery<ContentFormSettings>(
    "get-content-form-settings",
    form ?? undefined,
    { enabled: !!form, staleTime: 30_000, retry: false },
  );
}

interface SettingsWaiter {
  resolve: (settings: ContentFormSettings) => void;
  reject: (error: unknown) => void;
}

interface SettingsLane {
  confirmed: ContentFormSettings | undefined;
  queued: {
    change: ContentFormSettingsChange;
    waiters: SettingsWaiter[];
  } | null;
}

const lanesByClient = new WeakMap<QueryClient, Map<string, SettingsLane>>();

function laneKey(form: ContentFormTarget) {
  return `${form.databaseId}\u0000${form.viewId}`;
}

function withAudienceRules(
  change: ContentFormSettingsChange,
): ContentFormSettingsChange {
  return change.audience === "anonymous"
    ? { ...change, oneAnswerPerPerson: false }
    : change;
}

function shownSettings(
  base: ContentFormSettings,
  change: ContentFormSettingsChange,
): ContentFormSettings {
  const { rotateLink: _rotate, ...shown } = withAudienceRules(change);
  return { ...base, ...shown };
}

function sendQueuedSettings(
  queryClient: QueryClient,
  form: ContentFormTarget,
  lanes: Map<string, SettingsLane>,
  lane: SettingsLane,
) {
  const key = settingsQueryKey(form);
  const batch = lane.queued;
  if (!batch) {
    lanes.delete(laneKey(form));
    if (lane.confirmed) queryClient.setQueryData(key, lane.confirmed);
    return;
  }
  lane.queued = null;
  void callAction("configure-content-form", {
    ...form,
    ...withAudienceRules(batch.change),
  }).then(
    (saved) => {
      lane.confirmed = saved;
      if (lane.queued) {
        queryClient.setQueryData(key, shownSettings(saved, lane.queued.change));
      }
      for (const waiter of batch.waiters) waiter.resolve(saved);
      sendQueuedSettings(queryClient, form, lanes, lane);
    },
    (error: unknown) => {
      if (lane.confirmed && lane.queued) {
        queryClient.setQueryData(
          key,
          shownSettings(lane.confirmed, lane.queued.change),
        );
      }
      for (const waiter of batch.waiters) waiter.reject(error);
      sendQueuedSettings(queryClient, form, lanes, lane);
    },
  );
}

export function useConfigureContentForm(form: ContentFormTarget) {
  const queryClient = useQueryClient();
  return useCallback(
    (change: ContentFormSettingsChange) =>
      new Promise<ContentFormSettings>((resolve, reject) => {
        const key = settingsQueryKey(form);
        let lanes = lanesByClient.get(queryClient);
        if (!lanes) {
          lanes = new Map();
          lanesByClient.set(queryClient, lanes);
        }
        const running = lanes.get(laneKey(form));
        const lane: SettingsLane = running ?? {
          confirmed: queryClient.getQueryData<ContentFormSettings>(key),
          queued: null,
        };
        lane.queued = {
          change: { ...lane.queued?.change, ...change },
          waiters: [...(lane.queued?.waiters ?? []), { resolve, reject }],
        };
        const shown = queryClient.getQueryData<ContentFormSettings>(key);
        if (shown) queryClient.setQueryData(key, shownSettings(shown, change));
        if (running) return;
        lanes.set(laneKey(form), lane);
        sendQueuedSettings(queryClient, form, lanes, lane);
      }),
    [form, queryClient],
  );
}

export function contentFormLinkUrl(path: string): string {
  return new URL(appPath(path), window.location.origin).toString();
}
