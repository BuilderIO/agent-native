import type { CollabUser } from "@agent-native/core/client/collab";
import { emailToColor, emailToName } from "@agent-native/core/client/collab";
import { useAvatarUrl } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@agent-native/toolkit/ui/base-ui/avatar";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Menu,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import { CheckIcon, ChevronDownIcon } from "@radix-ui/react-icons";

import { cn } from "@/lib/utils";

export interface DesignCollaborator {
  user: CollabUser;
  image?: string;
  isCurrent?: boolean;
}

function userInitial(nameOrEmail: string): string {
  const trimmed = nameOrEmail.trim();
  if (!trimmed) return "?";
  return trimmed.charAt(0).toUpperCase();
}

function userColor(user: CollabUser): string {
  return user.color || emailToColor(user.email);
}

export function DesignCollaboratorAvatar({
  collaborator,
  className,
}: {
  collaborator: DesignCollaborator;
  className?: string;
}) {
  const label = collaborator.user.name || emailToName(collaborator.user.email);
  const storedAvatarUrl = useAvatarUrl(collaborator.user.email);
  const avatarUrl = storedAvatarUrl ?? collaborator.image;

  return (
    <Avatar
      className={cn(
        "border border-surface-raised shadow-elevation-1",
        className,
      )}
    >
      {avatarUrl ? <AvatarImage src={avatarUrl} alt={label} /> : null}
      <AvatarFallback
        /* guard:allow-raw-color — avatar initials sit on a generated user color, not a themed surface */
        className="text-white"
        style={{ backgroundColor: userColor(collaborator.user) }}
      >
        {userInitial(label || collaborator.user.email)}
      </AvatarFallback>
    </Avatar>
  );
}

export function DesignCollaboratorsMenu({
  collaborators,
  followingEmail,
  label,
  onAvatarClick,
}: {
  collaborators: DesignCollaborator[];
  followingEmail?: string | null;
  label: string;
  onAvatarClick?: (user: CollabUser | null) => void;
}) {
  const t = useT();
  if (collaborators.length === 0) return null;

  const visibleCollaborators = collaborators.slice(0, 3);
  const hasMultipleCollaborators = collaborators.length > 1;
  const followingLower = followingEmail?.trim().toLowerCase() ?? null;

  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            color="gray"
            className="min-w-0"
            aria-label={label}
          />
        }
      >
        <span className="flex items-center">
          {visibleCollaborators.map((collaborator, index) => (
            <DesignCollaboratorAvatar
              key={`${collaborator.user.email}:${index}`}
              collaborator={collaborator}
              {...(index > 0 && { className: "-ml-2" })}
            />
          ))}
        </span>
        {hasMultipleCollaborators ? <ChevronDownIcon /> : null}
      </MenuTrigger>
      <MenuPopup size="sm" align="start">
        <MenuGroup>
          <MenuGroupLabel>{label}</MenuGroupLabel>
          {collaborators.map((collaborator) => {
            const user = collaborator.user;
            const email = user.email.trim().toLowerCase();
            const isFollowing =
              followingLower != null && email === followingLower;
            const name = user.name || emailToName(user.email);

            return (
              <MenuItem
                key={user.email}
                closeOnClick={!collaborator.isCurrent}
                onClick={() => {
                  if (collaborator.isCurrent) return;
                  onAvatarClick?.(user);
                }}
                className={cn(collaborator.isCurrent && "cursor-default")}
              >
                <DesignCollaboratorAvatar collaborator={collaborator} />
                <span className="min-w-0 flex-1">
                  <span className="type-label block truncate">{name}</span>
                  <span className="type-caption block truncate text-fg-muted">
                    {user.email}
                  </span>
                </span>
                {collaborator.isCurrent ? (
                  <span className="type-caption text-fg-muted">
                    {t("presence.youLabel")}
                  </span>
                ) : isFollowing ? (
                  <CheckIcon className="text-fg-brand" />
                ) : (
                  <span className="type-caption text-fg-muted">
                    {t("presence.follow")}
                  </span>
                )}
              </MenuItem>
            );
          })}
        </MenuGroup>
      </MenuPopup>
    </Menu>
  );
}
