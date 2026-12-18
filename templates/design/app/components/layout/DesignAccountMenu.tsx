import { commercialSurfacesHidden } from "@agent-native/core/client/app-config";
import {
  useActionQuery,
  useAvatarUrl,
  useDemoModeStatus,
  useSession,
} from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useOrg, useSwitchOrg } from "@agent-native/core/client/org";
import { signOut } from "@agent-native/core/client/sign-out";
import {
  CHAT_MODEL_SELECTION_CHANGED_EVENT,
  chatModelSelectionStorageKey,
} from "@agent-native/core/client/use-chat-models";
import { setBrowserDemoModeEnabled } from "@agent-native/core/demo/browser-state";
import { buildSettingsRoute } from "@agent-native/core/navigation";
import { builderSubscriptionUpgradeUrl } from "@agent-native/core/shared/builder-link-tracking";
import type { UserProfile } from "@agent-native/core/user-profile/shared";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@agent-native/toolkit/ui/base-ui/avatar";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { useIconOnly } from "@agent-native/toolkit/ui/base-ui/icon-only";
import { Stack } from "@agent-native/toolkit/ui/base-ui/layout";
import { Link } from "@agent-native/toolkit/ui/base-ui/link";
import {
  Menu,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  NavigationMenuItem,
  NavigationMenuLink,
} from "@agent-native/toolkit/ui/base-ui/navigation-menu";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { Progress } from "@agent-native/toolkit/ui/base-ui/progress";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  ArrowTopRightIcon,
  ChevronDownIcon,
  ExclamationTriangleIcon,
} from "@radix-ui/react-icons";
import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";

import { CreateOrganizationDialog } from "./CreateOrganizationDialog";

function readChatEngineChoice(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = window.localStorage.getItem(chatModelSelectionStorageKey());
    const engine = raw ? (JSON.parse(raw) as { engine?: unknown }).engine : "";
    return typeof engine === "string" && engine ? engine : undefined;
  } catch {
    // coercion-ok: the composer treats an unreadable selection as none, so the chat sends no engine either.
    return undefined;
  }
}

function useChatEngineChoice(): string | undefined {
  const [engine, setEngine] = useState(readChatEngineChoice);
  useEffect(() => {
    const sync = () => setEngine(readChatEngineChoice());
    window.addEventListener(CHAT_MODEL_SELECTION_CHANGED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CHAT_MODEL_SELECTION_CHANGED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return engine;
}

interface BuilderCreditStatus {
  state: { kind: string; quotaSpent?: boolean };
  period?: "daily" | "monthly";
  balance?: number;
  quota?: {
    period: "daily" | "monthly";
    limit: number;
    used: number;
    remaining: number;
  };
}

export function DesignBuilderCreditNotice({
  showAtLimitOnly = false,
}: {
  showAtLimitOnly?: boolean;
}) {
  if (commercialSurfacesHidden()) return null;
  return <BuilderCreditMeter showAtLimitOnly={showAtLimitOnly} />;
}

function BuilderCreditMeter({ showAtLimitOnly }: { showAtLimitOnly: boolean }) {
  const t = useT();
  const { data: org } = useOrg();
  const chatEngine = useChatEngineChoice();
  const creditStatus = useActionQuery<BuilderCreditStatus | null>(
    "get-builder-credit-status",
    {
      orgId: org?.orgId ?? "",
      ...(chatEngine ? { engine: chatEngine } : {}),
    },
    {
      enabled: Boolean(org?.email),
      staleTime: 30_000,
      refetchInterval: 60_000,
      priority: "low",
      retry: false,
    },
  );
  const status = creditStatus.data;
  const quota = status?.quota;
  const usage =
    status &&
    typeof status.balance === "number" &&
    Number.isFinite(status.balance) &&
    quota &&
    Number.isFinite(quota.limit) &&
    quota.limit > 0 &&
    Number.isFinite(quota.used) &&
    Number.isFinite(quota.remaining)
      ? { balance: status.balance, quota }
      : null;
  const exhausted =
    status?.state.kind === "exhausted" ||
    (status?.state.kind === "unknown" && status.state.quotaSpent === true);
  const nearLimit =
    exhausted ||
    Boolean(usage && usage.quota.remaining <= usage.quota.limit * 0.2);
  if (creditStatus.isError || !(showAtLimitOnly ? exhausted : nearLimit)) {
    return null;
  }

  const period = usage?.quota.period ?? status?.period;
  const quotaLabel =
    period === "daily"
      ? t("agentChat.usage.dailyDefaultLimit")
      : period === "monthly"
        ? t("agentChat.usage.monthlyLimit")
        : null;
  const title = exhausted
    ? t("agentChat.billing.builderCreditLimitTitle")
    : t("agentChat.usage.builderCredits");
  const format = (value: number) =>
    value.toLocaleString(undefined, { maximumFractionDigits: 3 });
  const usedLabel = usage
    ? t("agentChat.usage.creditUsedOfLimit", {
        used: format(usage.quota.used),
        limit: format(usage.quota.limit),
      })
    : null;
  const percentUsed = usage
    ? Math.min(100, Math.max(0, (usage.quota.used / usage.quota.limit) * 100))
    : 100;
  const noticeLabel = usedLabel ? `${title}: ${usedLabel}` : title;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            color="gray"
            className="w-full justify-start"
            aria-label={noticeLabel}
          />
        }
      >
        {usage ? (
          <>
            <Text as="span" truncate className="flex-1 text-start">
              {t("agentChat.usage.builderCredits")}
            </Text>
            <Text as="span" size="1" color="gray">
              {usedLabel}
            </Text>
          </>
        ) : (
          <>
            <ExclamationTriangleIcon aria-hidden="true" />
            {title}
          </>
        )}
      </PopoverTrigger>
      <PopoverPopup side="top" align="start" aria-label={title}>
        <Stack gap={2}>
          <Text as="p" textStyle="label">
            {title}
          </Text>
          {usage ? (
            <>
              <Progress value={percentUsed} aria-label={usedLabel ?? title} />
              <Text as="p" size="1" color="gray">
                {usedLabel}
              </Text>
              {quotaLabel ? (
                <Text as="p" size="1" color="gray">
                  {quotaLabel}
                </Text>
              ) : null}
              <Text as="p" size="1" color="gray">
                {t("agentChat.usage.creditBalance")}: {format(usage.balance)}
              </Text>
              <Text as="p" size="1" color="gray">
                {t("agentChat.usage.creditRemaining", {
                  amount: format(usage.quota.remaining),
                })}
              </Text>
            </>
          ) : quotaLabel ? (
            <Text as="p" size="1" color="gray">
              {quotaLabel}
            </Text>
          ) : null}
          {exhausted ? (
            <Link
              href={builderSubscriptionUpgradeUrl(
                "builder_credit_limit_sidebar",
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t("agentChat.billing.builderCreditUpgrade")}
              <ArrowTopRightIcon aria-hidden="true" />
            </Link>
          ) : null}
        </Stack>
      </PopoverPopup>
    </Popover>
  );
}

function nameFromEmail(email: string | null | undefined): string {
  if (!email) return "";
  const local = email.split("@")[0] ?? email;
  return local
    .replace(/[._-]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function initials(name: string): string {
  return (
    name
      .split(/[ @._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function DesignAccountMenu({
  fallback = null,
}: {
  fallback?: ReactNode;
}) {
  const t = useT();
  const { data: org, isLoading } = useOrg();
  const { session } = useSession();
  const { enabled: demoModeEnabled } = useDemoModeStatus();
  const iconOnly = useIconOnly();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const switchOrg = useSwitchOrg({
    onPersisted: () => setMenuOpen(false),
  });
  const email = session?.email ?? org?.email ?? null;
  const profileQuery = useActionQuery<UserProfile>(
    "get-user-profile",
    undefined,
    { enabled: !!email },
  );
  const avatarUrl = useAvatarUrl(email);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      toast.add({ type: "error", title: t("agentChat.auth.logOutFailed") });
    } finally {
      setSigningOut(false);
    }
  };

  const selectOrg = (orgId: string) => {
    if (orgId === org?.orgId || switchOrg.isPending) return;
    switchOrg.mutate(orgId, {
      onError: (error) =>
        toast.add({
          type: "error",
          title: error instanceof Error ? error.message : String(error),
        }),
    });
  };

  if (!email) {
    return isLoading ? (
      <NavigationMenuItem>
        <NavigationMenuLink
          aria-disabled="true"
          aria-label={t("agentChat.accountMenu.loading")}
          leading={<Spinner />}
        >
          {null}
        </NavigationMenuLink>
      </NavigationMenuItem>
    ) : (
      fallback
    );
  }

  const orgs = org?.orgs ?? [];
  const canCreateOrg =
    org?.access?.canCreateOrg ?? org?.access?.orgCreation !== "closed";
  const displayName =
    profileQuery.data?.name || session?.name || nameFromEmail(email) || email;

  const trigger = (
    <NavigationMenuLink
      render={<MenuTrigger />}
      leading={
        <Avatar>
          {avatarUrl ? <AvatarImage src={avatarUrl} alt="" /> : null}
          <AvatarFallback>{initials(displayName)}</AvatarFallback>
        </Avatar>
      }
      trailing={
        <>
          {demoModeEnabled ? (
            <Badge color="accent">{t("agentChat.accountMenu.demoMode")}</Badge>
          ) : null}
          <ChevronDownIcon aria-hidden="true" />
        </>
      }
    >
      {displayName}
    </NavigationMenuLink>
  );

  return (
    <NavigationMenuItem>
      <Menu open={menuOpen} onOpenChange={setMenuOpen}>
        {iconOnly ? (
          trigger
        ) : (
          <Tooltip>
            <TooltipTrigger render={trigger} />
            <TooltipPopup side="right">{displayName}</TooltipPopup>
          </Tooltip>
        )}
        <MenuPopup
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          aria-label={t("agentChat.accountMenu.label")}
        >
          <MenuGroupLabel>{t("navigation.signedInAs")}</MenuGroupLabel>
          <MenuGroupLabel className="truncate">{email}</MenuGroupLabel>
          {demoModeEnabled ? (
            <>
              <MenuSeparator />
              <MenuGroupLabel role="status">
                {t("agentChat.accountMenu.demoModeOn")}
                {" · "}
                {t("agentChat.accountMenu.demoModeDescription")}
              </MenuGroupLabel>
              <MenuItem onClick={() => setBrowserDemoModeEnabled(false)}>
                {t("agentChat.accountMenu.turnOffDemoMode")}
              </MenuItem>
            </>
          ) : null}
          {orgs.length > 0 || canCreateOrg ? (
            <>
              <MenuSeparator />
              <MenuRadioGroup
                aria-label={t("navigation.organizations")}
                value={org?.orgId ?? ""}
                onValueChange={(value) => selectOrg(String(value))}
              >
                {orgs.map((o) => (
                  <MenuRadioItem
                    key={o.orgId}
                    value={o.orgId}
                    indicator="check"
                    closeOnClick={false}
                    disabled={switchOrg.isPending}
                    trailing={
                      switchOrg.isPending && switchOrg.variables === o.orgId ? (
                        <Spinner />
                      ) : undefined
                    }
                  >
                    {o.orgName}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
              {canCreateOrg ? (
                <MenuItem onClick={() => setCreateOrgOpen(true)}>
                  {t("agentChat.accountMenu.createOrganization")}…
                </MenuItem>
              ) : null}
            </>
          ) : null}
          <MenuSeparator />
          <MenuItem
            onClick={() => void navigate(buildSettingsRoute("account"))}
          >
            {t("agentChat.common.settings")}
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            disabled={signingOut}
            closeOnClick={false}
            onClick={() => void handleSignOut()}
            trailing={signingOut ? <Spinner /> : undefined}
          >
            {t("agentChat.auth.logOut")}
          </MenuItem>
        </MenuPopup>
      </Menu>
      <CreateOrganizationDialog
        open={createOrgOpen}
        onOpenChange={setCreateOrgOpen}
      />
    </NavigationMenuItem>
  );
}
