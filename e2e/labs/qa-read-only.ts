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

const CONTENT_APP = "content-2";

const contentOnboardingPaths = new Set([
  "/_agent-native/actions/save-content-welcome-profile",
  "/_agent-native/actions/set-content-workspace-purpose",
  "/_agent-native/onboarding/first-run/complete",
]);
const contentBatchPath = "/_agent-native/actions/get-actions-batch";

export function allowsReadOnlyQaRequest(
  method: string,
  url: string,
  navigation: boolean,
  origin: string,
  app: string,
  signingIn: boolean,
  onboarding = false,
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
  if (app === CONTENT_APP && path === contentBatchPath) return true;
  if (signingIn && authPaths.has(path)) return true;
  return onboarding && app === CONTENT_APP && contentOnboardingPaths.has(path);
}

export type RoleVisibleStep = { expectRoleVisible: "button"; name: string };

export async function verifyQaFirstRunSetup(
  required: boolean,
  isStillRequired: () => Promise<boolean>,
): Promise<boolean> {
  if (!required) return false;
  if (await isStillRequired())
    throw new Error("content-2 first-run setup is still required");
  return true;
}

export async function runQaTargetAfterSetup(
  setup: () => Promise<void>,
  verifySetup: () => Promise<void>,
  runTarget: () => Promise<void>,
): Promise<void> {
  await setup();
  await verifySetup();
  await runTarget();
}

// Content-2's Ask AI entry is icon-only with an aria-label, so the text locator
// can never match; map exactly that expectation to the accessible button.
export function correctReadOnlyQaStep<S extends object>(
  target: { app: string; path?: string },
  step: S,
): { step: S | RoleVisibleStep; corrected: boolean } {
  if (
    target.app === CONTENT_APP &&
    target.path === "/home" &&
    "expectVisible" in step &&
    step.expectVisible === 'text="Ask AI"'
  ) {
    return {
      step: { expectRoleVisible: "button", name: "Ask AI" },
      corrected: true,
    };
  }
  return { step, corrected: false };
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
