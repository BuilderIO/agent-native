import { normalizeQaTargetRoute } from "./qa-history-navigation.ts";
import { resolveReadOnlyQaPath } from "./qa-read-only.ts";

type SharedTarget = {
  app: string;
  sharedObject?: { peerSlot: string };
  write?: string;
  steps?: readonly object[];
  verify?: readonly object[];
  cleanup?: readonly object[];
};

export function validateSharedObjectTarget(
  target: SharedTarget,
  primarySlot: string,
  emailLinkMode: boolean,
  origin: string,
): void {
  if (!target.sharedObject) {
    if (target.write === "shared-object")
      throw new Error("Shared-object writes require a sharedObject target");
    return;
  }
  if (origin !== "https://labs.agent-native.com" || emailLinkMode !== true)
    throw new Error(
      "Shared-object QA requires the labs origin and email-link authentication",
    );
  if (target.app !== "content-2" && target.app !== "meeting-notes-2")
    throw new Error("Shared-object QA does not support this app");
  const peerSlot = target.sharedObject.peerSlot;
  if (
    typeof primarySlot !== "string" ||
    typeof peerSlot !== "string" ||
    !/^[1-5]$/.test(primarySlot) ||
    !/^[1-5]$/.test(peerSlot) ||
    primarySlot === peerSlot
  )
    throw new Error(
      "Shared-object QA requires distinct account slots from 1 to 5",
    );
  if (target.write !== "shared-object")
    throw new Error("Shared-object QA requires shared-object write mode");
  if (target.steps?.length || target.verify?.length || target.cleanup?.length)
    throw new Error(
      "Shared-object QA uses owned fixtures without arbitrary steps, verify, or cleanup",
    );
}

export function qaAppUrl(
  appBase: string,
  target: SharedTarget,
  path = "/",
): string {
  const { app } = target;
  const route = normalizeQaTargetRoute(app, path);
  const rooted = route.startsWith("/") ? route : `/${route}`;
  const prefix = `/${app}`;
  const rest = rooted.slice(prefix.length);
  const isAppPrefixed =
    rooted.startsWith(prefix) && (rest === "" || /^[/?#]/.test(rest));
  const relative = isAppPrefixed ? rest : rooted;
  const routePath = relative.startsWith("/") ? relative : `/${relative}`;
  return appBase + resolveReadOnlyQaPath(target, routePath);
}
