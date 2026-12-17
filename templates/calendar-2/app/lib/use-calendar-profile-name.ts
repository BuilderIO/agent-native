import {
  presentQaFixtureCalendarName,
  presentQaFixtureDisplayName,
} from "@shared/qa-fixture-identity";

import { useActionQuery } from "@/lib/calendar-action-hooks";

export function useCalendarProfileName(
  enabled: boolean,
  email: string | null,
  sessionName?: string | null,
) {
  const profile = useActionQuery<{ name?: string }>(
    "get-user-profile",
    {},
    {
      enabled,
      queryKeyScope: [email],
      staleTime: 60_000,
    },
  );

  const profileName = presentQaFixtureDisplayName(profile.data?.name);
  if (profileName) return profileName;
  if (email) return presentQaFixtureCalendarName(email);
  return presentQaFixtureDisplayName(sessionName) ?? "";
}
