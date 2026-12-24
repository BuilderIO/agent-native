import { agentNativePath } from "@agent-native/core/client/api-path";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

export function extensionsQueryOptions<TExtension>(
  includeGloballyHidden = false,
) {
  return {
    queryKey: ["extensions", { includeGloballyHidden }],
    queryFn: async (): Promise<TExtension[]> => {
      const res = await fetch(
        agentNativePath(
          includeGloballyHidden
            ? "/_agent-native/extensions?includeGloballyHidden=true"
            : "/_agent-native/extensions",
        ),
      );
      if (!res.ok) throw new Error(`Failed to load extensions (${res.status})`);
      return res.json();
    },
  };
}

/**
 * False only once the server has just confirmed that this person has no
 * extension: none of their own, none shared with them, and none hidden for
 * everyone. One they removed from their own list does not count, as the page
 * never shows it. Loading and failed checks count as "may have one", and so does
 * an older empty list that is being checked again, so a new share stays
 * reachable. The second request runs only when the first list is empty.
 */
export function useMayHaveExtensions(enabled: boolean): boolean {
  const listed = useQuery({
    ...extensionsQueryOptions<unknown>(),
    enabled,
    staleTime: 0,
  });
  const noneListed = isConfirmedEmpty(listed);
  const withHidden = useQuery({
    ...extensionsQueryOptions<unknown>(true),
    enabled: enabled && noneListed,
    staleTime: 0,
  });
  return !(noneListed && isConfirmedEmpty(withHidden));
}

function isConfirmedEmpty(list: UseQueryResult<unknown[]>): boolean {
  return (
    list.isSuccess && list.fetchStatus === "idle" && list.data.length === 0
  );
}
