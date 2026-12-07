type ReadOnlyTarget = {
  app: string;
  steps?: readonly object[];
  verify?: readonly object[];
  cleanup?: readonly object[];
};

const authPaths = new Set([
  "/_agent-native/auth/login",
  "/_agent-native/auth/magic-link",
  "/_agent-native/auth/ba/sign-in/magic-link",
  "/_agent-native/auth/email-link/landing",
]);

// The Content-2 "Set up your workspace" dialog: two saves, then completion.
const contentSetupPaths = new Set([
  "/_agent-native/actions/save-content-welcome-profile",
  "/_agent-native/actions/set-content-workspace-purpose",
  "/_agent-native/onboarding/first-run/complete",
]);

export function allowsReadOnlyQaRequest(
  method: string,
  url: string,
  navigation: boolean,
  origin: string,
  app: string,
  signingIn: boolean,
  settingUp = false,
): boolean {
  const request = new URL(url);
  if (navigation && request.origin !== origin) return false;
  if (method === "GET" || method === "HEAD" || method === "OPTIONS")
    return true;
  if (method !== "POST" || request.origin !== origin) return false;
  const prefix = "/" + app + "/";
  const path = request.pathname.startsWith(prefix)
    ? request.pathname.slice(prefix.length - 1)
    : request.pathname;
  if (signingIn && authPaths.has(path)) return true;
  return settingUp && app === "content-2" && contentSetupPaths.has(path);
}

export function assertReadOnlyQaTarget(target: ReadOnlyTarget): void {
  if (target.cleanup?.length) {
    throw new Error("Read-only QA requires no cleanup actions");
  }

  for (const step of [...(target.steps ?? []), ...(target.verify ?? [])]) {
    if ("freshSignIn" in step || "ifVisible" in step) {
      throw new Error(
        "Read-only QA uses one verified sign-in and explicit steps",
      );
    }
    if (
      "action" in step &&
      (!("method" in step) ||
        step.method !== "GET" ||
        typeof step.action !== "string" ||
        !/^[a-z0-9-]+$/.test(step.action))
    ) {
      throw new Error("Read-only QA actions must be explicit GET actions");
    }
  }
}
