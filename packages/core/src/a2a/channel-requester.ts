import { getRequestContext } from "../server/request-context.js";

/**
 * A chat bot tagged in a channel runs as the platform's shared account
 * (`integration@slack`), never as the person who tagged it, so a channel never
 * borrows anyone's private access. When that person is a verified member of
 * the workspace, the shared account may act with member access in the
 * receiving app's organization. The sender names the person in this signed
 * claim; the receiver checks their membership itself before granting it.
 */
export const A2A_CHANNEL_REQUESTER_CLAIM = "channel_requester";

const CHANNEL_ACCOUNT_EMAIL = /^integration@[a-z0-9][a-z0-9-]{0,62}$/;

export function isChannelAccountEmail(email: unknown): email is string {
  return (
    typeof email === "string" &&
    CHANNEL_ACCOUNT_EMAIL.test(email.trim().toLowerCase())
  );
}

export function normalizeChannelRequesterEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (!email || email.length > 320 || /[\s\u0000-\u001f\u007f]/.test(email)) {
    return null;
  }
  const at = email.indexOf("@");
  if (at <= 0 || at !== email.lastIndexOf("@") || at === email.length - 1) {
    return null;
  }
  if (isChannelAccountEmail(email)) return null;
  return email;
}

/**
 * The verified member who tagged the bot, for a token whose subject is the
 * channel's shared account in the current request. A run that already holds
 * a verified grant passes its requester on, so the next app checks it again.
 */
export function channelRequesterForOutgoingToken(
  subject: string,
): string | undefined {
  const channelAccount = subject.trim().toLowerCase();
  if (!isChannelAccountEmail(channelAccount)) return undefined;
  const context = getRequestContext();
  if (context?.userEmail?.trim().toLowerCase() !== channelAccount) {
    return undefined;
  }
  const grant = context.verifiedChannelMember;
  if (grant) {
    return grant.userEmail === channelAccount
      ? (normalizeChannelRequesterEmail(grant.requesterEmail) ?? undefined)
      : undefined;
  }
  const integration = context.integration;
  if (integration?.principalType !== "service") return undefined;
  const incoming = integration.incoming;
  const memberType = incoming.actorTrust?.memberType;
  if (
    incoming.senderVerified !== true ||
    incoming.actorTrust?.verified !== true ||
    (memberType !== "owner" &&
      memberType !== "admin" &&
      memberType !== "member")
  ) {
    return undefined;
  }
  return normalizeChannelRequesterEmail(incoming.senderEmail) ?? undefined;
}

/**
 * "member" when this request holds a verified channel grant for exactly this
 * account and org, otherwise null. The grant never reaches owner or admin.
 */
export function verifiedChannelMemberOrgRole(
  email: string | null | undefined,
  orgId: string | null | undefined,
): "member" | null {
  const context = getRequestContext();
  const grant = context?.verifiedChannelMember;
  const normalizedEmail = email?.trim().toLowerCase();
  const normalizedOrgId = orgId?.trim();
  if (
    !grant ||
    !normalizedEmail ||
    !normalizedOrgId ||
    context.orgScope === "personal" ||
    !isChannelAccountEmail(grant.userEmail) ||
    grant.userEmail !== normalizedEmail ||
    grant.orgId !== normalizedOrgId ||
    context.userEmail?.trim().toLowerCase() !== normalizedEmail ||
    context.orgId?.trim() !== normalizedOrgId
  ) {
    return null;
  }
  return "member";
}
