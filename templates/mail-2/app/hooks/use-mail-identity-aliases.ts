import type { MailIdentityAlias } from "../../shared/mail-identity.js";
import { useDeferredReadOpen } from "../lib/inbox-first-paint";
import { useActionQuery } from "../lib/mail-action-hooks";

export const MAIL_IDENTITY_ALIASES_STALE_MS = 5 * 60_000;

export function useMailIdentityAliases({
  accountEmail,
  enabled,
  immediate = false,
}: {
  accountEmail: string;
  enabled: boolean;
  immediate?: boolean;
}) {
  const normalizedAccount = accountEmail.trim().toLowerCase();
  const open = useDeferredReadOpen(immediate);
  return useActionQuery<{ aliases: MailIdentityAlias[] | null }>(
    "get-mail-identity-aliases",
    { accountEmail: normalizedAccount },
    {
      method: "POST",
      enabled: enabled && open && Boolean(normalizedAccount),
      staleTime: MAIL_IDENTITY_ALIASES_STALE_MS,
      retry: false,
      retryOnMount: false,
      queryKeyScope: [normalizedAccount],
    },
  );
}
