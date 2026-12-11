import { useT } from "@agent-native/core/client/i18n";
import { useOrgMembers, useOrgRole } from "@agent-native/core/client/org";
import { buildSettingsRoute } from "@agent-native/core/navigation";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Card } from "@agent-native/toolkit/ui/base-ui/card";
import { Heading } from "@agent-native/toolkit/ui/base-ui/heading";
import { Inline, Stack } from "@agent-native/toolkit/ui/base-ui/layout";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { Cross2Icon } from "@radix-ui/react-icons";
import { IconUserPlus } from "@tabler/icons-react";
import { useNavigate } from "react-router";

import { useNavPreferences } from "@/hooks/use-nav-preferences";

export function InviteMembersCard() {
  const t = useT();
  const navigate = useNavigate();
  const { org, canInviteMembers } = useOrgRole();
  const orgId = org?.orgId ?? null;
  const members = useOrgMembers(0);
  const { preferences, dismissInviteCard } = useNavPreferences({
    enabled: Boolean(orgId),
  });

  if (
    !orgId ||
    !canInviteMembers ||
    members.data?.totalCount !== 1 ||
    !preferences ||
    preferences.dismissedInviteOrgIds.includes(orgId)
  ) {
    return null;
  }

  return (
    <Card>
      <Stack gap={2}>
        <Stack gap={0}>
          <Inline justify="space-between">
            <Heading as="h2" textStyle="label-strong">
              {t("navigation.inviteCardTitle")}
            </Heading>
            <IconButton
              variant="ghost"
              color="gray"
              aria-label={t("navigation.dismissInviteCard")}
              onClick={() => dismissInviteCard(orgId)}
            >
              <Cross2Icon aria-hidden="true" />
            </IconButton>
          </Inline>
          <Text as="p" size="1" color="gray">
            {t("navigation.inviteCardDescription")}
          </Text>
        </Stack>
        <Button
          variant="outline"
          color="gray"
          className="w-full"
          onClick={() => void navigate(buildSettingsRoute("members"))}
        >
          <IconUserPlus aria-hidden="true" />
          {t("navigation.inviteMembers")}
        </Button>
      </Stack>
    </Card>
  );
}
