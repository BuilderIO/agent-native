import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import {
  contentDatabaseConstrainedQueryFilter,
  contentDatabaseQueryFilter,
} from "@/hooks/use-content-database";
import { useDocument } from "@/hooks/use-documents";
import { useStableCallback } from "@/hooks/use-stable-callback";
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
  const document = read.data;
  const failing = id !== null && read.errorUpdatedAt > read.dataUpdatedAt;
  const refused =
    failing &&
    isDocumentNotYetVisibleError(
      documentReadFailure(queryClient, documentQueryKey(id), read),
    );
  const failureRun = failing ? `${id}:${read.dataUpdatedAt}` : null;
  const [gaveUpOn, setGaveUpOn] = useState<string | null>(null);
  const gaveUp = failureRun !== null && gaveUpOn === failureRun;
  const readAgain = useStableCallback(() =>
    read.refetch({ cancelRefetch: false }),
  );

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
        const result = await readAgain();
        if (stopped() || !result.isError) return;
      }
      setGaveUpOn(failureRun);
    })();
    return () => {
      stop.abort();
      window.clearTimeout(timer);
    };
  }, [failureRun, readAgain]);

  const recovering = useRef(false);
  useEffect(() => {
    if (failing) {
      recovering.current = true;
      return;
    }
    if (!document || !id || !recovering.current) return;
    recovering.current = false;
    void queryClient.invalidateQueries(contentDatabaseQueryFilter(id));
    void queryClient.invalidateQueries(
      contentDatabaseConstrainedQueryFilter(id),
    );
  }, [document, failing, id, queryClient]);

  const wrongCollection =
    document !== undefined &&
    (!document.database || document.database.id !== databaseId);
  const unavailable =
    !databaseId ||
    !id ||
    wrongCollection ||
    (failing && (document ? refused && gaveUp : refused || gaveUp));

  return { document, unavailable };
}
