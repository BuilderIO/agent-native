import { useT } from "@agent-native/core/client/i18n";
import {
  useAcceptInvitation,
  useJoinByDomain,
  useOrg,
} from "@agent-native/core/client/org";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Callout,
  CalloutActions,
  CalloutIcon,
  CalloutText,
} from "@agent-native/toolkit/ui/base-ui/callout";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import { ExclamationTriangleIcon } from "@radix-ui/react-icons";
import { IconUsersGroup } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

export function OrganizationInvitations({
  clearFloatingActions = false,
}: {
  clearFloatingActions?: boolean;
}) {
  const t = useT();
  const { data: org } = useOrg();
  const acceptInvitation = useAcceptInvitation();
  const joinByDomain = useJoinByDomain();

  const invitations = org?.pendingInvitations ?? [];
  const domainMatches = org?.domainMatches ?? [];
  if (invitations.length === 0 && domainMatches.length === 0) return null;

  const busy = acceptInvitation.isPending || joinByDomain.isPending;
  const error = (acceptInvitation.error ?? joinByDomain.error) as Error | null;
  const onError = (failure: unknown) =>
    toast.add({
      type: "error",
      title: failure instanceof Error ? failure.message : String(failure),
    });

  return (
    <div
      className={cn(
        "flex flex-col gap-2 px-4",
        clearFloatingActions ? "pt-16" : "pt-3",
      )}
      data-organization-invitations
    >
      {invitations.map((invitation) => (
        <Callout key={invitation.id} color="info">
          <CalloutIcon>
            <IconUsersGroup />
          </CalloutIcon>
          <CalloutText>
            {t("navigation.invitedToOrganization", {
              name: invitation.orgName,
            })}{" "}
            {t("org.invitedByLabel", { name: invitation.invitedBy })}
            {org?.orgId
              ? ` ${t("org.acceptInvitationOrgSwitchNotice", {
                  name: invitation.orgName,
                })}`
              : ""}
          </CalloutText>
          <CalloutActions>
            <Button
              loading={
                acceptInvitation.isPending &&
                acceptInvitation.variables === invitation.id
              }
              disabled={busy}
              onClick={() =>
                acceptInvitation.mutate(invitation.id, { onError })
              }
            >
              {t("org.accept")}
            </Button>
          </CalloutActions>
        </Callout>
      ))}
      {domainMatches.map((match) => (
        <Callout key={match.orgId} color="info">
          <CalloutIcon>
            <IconUsersGroup />
          </CalloutIcon>
          <CalloutText>
            {t("navigation.canJoinOrganization", { name: match.orgName })}
          </CalloutText>
          <CalloutActions>
            <Button
              loading={
                joinByDomain.isPending && joinByDomain.variables === match.orgId
              }
              disabled={busy}
              onClick={() => joinByDomain.mutate(match.orgId, { onError })}
            >
              {t("org.join")}
            </Button>
          </CalloutActions>
        </Callout>
      ))}
      {error ? (
        <Callout color="warning" role="alert">
          <CalloutIcon>
            <ExclamationTriangleIcon />
          </CalloutIcon>
          <CalloutText>{error.message}</CalloutText>
        </Callout>
      ) : null}
    </div>
  );
}
