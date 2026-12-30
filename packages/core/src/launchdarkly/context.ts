export interface LaunchDarklyActor {
  userEmail?: string | null;
  orgId?: string | null;
  anonymousId?: string | null;
  deployHost?: string | null;
}

export interface LaunchDarklyContext {
  kind: "user";
  key: string;
  anonymous: boolean;
  orgId?: string;
  deployHost?: string;
}

export function buildLaunchDarklyContext(
  actor: LaunchDarklyActor,
): LaunchDarklyContext {
  const deployHost = actor.deployHost ? { deployHost: actor.deployHost } : {};
  const email = actor.userEmail?.trim().toLowerCase();
  if (email) {
    return {
      kind: "user",
      key: email,
      anonymous: false,
      ...(actor.orgId ? { orgId: actor.orgId } : {}),
      ...deployHost,
    };
  }
  const anonymousId = actor.anonymousId?.trim();
  return {
    kind: "user",
    key: anonymousId || "anonymous",
    anonymous: true,
    ...deployHost,
  };
}
