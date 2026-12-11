import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  dedupeCollabUsersByEmail,
  emailToColor,
  emailToName,
  type CollabUser,
} from "@agent-native/toolkit/collab-ui";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarImage,
} from "@agent-native/toolkit/ui/base-ui/avatar";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { Input, InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemGroupLabel,
  ItemMedia,
  ItemTitle,
} from "@agent-native/toolkit/ui/base-ui/item";
import {
  Popover,
  PopoverPopup,
  PopoverTitle,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { Separator } from "@agent-native/toolkit/ui/base-ui/separator";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import {
  ChevronDownIcon,
  Cross2Icon,
  MagnifyingGlassIcon,
} from "@radix-ui/react-icons";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router";

import type { DesignViewer } from "@/hooks/use-design-viewers";
import { formatRelativeTime } from "@/lib/format-edited";
import { cn } from "@/lib/utils";

const AGENT_EMAIL = "agent@system";
const MAX_AVATARS = 3;
const NAV_ITEM = "[data-presence-nav]";

export interface DesignPresenceBarProps {
  activeUsers: CollabUser[];
  agentPresent?: boolean;
  agentActive?: boolean;
  currentUserEmail?: string | undefined;
  className?: string;
  onAvatarClick?: (user: CollabUser | null) => void;
  disableAgentClick?: boolean;
  followingEmail?: string | null;
  viewingByEmail?: Readonly<Record<string, string>>;
  previousViewers?: readonly DesignViewer[] | undefined;
  spotlight?:
    | {
        state: "idle" | "mine" | "other";
        otherName?: string | undefined;
        requested: boolean;
        onSpotlightMe: () => void;
        onStop: () => void;
        onRequestTakeover: () => void;
      }
    | undefined;
}

const sameEmail = (
  a: string | null | undefined,
  b: string | null | undefined,
) =>
  a != null && b != null && a.trim().toLowerCase() === b.trim().toLowerCase();

interface AvatarPerson {
  email: string;
  name?: string | undefined;
  color?: string | null | undefined;
  avatarUrl?: string | null | undefined;
}

function PersonAvatar({ user }: { user: AvatarPerson }) {
  const name = user.name || emailToName(user.email);
  return (
    <Avatar>
      {user.avatarUrl ? <AvatarImage src={user.avatarUrl} alt="" /> : null}
      <AvatarFallback
        /* guard:allow-raw-color — initials sit on a generated user color, not a themed surface */
        className="text-white"
        style={{ backgroundColor: user.color || emailToColor(user.email) }}
      >
        {name.charAt(0)}
      </AvatarFallback>
    </Avatar>
  );
}

function AgentAvatar({ active }: { active: boolean }) {
  return (
    <Avatar className={cn(active && "animate-pulse")}>
      <AvatarFallback
        /* guard:allow-raw-color — the logo's black mark needs a white plate in both themes */
        style={{ backgroundColor: "white" }}
      >
        <img src="/agent-native-icon-light.svg" alt="" width={14} />
      </AvatarFallback>
    </Avatar>
  );
}

interface PersonRow {
  key: string;
  user: CollabUser | null;
  name: string;
  detail: string | undefined;
  following: boolean;
  canFollow: boolean;
  isYou: boolean;
}

function PersonItem({
  row,
  agentActive,
  onToggle,
}: {
  row: PersonRow;
  agentActive: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const content = (
    <>
      <ItemMedia>
        {row.user ? (
          <PersonAvatar user={row.user} />
        ) : (
          <AgentAvatar active={agentActive} />
        )}
      </ItemMedia>
      <ItemContent>
        <ItemTitle>
          {row.isYou ? t("presence.you", { name: row.name }) : row.name}
        </ItemTitle>
        {row.detail ? <ItemDescription>{row.detail}</ItemDescription> : null}
      </ItemContent>
      {row.following ? (
        <ItemActions>
          <Badge color="accent">{t("presence.following")}</Badge>
        </ItemActions>
      ) : null}
    </>
  );
  if (!row.canFollow) return <Item size="xs">{content}</Item>;
  return (
    <Item
      size="xs"
      render={
        <button
          type="button"
          data-presence-nav
          aria-label={t(
            row.following
              ? "presence.stopFollowingName"
              : "presence.followName",
            { name: row.name },
          )}
          onClick={onToggle}
        />
      }
    >
      {content}
    </Item>
  );
}

export function DesignPresenceBar({
  activeUsers,
  agentPresent,
  agentActive,
  currentUserEmail,
  className,
  onAvatarClick,
  disableAgentClick,
  followingEmail,
  viewingByEmail,
  previousViewers,
  spotlight,
}: DesignPresenceBarProps) {
  const t = useT();
  const { locale } = useLocale();
  const popupRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const { humans, showAgent } = useMemo(() => {
    const unique = dedupeCollabUsersByEmail(activeUsers);
    const people = unique.filter((user) => !sameEmail(user.email, AGENT_EMAIL));
    const me = people.find((user) => sameEmail(user.email, currentUserEmail));
    return {
      humans: me ? [me, ...people.filter((user) => user !== me)] : people,
      showAgent:
        !!agentPresent ||
        !!agentActive ||
        unique.some((user) => sameEmail(user.email, AGENT_EMAIL)),
    };
  }, [activeUsers, currentUserEmail, agentPresent, agentActive]);

  if (!showAgent && humans.length === 0) return null;

  const viewingDetail = (email: string) => {
    const page = viewingByEmail?.[email.trim().toLowerCase()];
    return page ? t("presence.viewing", { page }) : undefined;
  };
  const rows: PersonRow[] = humans.map((user) => {
    const isYou = sameEmail(user.email, currentUserEmail);
    return {
      key: user.email,
      user,
      name: user.name || emailToName(user.email),
      detail: isYou ? undefined : viewingDetail(user.email),
      following: sameEmail(user.email, followingEmail),
      canFollow: !isYou && !!onAvatarClick,
      isYou,
    };
  });
  const agentRow: PersonRow | null = showAgent
    ? {
        key: AGENT_EMAIL,
        user: null,
        name: t("presence.agent"),
        detail: agentActive ? t("presence.agentEditing") : undefined,
        following: sameEmail(followingEmail, AGENT_EMAIL),
        canFollow: !disableAgentClick && !!onAvatarClick,
        isYou: false,
      }
    : null;

  const you = rows.find((row) => row.isYou);
  const others = rows.filter((row) => !row.isYou);
  const needle = query.trim().toLowerCase();
  const matches = (name: string, email: string | undefined) =>
    needle === "" ||
    name.toLowerCase().includes(needle) ||
    (email?.toLowerCase().includes(needle) ?? false);
  const listed = [...others, ...(agentRow ? [agentRow] : [])].filter((row) =>
    matches(row.name, row.user?.email),
  );
  const previous = (previousViewers ?? []).filter(
    (viewer) =>
      !sameEmail(viewer.email, currentUserEmail) &&
      !humans.some((user) => sameEmail(user.email, viewer.email)) &&
      matches(viewer.name || emailToName(viewer.email), viewer.email),
  );
  const followed = [...rows, ...(agentRow ? [agentRow] : [])].find(
    (row) => row.following,
  );

  const stack: (CollabUser | null)[] = [
    ...rows.map((row) => row.user),
    ...(agentRow ? [null] : []),
  ];
  const shown = stack.slice(0, MAX_AVATARS);
  const hidden = stack.length - shown.length;
  const names = [...rows, ...(agentRow ? [agentRow] : [])].map(
    (row) => row.name,
  );

  const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(NAV_ITEM),
    );
    const at = items.indexOf(event.target as HTMLElement);
    if (at === -1) return;
    const target = at + (event.key === "ArrowDown" ? 1 : -1);
    if (target < 0 || target >= items.length) return;
    event.preventDefault();
    items[target]?.focus();
  };

  const toggle = (row: PersonRow) => onAvatarClick?.(row.user);

  return (
    <div className={cn("flex items-center gap-1", className)}>
      {followed ? (
        <Button
          type="button"
          variant="soft"
          color="accent"
          size="md"
          aria-label={t("presence.stopFollowingName", { name: followed.name })}
          onClick={() => toggle(followed)}
        >
          {t("presence.followingName", { name: followed.name })}
          <Cross2Icon aria-hidden />
        </Button>
      ) : null}
      <Popover onOpenChange={(open) => (open ? undefined : setQuery(""))}>
        <Tooltip>
          <TooltipTrigger
            render={
              <PopoverTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    color="gray"
                    size="md"
                    aria-label={t("presence.trigger", { count: humans.length })}
                  />
                }
              />
            }
          >
            <AvatarGroup aria-hidden>
              {shown.map((user, index) =>
                user ? (
                  <PersonAvatar key={user.email} user={user} />
                ) : (
                  <AgentAvatar key={`agent-${index}`} active={!!agentActive} />
                ),
              )}
              {hidden > 0 ? (
                <Avatar color="gray">
                  <AvatarFallback>{`+${hidden}`}</AvatarFallback>
                </Avatar>
              ) : null}
            </AvatarGroup>
            <ChevronDownIcon aria-hidden />
          </TooltipTrigger>
          <TooltipPopup side="bottom">{names.join(", ")}</TooltipPopup>
        </Tooltip>
        <PopoverPopup
          ref={popupRef}
          initialFocus={popupRef}
          side="bottom"
          align="end"
          width={288}
          padding="1"
        >
          <div className="flex flex-col" onKeyDown={moveFocus}>
            <PopoverTitle className="sr-only">
              {t("presence.panelTitle")}
            </PopoverTitle>
            {you ? (
              <PersonItem row={you} agentActive={false} onToggle={() => {}} />
            ) : null}
            {spotlight ? (
              <div className="p-2">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        type="button"
                        size="lg"
                        color="accent"
                        className="w-full"
                        data-presence-nav
                        disabled={spotlight.requested}
                        onClick={
                          spotlight.state === "mine"
                            ? spotlight.onStop
                            : spotlight.state === "other"
                              ? spotlight.onRequestTakeover
                              : spotlight.onSpotlightMe
                        }
                      >
                        {spotlight.state === "mine"
                          ? t("designEditor.spotlight.stopSpotlight")
                          : t("presence.spotlightMe")}
                      </Button>
                    }
                  />
                  {spotlight.state === "mine" ? null : (
                    <TooltipPopup side="bottom">
                      {spotlight.state === "other"
                        ? t("designEditor.spotlight.needsToAccept", {
                            name: spotlight.otherName ?? "",
                          })
                        : t("designEditor.spotlight.everyoneFollows")}
                    </TooltipPopup>
                  )}
                </Tooltip>
              </div>
            ) : null}
            <div className="px-2 pb-2">
              <Input
                type="search"
                size="lg"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("presence.search")}
                aria-label={t("presence.search")}
                data-presence-nav
              >
                <InputSlot>
                  <MagnifyingGlassIcon aria-hidden />
                </InputSlot>
              </Input>
            </div>
            {listed.length > 0 ? (
              <ItemGroup size="xs">
                <ItemGroupLabel>{t("presence.inThisFile")}</ItemGroupLabel>
                {listed.map((row) => (
                  <PersonItem
                    key={row.key}
                    row={row}
                    agentActive={!!agentActive}
                    onToggle={() => toggle(row)}
                  />
                ))}
              </ItemGroup>
            ) : null}
            {previous.length > 0 ? (
              <ItemGroup size="xs">
                <ItemGroupLabel>
                  {t("presence.previouslyViewed")}
                </ItemGroupLabel>
                {previous.map((viewer) => (
                  <Item key={viewer.email} size="xs">
                    <ItemMedia>
                      <PersonAvatar user={viewer} />
                    </ItemMedia>
                    <ItemContent>
                      <ItemTitle>
                        {viewer.name || emailToName(viewer.email)}
                      </ItemTitle>
                      <ItemDescription>
                        {formatRelativeTime(viewer.lastViewedAt, locale)}
                      </ItemDescription>
                    </ItemContent>
                  </Item>
                ))}
              </ItemGroup>
            ) : null}
            {listed.length === 0 && previous.length === 0 ? (
              <p className="m-0 px-2 py-2 text-sm text-fg-muted">
                {needle ? t("presence.noMatches") : t("presence.alone")}
              </p>
            ) : null}
            <Separator className="-mx-1 my-1 w-[calc(100%+var(--space-2))]" />
            <Item
              size="xs"
              render={<Link to="/settings/organization" data-presence-nav />}
            >
              <ItemContent>
                <ItemTitle>{t("presence.accountAndOrganizations")}</ItemTitle>
              </ItemContent>
            </Item>
          </div>
        </PopoverPopup>
      </Popover>
    </div>
  );
}
