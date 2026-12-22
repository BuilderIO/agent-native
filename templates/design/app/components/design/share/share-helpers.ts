import type { useT } from "@agent-native/core/client/i18n";
import type {
  ShareButtonOrgMember,
  ShareButtonRole,
  ShareButtonShare,
  ShareButtonVisibility,
} from "@agent-native/core/client/sharing/useShareButtonController";

export type ShareTranslate = ReturnType<typeof useT>;

export const ALL_ROLES: readonly ShareButtonRole[] = [
  "viewer",
  "commenter",
  "editor",
  "admin",
];

export const LINK_ROLES: readonly ShareButtonRole[] = ["viewer", "commenter"];

const ROLE_KEYS: Record<ShareButtonRole, string> = {
  viewer: "agentChat.share.canView",
  commenter: "agentChat.share.canComment",
  editor: "agentChat.share.canEdit",
  admin: "agentChat.share.canManageAccess",
};

export function roleLabel(role: ShareButtonRole, t: ShareTranslate): string {
  return t(ROLE_KEYS[role]);
}

const VISIBILITY_KEYS: Record<ShareButtonVisibility, string> = {
  private: "agentChat.share.onlyPeopleInvited",
  org: "agentChat.share.anyoneInOrganization",
  public: "agentChat.share.anyoneWithLink",
};

export const VISIBILITIES: readonly ShareButtonVisibility[] = [
  "private",
  "org",
  "public",
];

export function visibilityLabel(
  visibility: ShareButtonVisibility,
  t: ShareTranslate,
  organizationName?: string | null,
): string {
  return visibility === "org" && organizationName
    ? t("agentChat.share.anyoneAtOrganization", {
        organization: organizationName,
      })
    : t(VISIBILITY_KEYS[visibility]);
}

export function shareKey(share: ShareButtonShare): string {
  return `${share.principalType}:${share.principalId}`;
}

export function displayName(
  emailOrId: string,
  members: readonly ShareButtonOrgMember[],
  t: ShareTranslate,
): string {
  const normalized = emailOrId.trim().toLowerCase();
  const match = members.find((m) => m.email.toLowerCase() === normalized);
  if (match?.name?.trim()) return match.name;
  return normalized.includes("@")
    ? emailOrId
    : t("agentChat.share.unknownPerson");
}

export function principalLabel(
  share: ShareButtonShare,
  members: readonly ShareButtonOrgMember[],
  t: ShareTranslate,
): string {
  const serverLabel = share.displayName?.trim();
  if (serverLabel) return serverLabel;
  if (share.principalType === "org") return t("agentChat.share.organization");
  if (share.principalType === "group") return t("agentChat.share.userGroup");
  return displayName(share.principalId, members, t);
}

export function memberImage(
  email: string,
  members: readonly ShareButtonOrgMember[],
): string | undefined {
  const normalized = email.trim().toLowerCase();
  return (
    members
      .find((member) => member.email.trim().toLowerCase() === normalized)
      ?.image?.trim() || undefined
  );
}

export function initial(label: string): string {
  return (label.split("@")[0]?.charAt(0) || "?").toUpperCase();
}
