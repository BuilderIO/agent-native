import {
  useActionMutation,
  useActionQuery,
} from "@agent-native/core/client/hooks";
import {
  withDismissedInviteOrg,
  type NavPreferences,
} from "@shared/nav-preferences";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";

const NAV_PREFERENCES_QUERY_KEY = ["action", "get-nav-preferences", undefined];

export function useNavPreferences({ enabled }: { enabled: boolean }) {
  const queryClient = useQueryClient();
  const query = useActionQuery<NavPreferences>(
    "get-nav-preferences",
    undefined,
    {
      enabled,
      staleTime: Number.POSITIVE_INFINITY,
    },
  );
  const { mutate } = useActionMutation<NavPreferences, { orgId: string }>(
    "dismiss-invite-card",
    {
      method: "PUT",
      errorNotification: "shared",
      skipActionQueryInvalidation: true,
      onError: () => {
        void query.refetch();
      },
    },
  );

  const dismissInviteCard = useCallback(
    (orgId: string) => {
      const current = queryClient.getQueryData<NavPreferences>(
        NAV_PREFERENCES_QUERY_KEY,
      );
      if (!current) return;
      void queryClient.cancelQueries({ queryKey: NAV_PREFERENCES_QUERY_KEY });
      queryClient.setQueryData<NavPreferences>(
        NAV_PREFERENCES_QUERY_KEY,
        withDismissedInviteOrg(current, orgId),
      );
      mutate({ orgId });
    },
    [mutate, queryClient],
  );

  return { preferences: query.data, dismissInviteCard };
}
