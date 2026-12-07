import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useOrg } from "@agent-native/core/client/org";
import { workspacePrivateIconUrl } from "@agent-native/core/client/uploads";
import { buildSettingsRoute } from "@agent-native/core/navigation";
import { ResourceIcon } from "@agent-native/toolkit/icons";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import {
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuText,
} from "@agent-native/toolkit/ui/base-ui/navigation-menu";
import { Separator } from "@agent-native/toolkit/ui/base-ui/separator";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import {
  IconArchive,
  IconLayoutGrid,
  IconSettings,
  IconUsers,
} from "@tabler/icons-react";
import { Link, useLocation } from "react-router";

interface TierLimit {
  status: "ok" | "unavailable";
  plan: string | null;
  upgradeUrl: string | null;
}

const PLAN_LABEL_KEYS = new Map([
  ["free", "navigation.planFree"],
  ["pro", "navigation.planPro"],
  ["enterprise", "navigation.planEnterprise"],
] as const);

function WorkspacePlanBadge() {
  const t = useT();
  const tier = useActionQuery<TierLimit>(
    "get-design-system-tier-limit",
    {},
    {
      staleTime: 5 * 60_000,
      retry: false,
    },
  );
  if (tier.isLoading) return <Skeleton render={<Badge />} className="w-8" />;
  const plan = tier.data?.status === "ok" ? tier.data.plan : null;
  const labelKey = plan ? PLAN_LABEL_KEYS.get(plan as "free") : undefined;
  const href = tier.data?.upgradeUrl;
  if (!labelKey || !href) return null;
  const label = t(labelKey);
  return (
    <Badge
      color="gray"
      aria-label={t("navigation.workspacePlan", { plan: label })}
      render={<a href={href} target="_blank" rel="noopener noreferrer" />}
    >
      {label}
    </Badge>
  );
}

export function DesignWorkspaceSection() {
  const t = useT();
  const location = useLocation();
  const { data: org } = useOrg();
  if (!org?.orgId) return null;

  const name = org.orgName ?? t("agentChat.accountMenu.personal");
  const items = [
    {
      route: "/files",
      icon: <IconLayoutGrid />,
      label: t("navigation.files"),
      active: location.pathname.startsWith("/files"),
    },
    {
      route: "/archive",
      icon: <IconArchive />,
      label: t("navigation.archive"),
      active: location.pathname.startsWith("/archive"),
    },
    {
      route: buildSettingsRoute("org"),
      icon: <IconSettings />,
      label: t("navigation.settings"),
      active: location.pathname.startsWith("/settings"),
    },
  ];

  return (
    <>
      <Separator />
      <NavigationMenuList aria-label={name}>
        <NavigationMenuItem>
          <NavigationMenuText
            leading={
              <ResourceIcon
                value={org.icon}
                size={16}
                resolveImageUrl={(image) =>
                  workspacePrivateIconUrl(org.orgId ?? "", image)
                }
                fallback={<IconUsers />}
              />
            }
            trailing={<WorkspacePlanBadge />}
          >
            <Text weight="strong">{name}</Text>
          </NavigationMenuText>
        </NavigationMenuItem>
        {items.map((item) => (
          <NavigationMenuItem key={item.route}>
            <NavigationMenuLink
              leading={item.icon}
              active={item.active}
              render={<Link to={item.route} />}
            >
              {item.label}
            </NavigationMenuLink>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </>
  );
}
