import { appPath } from "@agent-native/core/client/api-path";
import { callAction, useActionQuery } from "@agent-native/core/client/hooks";
import type {
  ContentFormAudience,
  ContentFormSettings,
} from "@shared/content-forms";
import { useQueryClient } from "@tanstack/react-query";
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

export function useConfigureContentForm(form: ContentFormTarget) {
  const queryClient = useQueryClient();
  return useCallback(
    async (change: ContentFormSettingsChange) => {
      const key = settingsQueryKey(form);
      const before = queryClient.getQueryData<ContentFormSettings>(key);
      if (before) {
        const { rotateLink: _rotate, ...shown } = change;
        queryClient.setQueryData<ContentFormSettings>(key, {
          ...before,
          ...shown,
          ...(change.audience === "anonymous"
            ? { oneAnswerPerPerson: false }
            : {}),
        });
      }
      try {
        const saved = await callAction("configure-content-form", {
          ...form,
          ...change,
          ...(change.audience === "anonymous"
            ? { oneAnswerPerPerson: false }
            : {}),
        });
        queryClient.setQueryData(key, saved);
        return saved;
      } catch (error) {
        if (before) queryClient.setQueryData(key, before);
        throw error;
      }
    },
    [form, queryClient],
  );
}

export function contentFormLinkUrl(path: string): string {
  return new URL(appPath(path), window.location.origin).toString();
}
