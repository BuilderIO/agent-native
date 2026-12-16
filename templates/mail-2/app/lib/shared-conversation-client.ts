import { appPath } from "@agent-native/core/client/api-path";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import {
  sharedConversationCommentSchema,
  type SharedConversationResult,
  sharedConversationSnapshotSchema,
} from "../../shared/shared-conversation";

export class SharedConversationHttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`shared-conversation-read-${status}`);
    this.status = status;
  }
}

/**
 * Reads a shared conversation for a viewer who is not signed in. The public
 * route is the one place this app serves data outside the action surface: the
 * action endpoints require a session, a link viewer has none.
 */
export async function fetchSharedConversation(
  token: string,
  signal: AbortSignal,
): Promise<SharedConversationResult> {
  const response = await fetch(
    appPath(`/api/shared-mail/${encodeURIComponent(token)}`),
    { signal, cache: "no-store", headers: { Accept: "application/json" } },
  );
  // 404 and 410 carry a typed status body; anything else is a failed read.
  if (!response.ok && response.status !== 404 && response.status !== 410) {
    throw new SharedConversationHttpError(response.status);
  }
  const body: unknown = await response.json().catch((error) => {
    if (response.status === 404) return { status: "not-found" };
    if (response.status === 410) return { status: "revoked" };
    throw error;
  });
  const status = (body as { status?: unknown } | null)?.status;
  if (status === "revoked" || status === "not-found") return { status };
  if (response.status === 404) return { status: "not-found" };
  if (response.status === 410) return { status: "revoked" };
  if (status !== "found") throw new Error("shared-conversation-unreadable");
  const found = body as {
    kind: "thread" | "draft";
    sharedAt: string;
    comments: unknown;
  };
  const snapshot = sharedConversationSnapshotSchema.parse(
    (body as { snapshot: unknown }).snapshot,
  );
  return {
    status: "found",
    kind: found.kind,
    sharedAt: found.sharedAt,
    snapshot,
    comments: sharedConversationCommentSchema.array().parse(found.comments),
  };
}

export async function postSharedConversationComment(
  token: string,
  body: string,
) {
  const response = await fetch(
    appPath(`/api/shared-mail/${encodeURIComponent(token)}`),
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ body }),
    },
  );
  if (!response.ok) throw new SharedConversationHttpError(response.status);
  return sharedConversationCommentSchema.parse(await response.json());
}

function clearCachedSharedConversation(
  queryClient: ReturnType<typeof useQueryClient>,
  queryKey: readonly ["shared-mail-conversation", string],
): void {
  const cached = queryClient.getQueryCache().find({ queryKey, exact: true });
  cached?.setState({ data: undefined, dataUpdatedAt: 0 });
}

export function useSharedConversation(
  token: string,
  initialData?: SharedConversationResult,
) {
  const queryClient = useQueryClient();
  const queryKey = ["shared-mail-conversation", token] as const;
  const query = useQuery({
    queryKey,
    initialData,
    queryFn: async ({ signal }) => {
      try {
        const result = await fetchSharedConversation(token, signal);
        if (result.status !== "found") {
          clearCachedSharedConversation(queryClient, queryKey);
        }
        return result;
      } catch (error) {
        const status = (error as { status?: unknown } | null)?.status;
        if (status === 403 || status === 404 || status === 410) {
          clearCachedSharedConversation(queryClient, queryKey);
        }
        throw error;
      }
    },
    retry: false,
    staleTime: initialData === undefined ? 0 : Number.POSITIVE_INFINITY,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const refetchRef = useRef(query.refetch);
  refetchRef.current = query.refetch;
  useEffect(() => {
    if (typeof window === "undefined") return;
    const revalidate = () => void refetchRef.current({ cancelRefetch: false });
    window.addEventListener("focus", revalidate);
    return () => window.removeEventListener("focus", revalidate);
  }, [token]);
  return query;
}
