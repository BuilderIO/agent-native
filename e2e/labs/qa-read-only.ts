type ReadOnlyTarget = {
  app: string;
  steps?: readonly object[];
  verify?: readonly object[];
  cleanup?: readonly object[];
};

type ReadOnlyPathTarget = { app: string; write?: string };

const authPaths = new Set([
  "/_agent-native/auth/login",
  "/_agent-native/auth/magic-link",
  "/_agent-native/auth/ba/sign-in/magic-link",
  "/_agent-native/auth/email-link/landing",
]);

const mailReadActionPrefix = "/mail-2/_agent-native/actions/";
const mailReadPostActions = new Set([
  "evaluate-ai-split",
  "find-meet-with-times",
  "get-ai-priority",
  "get-calendar-invite-response",
  "get-calendar-visibility",
  "get-contact-profile",
  "get-contact-recent-threads",
  "get-gmail-attachment",
  "get-gmail-forward-attachments",
  "get-gmail-outbox-status",
  "get-gmail-outbox-thread-state",
  "get-gmail-thread",
  "get-gmail-thread-data",
  "get-mail-account-signatures",
  "get-mail-identity-aliases",
  "get-mail-summary-selection",
  "get-selected-gmail-thread-metadata",
  "list-bot-whispers",
  "list-inbox-previews",
  "prefetch-mail-thread",
  "read-mail-thread",
  "search-mail-contacts",
  "validate-mail-summary",
]);

export function allowsReadOnlyQaRequest(
  method: string,
  url: string,
  navigation: boolean,
  origin: string,
  app: string,
  signingIn: boolean,
): boolean {
  const request = new URL(url);
  if (navigation && request.origin !== origin) return false;
  if (method === "GET" || method === "HEAD" || method === "OPTIONS")
    return true;
  if (method !== "POST" || request.origin !== origin) return false;
  if (!signingIn) {
    return (
      app === "mail-2" &&
      request.pathname.startsWith(mailReadActionPrefix) &&
      mailReadPostActions.has(
        request.pathname.slice(mailReadActionPrefix.length),
      )
    );
  }
  const prefix = "/" + app + "/";
  const path = request.pathname.startsWith(prefix)
    ? request.pathname.slice(prefix.length - 1)
    : request.pathname;
  return authPaths.has(path);
}

// Mail-2 only renders fixture rows in explicit sample mode.
export function resolveReadOnlyQaPath(
  target: ReadOnlyPathTarget,
  path: string | undefined,
): string {
  const resolved = path ?? "/";
  const mailReadOnly = target.app === "mail-2" && target.write === "none";
  return mailReadOnly && (resolved === "/" || resolved === "")
    ? "/home?sample=1"
    : resolved;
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

export function assertContentQaReady(
  status: number,
  firstRun: unknown,
  setupDialogVisible: boolean,
): void {
  if (status !== 200 || typeof firstRun !== "boolean")
    throw new Error(`Content-2 first-run status unreadable (HTTP ${status})`);
  if (firstRun || setupDialogVisible)
    throw new Error(
      "QA precondition: read-only Content-2 needs a fixture with workspace setup already complete.",
    );
}

export function readOnlyQaVisibleSelector(
  app: string,
  currentUrl: string,
  appBase: string,
  selector: string,
): string {
  const current = new URL(currentUrl);
  const home = new URL(appBase + "/home");
  if (
    app === "content-2" &&
    current.origin === home.origin &&
    current.pathname === home.pathname &&
    selector === 'text="Ask AI"'
  ) {
    return 'role=button[name="Ask AI"s]';
  }
  return selector;
}
