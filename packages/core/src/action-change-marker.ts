import {
  parseScopedAppStateSessionId,
  scopeAppStateSessionId,
} from "./application-state/session-id.js";

export const ACTION_CHANGE_MARKER_KEY = "__action_change__";
export const ACTION_CHANGE_MARKER_ORG_PREFIX = "__org__:";
const ACTION_CHANGE_MARKER_RESOURCE_SCOPE_SUFFIX = "|resource:";

export interface ActionChangeTarget {
  actionName?: string;
  owner?: string;
  orgId?: string;
  requestSource?: string;
  nonce?: string;
  /** Delivers the event to every user who can read this resource, not just the
   *  actor. Both fields travel together. */
  resourceType?: string;
  resourceId?: string;
  resourceOrgId?: string;
}

export function actionChangeDedupeKey(
  target: ActionChangeTarget,
  markerIdentity: string,
): string {
  const resource =
    target.resourceType && target.resourceId
      ? `|${target.resourceType}|${target.resourceId}${target.resourceOrgId ? `|${target.resourceOrgId}` : ""}`
      : "";
  return `${markerIdentity}|${target.actionName ?? ""}|${target.owner ?? ""}|${target.orgId ?? ""}${resource}`;
}

export function actionChangeMarkerSession(
  target: ActionChangeTarget,
  ownerOrgId?: string | null,
): string | null {
  const actorSession = target.owner
    ? scopeAppStateSessionId(target.owner.trim().toLowerCase(), ownerOrgId)
    : target.orgId
      ? `${ACTION_CHANGE_MARKER_ORG_PREFIX}${target.orgId}`
      : null;
  if (!actorSession) return null;
  if (!target.resourceType || !target.resourceId) return actorSession;

  const scope = encodeURIComponent(
    JSON.stringify([
      target.actionName ?? "",
      target.requestSource ?? "",
      target.resourceType,
      target.resourceId,
      ...(target.resourceOrgId ? [target.resourceOrgId] : []),
    ]),
  );
  return `${actorSession}${ACTION_CHANGE_MARKER_RESOURCE_SCOPE_SUFFIX}${scope}`;
}

export function actionChangeMarkerValue(
  target: ActionChangeTarget,
): Record<string, string> {
  return {
    source: "action",
    ...(target.actionName ? { actionName: target.actionName } : {}),
    ...(target.owner ? { owner: target.owner } : {}),
    ...(target.orgId ? { orgId: target.orgId } : {}),
    ...(target.requestSource ? { requestSource: target.requestSource } : {}),
    ...(target.nonce ? { nonce: target.nonce } : {}),
    ...(target.resourceType && target.resourceId
      ? {
          resourceType: target.resourceType,
          resourceId: target.resourceId,
          ...(target.resourceOrgId
            ? { resourceOrgId: target.resourceOrgId }
            : {}),
        }
      : {}),
  };
}

export function parseActionChangeMarker(
  sessionId: unknown,
  value: unknown,
): ActionChangeTarget | null {
  let parsed: unknown = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      parsed = null;
    }
  }

  let actionName: string | undefined;
  let owner: string | undefined;
  let orgId: string | undefined;
  let requestSource: string | undefined;
  let nonce: string | undefined;
  let resourceType: string | undefined;
  let resourceId: string | undefined;
  let resourceOrgId: string | undefined;

  if (parsed && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    actionName =
      typeof record.actionName === "string" ? record.actionName : undefined;
    owner = typeof record.owner === "string" ? record.owner : undefined;
    orgId = typeof record.orgId === "string" ? record.orgId : undefined;
    requestSource =
      typeof record.requestSource === "string"
        ? record.requestSource
        : undefined;
    nonce = typeof record.nonce === "string" ? record.nonce : undefined;
    if (
      typeof record.resourceType === "string" &&
      typeof record.resourceId === "string"
    ) {
      resourceType = record.resourceType;
      resourceId = record.resourceId;
      resourceOrgId =
        typeof record.resourceOrgId === "string" && record.resourceOrgId.trim()
          ? record.resourceOrgId
          : undefined;
    }
  }

  if (!owner && !orgId && typeof sessionId === "string" && sessionId) {
    const scopeStart = sessionId.indexOf(
      ACTION_CHANGE_MARKER_RESOURCE_SCOPE_SUFFIX,
    );
    const actorSession =
      scopeStart < 0 ? sessionId : sessionId.slice(0, scopeStart);
    if (actorSession.startsWith(ACTION_CHANGE_MARKER_ORG_PREFIX)) {
      const parsedOrgId = actorSession.slice(
        ACTION_CHANGE_MARKER_ORG_PREFIX.length,
      );
      if (parsedOrgId) orgId = parsedOrgId;
    } else {
      owner =
        parseScopedAppStateSessionId(actorSession)?.identity ?? actorSession;
    }
  }

  if (!actionName && !owner && !orgId) return null;
  return {
    actionName,
    owner,
    orgId,
    requestSource,
    ...(nonce ? { nonce } : {}),
    ...(resourceType && resourceId
      ? {
          resourceType,
          resourceId,
          ...(resourceOrgId ? { resourceOrgId } : {}),
        }
      : {}),
  };
}
