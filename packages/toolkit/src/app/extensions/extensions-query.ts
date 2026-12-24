import { agentNativePath } from "@agent-native/core/client/api-path";
import { useQuery } from "@tanstack/react-query";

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
 * False only once the server has confirmed that this person has no extension:
 * none of their own, none shared with them, and none hidden for everyone. One
 * they removed from their own list does not count, as the page never shows it.
 * Loading and failed checks count as "may have one", so nobody loses access to
 * theirs. The second request runs only when the first list is empty.
 */
export function useMayHaveExtensions(enabled: boolean): boolean {
  const listed = useQuery({ ...extensionsQueryOptions<unknown>(), enabled });
  const noneListed = listed.isSuccess && listed.data.length === 0;
  const withHidden = useQuery({
    ...extensionsQueryOptions<unknown>(true),
    enabled: enabled && noneListed,
  });
  return !(noneListed && withHidden.isSuccess && withHidden.data.length === 0);
}
