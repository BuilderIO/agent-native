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
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latestChange = useRef(0);
  const unsettled = useRef(0);
  const wanted = useRef(fullWidth);
  const saved = useRef(fullWidth);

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
      if (unsettled.current === 0) saved.current = fullWidth;
      const change = ++latestChange.current;
      unsettled.current += 1;
      wanted.current = next;
      await queryClient.cancelQueries(documentQueryFilter(documentId));
      writeCache(next);

      const save = queue.current.then(() =>
        setFullWidth.mutateAsync({ id: documentId, fullWidth: next }).then(
          () => {
            saved.current = next;
            return null;
          },
          (err: unknown) => err,
        ),
      );
      queue.current = save;
      const failure = await save;
      unsettled.current -= 1;

      if (change !== latestChange.current) {
        writeCache(wanted.current);
        return;
      }
      if (failure !== null) {
        writeCache(saved.current);
        toast.error(t("editor.toolbar.fullWidthUpdateFailed"), {
          description:
            failure instanceof Error
              ? failure.message
              : t("empty.genericError"),
        });
      }
      void queryClient.invalidateQueries(documentQueryFilter(documentId));
    },
    [documentId, fullWidth, queryClient, setFullWidth, t, writeCache],
  );

  return setPageFullWidth;
}
