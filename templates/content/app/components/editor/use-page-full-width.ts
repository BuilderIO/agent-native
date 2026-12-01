import { useT } from "@agent-native/core/client/i18n";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { toast } from "sonner";

import { useContentActionMutation } from "@/hooks/use-content-action-mutation";
import { documentQueryFilter } from "@/lib/document-query";

export function usePageFullWidth(documentId: string, fullWidth: boolean) {
  const t = useT();
  const queryClient = useQueryClient();
  const setFullWidth = useContentActionMutation("set-document-full-width", {
    invalidates: [],
  });
  const latestChange = useRef(0);

  const writeCache = useCallback(
    (next: boolean) => {
      queryClient.setQueriesData(
        documentQueryFilter(documentId),
        (old: unknown) =>
          old && typeof old === "object" ? { ...old, fullWidth: next } : old,
      );
    },
    [documentId, queryClient],
  );

  const setPageFullWidth = useCallback(
    async (next: boolean) => {
      if (next === fullWidth) return;
      const change = ++latestChange.current;
      const previous = fullWidth;
      await queryClient.cancelQueries(documentQueryFilter(documentId));
      writeCache(next);
      try {
        await setFullWidth.mutateAsync({ id: documentId, fullWidth: next });
      } catch (err) {
        if (change === latestChange.current) writeCache(previous);
        toast.error(t("editor.toolbar.fullWidthUpdateFailed"), {
          description:
            err instanceof Error ? err.message : t("empty.genericError"),
        });
      } finally {
        if (change === latestChange.current) {
          void queryClient.invalidateQueries(documentQueryFilter(documentId));
        }
      }
    },
    [documentId, fullWidth, queryClient, setFullWidth, t, writeCache],
  );

  return setPageFullWidth;
}
