import {
  DEFAULT_INBOX_DENSITY,
  normalizeInboxDensity,
  type InboxDensity,
} from "../../shared/inbox-density";
import { useActionMutation, useActionQuery } from "../lib/mail-action-hooks";

export {
  DEFAULT_INBOX_DENSITY,
  INBOX_DENSITIES,
  normalizeInboxDensity,
} from "../../shared/inbox-density";
export type { InboxDensity } from "../../shared/inbox-density";

export type InboxDensityPreference = { density: InboxDensity };

export function useInboxDensity() {
  // Density is a cosmetic preference: a failed or unauthorized read must never
  // throw, because the throw lands in the route error boundary and replaces the
  // whole workspace with "Something went wrong". Fall back to the default and
  // let the query retry on its own.
  const { data } = useActionQuery<InboxDensityPreference>("get-inbox-density");
  return normalizeInboxDensity(data?.density ?? DEFAULT_INBOX_DENSITY);
}

export function useUpdateInboxDensity() {
  return useActionMutation<InboxDensityPreference, { density: InboxDensity }>(
    "update-inbox-density",
  );
}
