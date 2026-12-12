import { useAvatarUrl } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { useResourceAccessRequests } from "@agent-native/core/client/sharing/useAccessRequestReview";
import type {
  ShareButtonController,
  ShareButtonRole,
  ShareButtonShare,
} from "@agent-native/core/client/sharing/useShareButtonController";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@agent-native/toolkit/ui/base-ui/avatar";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@agent-native/toolkit/ui/base-ui/item";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { ChevronDownIcon } from "@radix-ui/react-icons";
import { IconUsersGroup } from "@tabler/icons-react";
import type { ReactNode } from "react";

import {
  ALL_ROLES,
  displayName,
  initial,
  memberImage,
  principalLabel,
  roleLabel,
  shareKey,
} from "./share-helpers";

export function RoleMenu({
  value,
  roles,
  onChange,
  onRemove,
  disabled,
  ariaLabel,
}: {
  value: ShareButtonRole;
  roles?: readonly ShareButtonRole[] | undefined;
  onChange: (role: ShareButtonRole) => void;
  onRemove?: (() => void) | undefined;
  disabled?: boolean | undefined;
  ariaLabel?: string | undefined;
}) {
  const t = useT();
  const offered = ALL_ROLES.filter(
    (role) => role === value || (roles ?? ALL_ROLES).includes(role),
  );
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            color="gray"
            disabled={disabled}
            aria-label={ariaLabel ?? t("agentChat.share.role")}
            data-testid="member-role"
          />
        }
      >
        {roleLabel(value, t)}
        <ChevronDownIcon aria-hidden="true" />
      </MenuTrigger>
      <MenuPopup align="end">
        <MenuRadioGroup
          value={value}
          onValueChange={(role) => onChange(role as ShareButtonRole)}
        >
          {offered.map((role) => (
            <MenuRadioItem key={role} value={role} indicator="check">
              {roleLabel(role, t)}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        {onRemove ? (
          <>
            <MenuSeparator />
            <MenuItem color="danger" onClick={onRemove}>
              {t("agentChat.share.removeAccess")}
            </MenuItem>
          </>
        ) : null}
      </MenuPopup>
    </Menu>
  );
}

export function ShareAvatar({
  email,
  image,
  label,
  group,
  icon,
}: {
  email?: string | undefined;
  image?: string | null | undefined;
  label: string;
  group?: boolean | undefined;
  icon?: ReactNode;
}) {
  const profileImage = image?.trim();
  const avatarUrl = useAvatarUrl(profileImage ? undefined : email);
  const src = profileImage || avatarUrl || undefined;
  return (
    <Avatar size="lg" {...(icon ? { color: "gray" as const } : {})}>
      {src ? <AvatarImage src={src} alt="" /> : null}
      <AvatarFallback>
        {icon ??
          (group ? <IconUsersGroup aria-hidden="true" /> : initial(label))}
      </AvatarFallback>
    </Avatar>
  );
}

function PrincipalRow({
  avatar,
  name,
  marker,
  badge,
  detail,
  trailing,
  busy,
}: {
  avatar: ReactNode;
  name: string;
  marker?: string | undefined;
  badge?: string | undefined;
  detail?: string | undefined;
  trailing: ReactNode;
  busy?: boolean | undefined;
}) {
  return (
    <Item
      size="sm"
      role="listitem"
      className={busy ? "opacity-60" : undefined}
      aria-busy={busy || undefined}
    >
      {avatar}
      <ItemContent>
        <ItemTitle>
          <span className="truncate">{name}</span>
          {marker ? (
            <span className="shrink-0 font-normal text-fg-muted">{marker}</span>
          ) : null}
          {badge ? (
            <Badge variant="outline" color="gray">
              {badge}
            </Badge>
          ) : null}
        </ItemTitle>
        {detail ? <ItemDescription>{detail}</ItemDescription> : null}
      </ItemContent>
      <ItemActions>{trailing}</ItemActions>
    </Item>
  );
}

export function SharePeopleList({
  controller,
  allowedRoles,
}: {
  controller: ShareButtonController;
  allowedRoles?: readonly ShareButtonRole[] | undefined;
}) {
  const t = useT();
  const {
    data,
    canManage,
    inFlight,
    knownMembers,
    shares,
    handleChangeRole,
    handleRemove,
  } = controller;
  const ownerName = data?.ownerEmail
    ? data.ownerDisplayName?.trim() ||
      displayName(data.ownerEmail, knownMembers, t)
    : "";
  return (
    <>
      <ItemGroup role="list">
        {data?.ownerEmail ? (
          <PrincipalRow
            avatar={
              <ShareAvatar
                email={data.ownerEmail}
                image={memberImage(data.ownerEmail, knownMembers)}
                label={ownerName}
              />
            }
            name={ownerName}
            detail={ownerName === data.ownerEmail ? undefined : data.ownerEmail}
            marker={
              data.role === "owner" ? t("agentChat.share.you") : undefined
            }
            trailing={
              <span className="type-caption px-2 text-fg-muted">
                {t("agentChat.share.owner")}
              </span>
            }
          />
        ) : null}
        {shares.map((share: ShareButtonShare) => {
          const label = principalLabel(share, knownMembers, t);
          const busy = inFlight.has(shareKey(share));
          const person = share.principalType === "user" && !share.agent;
          return (
            <PrincipalRow
              key={shareKey(share)}
              busy={busy}
              avatar={
                <ShareAvatar
                  email={person ? share.principalId : undefined}
                  image={
                    person
                      ? memberImage(share.principalId, knownMembers)
                      : undefined
                  }
                  label={label}
                  group={
                    share.principalType === "org" ||
                    share.principalType === "group"
                  }
                />
              }
              name={label}
              badge={share.agent ? t("agentChat.share.agentBadge") : undefined}
              detail={
                share.principalType === "group"
                  ? t("agentChat.share.userGroup")
                  : person &&
                      share.principalId.includes("@") &&
                      label !== share.principalId
                    ? share.principalId
                    : undefined
              }
              trailing={
                canManage ? (
                  <RoleMenu
                    value={share.role}
                    roles={allowedRoles}
                    disabled={busy}
                    onChange={(role) => handleChangeRole(share, role)}
                    onRemove={() => handleRemove(share)}
                  />
                ) : (
                  <span className="type-caption px-2 text-fg-muted">
                    {roleLabel(share.role, t)}
                  </span>
                )
              }
            />
          );
        })}
      </ItemGroup>
      {!shares.length && !data?.ownerEmail ? (
        <p className="type-label py-1 text-fg-muted">
          {t("agentChat.share.noAccess")}
        </p>
      ) : null}
      {data?.displayNamesUnavailable ? (
        <p role="status" className="type-caption py-1 text-fg-muted">
          {t("agentChat.share.namesUnavailable")}
        </p>
      ) : null}
    </>
  );
}

export function ShareAccessRequests({
  resourceType,
  resourceId,
}: {
  resourceType: string;
  resourceId: string;
}) {
  const t = useT();
  const { requests, hasMore, isError, refetch, decisions } =
    useResourceAccessRequests({ resourceType, resourceId });
  const error = decisions.error;
  const unemailed = decisions.unemailed;
  if (!isError && !requests.length && !error && !unemailed) return null;
  const decide = (run: () => Promise<void>) =>
    void run().catch(() => undefined);
  return (
    <section className="flex flex-col gap-1">
      {isError ? (
        <div className="flex items-center gap-2">
          <span role="alert" className="type-label text-fg-muted">
            {t("agentChat.share.accessRequestsLoadFailed")}
          </span>
          <Button variant="ghost" color="gray" onClick={() => void refetch()}>
            {t("agentChat.accessRequest.retry")}
          </Button>
        </div>
      ) : (
        <>
          <h3 className="type-label">{t("agentChat.share.accessRequests")}</h3>
          <ul className="m-0 flex list-none flex-col p-0">
            {requests.map((request) => {
              const name =
                request.requester.name?.trim() || request.requester.email;
              const deciding = decisions.pendingId === request.id;
              return (
                <li key={request.id} className="flex items-center gap-2 py-1">
                  <ShareAvatar email={request.requester.email} label={name} />
                  <div className="min-w-0 flex-1">
                    <div className="type-label truncate">{name}</div>
                    {request.requester.name ? (
                      <div className="type-caption truncate text-fg-muted">
                        {request.requester.email}
                      </div>
                    ) : null}
                    {request.note ? (
                      <div className="type-caption line-clamp-2 break-words text-fg-muted">
                        {request.note}
                      </div>
                    ) : null}
                  </div>
                  <Button
                    loading={deciding}
                    aria-label={t("agentChat.share.allowRequestFrom", { name })}
                    onClick={() =>
                      decide(() => decisions.approve(request, "viewer"))
                    }
                  >
                    {t("agentChat.accessRequest.allow")}
                  </Button>
                  <Button
                    variant="ghost"
                    color="gray"
                    disabled={deciding}
                    aria-label={t("agentChat.share.declineRequestFrom", {
                      name,
                    })}
                    onClick={() => decide(() => decisions.decline(request))}
                  >
                    {t("agentChat.accessRequest.decline")}
                  </Button>
                </li>
              );
            })}
          </ul>
          {hasMore ? (
            <p className="type-caption text-fg-muted">
              {t("agentChat.share.accessRequestsNewest", {
                count: requests.length,
              })}
            </p>
          ) : null}
        </>
      )}
      {unemailed ? (
        <p role="status" className="type-caption text-fg-muted">
          {t("agentChat.accessRequest.emailFailed", {
            name: unemailed.requester.name?.trim() || unemailed.requester.email,
          })}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="type-caption text-fg-danger">
          {error.errorCode === "access_request_stale"
            ? t("agentChat.accessRequest.stale")
            : (error.message ?? t("agentChat.accessRequest.decisionFailed"))}
        </p>
      ) : null}
    </section>
  );
}
