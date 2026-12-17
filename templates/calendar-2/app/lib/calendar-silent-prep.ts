import { useSession } from "@agent-native/core/client/use-session";
import {
  CALENDAR_PRE_MEETING_BRIEFS,
  CALENDAR_SILENT_PREP_BOT,
} from "@shared/feature-flags";
import type { SilentPrepBot } from "@shared/silent-prep-bot";

import { useActionQuery } from "@/lib/calendar-action-hooks";

export type SilentPrepRoster = { bots: SilentPrepBot[] };

export type SilentPrepRequest = {
  eventId: string;
  requestId: string;
  prompt: string;
};

export const SILENT_PREP_BRIEF_RESOURCE = "calendar-silent-prep-brief";
export const SILENT_PREP_BOT_RESOURCE = "calendar-silent-prep-bot";

export function useSilentPrepFlag() {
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

  const preMeeting = flags.data?.[CALENDAR_PRE_MEETING_BRIEFS.key];
  return {
    enabled:
      !flags.isError &&
      (typeof preMeeting === "boolean"
        ? preMeeting
        : flags.data?.[CALENDAR_SILENT_PREP_BOT.key] === true),
    pending: flags.isPending,
    failed: flags.isError,
    refetch: flags.refetch,
  };
}
