import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import {
  contentDatabaseConstrainedQueryFilter,
  contentDatabaseQueryFilter,
} from "@/hooks/use-content-database";
import { useDocument } from "@/hooks/use-documents";
import { documentQueryKey } from "@/lib/document-query";
import { documentReadFailure } from "@/lib/document-read-failures";
import { isDocumentNotYetVisibleError } from "@/lib/document-scoped-read-retry";

export const COLLECTION_SOURCE_RECHECK_DELAYS_MS = [1000, 2000, 4000];

export function useCollectionSource(
  databaseId: string | null | undefined,
  databaseDocumentId: string | null | undefined,
) {
  const queryClient = useQueryClient();
  const id = databaseDocumentId || null;
  const read = useDocument(id);
  const { data: document, refetch } = read;
  const failing = id !== null && read.errorUpdatedAt > read.dataUpdatedAt;
  const refused =
    failing &&
    document === undefined &&
    isDocumentNotYetVisibleError(
      documentReadFailure(queryClient, documentQueryKey(id), read),
    );
  const failureRun = failing ? id : null;
  const [gaveUpOn, setGaveUpOn] = useState<string | null>(null);
  if (gaveUpOn !== null && gaveUpOn !== failureRun) setGaveUpOn(null);
  const gaveUp = failureRun !== null && gaveUpOn === failureRun;

  useEffect(() => {
    if (failureRun === null) return;
    const stop = new AbortController();
    const stopped = () => stop.signal.aborted;
    let timer: number | undefined;
    const pause = (ms: number) =>
      new Promise<void>((resolve) => {
        timer = window.setTimeout(resolve, ms);
      });
    void (async () => {
      for (const delay of COLLECTION_SOURCE_RECHECK_DELAYS_MS) {
        await pause(delay);
        if (stopped()) return;
        const result = await refetch({ cancelRefetch: false });
        if (stopped() || result.isSuccess) return;
      }
      setGaveUpOn(failureRun);
    })();
    return () => {
      stop.abort();
      window.clearTimeout(timer);
    };
  }, [failureRun, refetch]);

  const recoveringFrom = useRef<string | null>(null);
  useEffect(() => {
    if (failing) {
      recoveringFrom.current = id;
      return;
    }
    if (!document || !id || recoveringFrom.current !== id) return;
    recoveringFrom.current = null;
    void queryClient.invalidateQueries(contentDatabaseQueryFilter(id), {
      cancelRefetch: false,
    });
    void queryClient.invalidateQueries(
      contentDatabaseConstrainedQueryFilter(id),
      { cancelRefetch: false },
    );
  }, [document, failing, id, queryClient]);

  const wrongCollection =
    document !== undefined &&
    (!document.database || document.database.id !== databaseId);
  const unavailable =
    !databaseId ||
    !id ||
    wrongCollection ||
    (failing && document === undefined && (refused || gaveUp));

  return { document, unavailable };
}
