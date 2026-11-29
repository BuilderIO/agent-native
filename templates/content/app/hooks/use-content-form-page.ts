import { callAction, useActionQuery } from "@agent-native/core/client/hooks";
import type { ContentFormPageRead } from "@shared/form-page-schemas";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

import {
  invalidateContentQueries,
  SEARCH_QUERY_KEYS,
  useContentActionMutation,
} from "./use-content-action-mutation";
import {
  contentDatabaseConstrainedQueryFilter,
  contentDatabaseQueryFilter,
} from "./use-content-database";

export const CONTENT_FORM_PAGE_QUERY_KEY = [
  "action",
  "get-content-form-page",
] as const;

export type ContentFormPageParams =
  | { documentId: string }
  | { databaseId: string; viewId: string };

/** Whether a read is of the form these params name, so it may stand in while they load. */
export function isReadOfContentFormPage(
  read: ContentFormPageRead | undefined,
  params: ContentFormPageParams | undefined,
): read is ContentFormPageRead {
  const form = read?.form;
  if (!form || !params) return false;
  return "documentId" in params
    ? form.pageDocumentId === params.documentId
    : form.databaseId === params.databaseId && form.viewId === params.viewId;
}

export function useContentFormPage(params: ContentFormPageParams | undefined) {
  return useActionQuery<ContentFormPageRead>("get-content-form-page", params, {
    enabled: !!params,
    staleTime: 30_000,
    placeholderData: (previous) =>
      isReadOfContentFormPage(previous, params) ? previous : undefined,
  });
}

export function useCreateContentFormPage(databaseDocumentId: string) {
  return useContentActionMutation("create-content-form-page", {
    invalidates: [
      CONTENT_FORM_PAGE_QUERY_KEY,
      ["action", "get-content-form-settings"],
      ["action", "list-documents"],
      contentDatabaseQueryFilter(databaseDocumentId),
      ...SEARCH_QUERY_KEYS,
    ],
  });
}

export function useInvalidateContentFormPage() {
  const queryClient = useQueryClient();
  return useCallback(
    (databaseDocumentId: string) =>
      invalidateContentQueries(queryClient, [
        CONTENT_FORM_PAGE_QUERY_KEY,
        contentDatabaseQueryFilter(databaseDocumentId),
        contentDatabaseConstrainedQueryFilter(databaseDocumentId),
      ]),
    [queryClient],
  );
}

export function callContentFormQuestionAction<
  TName extends "add-content-form-question" | "update-content-form-question",
>(name: TName, params: Parameters<typeof callAction<undefined, TName>>[1]) {
  return callAction<undefined, TName>(name, params);
}

const QUESTION_ERROR_KEYS: Record<string, string> = {
  column_has_answers: "formCanvas.kindFixedAnswers",
  column_in_saved_view: "formCanvas.kindFixedView",
  kind_fixed: "formCanvas.kindFixedOther",
  OPTION_IN_USE: "formCanvas.choiceInUse",
  column_not_askable: "formCanvas.columnDeleted",
};

export function contentFormQuestionErrorMessage(
  error: unknown,
  t: (key: string) => string,
): string | undefined {
  const code = (error as { errorCode?: unknown } | null)?.errorCode;
  const key = typeof code === "string" ? QUESTION_ERROR_KEYS[code] : undefined;
  return key ? t(key) : undefined;
}
