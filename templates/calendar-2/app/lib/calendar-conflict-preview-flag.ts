import { useSession } from "@agent-native/core/client/use-session";
import { CALENDAR_CONFLICT_PREVIEW } from "@shared/feature-flags";

import { useActionQuery } from "@/lib/calendar-action-hooks";

export function useConflictPreviewFlag() {
  const session = useSession();
  const flags = useActionQuery<Record<string, boolean>>(
    "get-feature-flags",
    undefined,
    {
      enabled: session.status === "authenticated",
      interactive: false,
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: false,
    },
  );

  return {
    enabled:
      session.status === "authenticated" &&
      !flags.isError &&
      flags.data?.[CALENDAR_CONFLICT_PREVIEW.key] === true,
    pending: flags.isPending,
    failed: flags.isError,
    refetch: flags.refetch,
  };
}
