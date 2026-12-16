import type { MailIdentityAlias } from "../../shared/mail-identity.js";
import { useMailIdentityAliases } from "./use-mail-identity-aliases";
import { useMailNavigationPersisted } from "./use-mail-navigation-persisted";

const SAMPLE_ALIAS_EMAIL = "team@example.test";

function sampleAliases(accountEmail: string): readonly MailIdentityAlias[] {
  return [
    {
      email: accountEmail,
      isPrimary: true,
      isDefault: true,
      treatAsAlias: true,
      active: true,
    },
    {
      email: SAMPLE_ALIAS_EMAIL,
      isPrimary: false,
      isDefault: false,
      treatAsAlias: true,
      active: true,
      verificationStatus: "accepted",
    },
  ];
}

/**
 * Send-as identities for the compose From field. Absent until the provider
 * answers; a failed read yields none, so the account address stays the sender.
 */
export function useComposeSenderAliases({
  accountEmail,
  enabled,
  sampleMode,
  viewerEmail,
}: {
  accountEmail: string | undefined;
  enabled: boolean;
  sampleMode: boolean;
  viewerEmail: string | undefined;
}): readonly MailIdentityAlias[] | undefined {
  const navigationPersistence = useMailNavigationPersisted(
    enabled && !sampleMode,
  );
  const query = useMailIdentityAliases({
    accountEmail: accountEmail ?? "",
    immediate: enabled,
    enabled:
      enabled &&
      navigationPersistence !== "pending" &&
      !sampleMode &&
      Boolean(accountEmail && viewerEmail),
  });
  if (sampleMode) return viewerEmail ? sampleAliases(viewerEmail) : undefined;
  return query.data?.aliases ?? undefined;
}
