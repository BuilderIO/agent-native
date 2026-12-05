import {
  type MailosaurMessage,
  verificationLinkFor,
} from "../signup/lib/mailosaur.ts";

export const LABS_QA_ORIGIN = "https://labs.agent-native.com";

export function labsQaEmailLink(
  message: MailosaurMessage,
  app: string,
  email: string,
  requestedAt: number,
): URL {
  if (
    !(Date.parse(message.received ?? "") >= requestedAt) ||
    !message.to?.some((recipient) => recipient.email?.toLowerCase() === email)
  ) {
    throw new Error("Unexpected QA email-link message");
  }
  const landing = "/_agent-native/auth/email-link/landing";
  const link = new URL(verificationLinkFor(message, LABS_QA_ORIGIN));
  if (
    !/^[a-z0-9-]+$/.test(app) ||
    ![landing, "/" + app + landing].includes(link.pathname) ||
    link.origin !== LABS_QA_ORIGIN ||
    link.username ||
    link.password ||
    link.searchParams.get("kind") !== "magic-link" ||
    !link.searchParams.get("token")
  ) {
    throw new Error("Unexpected QA email-link destination");
  }
  for (const key of ["callbackURL", "newUserCallbackURL", "errorCallbackURL"]) {
    for (const value of link.searchParams.getAll(key)) {
      const callback = new URL(value, LABS_QA_ORIGIN);
      if (
        callback.origin !== LABS_QA_ORIGIN ||
        callback.username ||
        callback.password
      ) {
        throw new Error("Unexpected QA email-link callback");
      }
    }
  }
  return link;
}

const SIGN_IN_STAGES = [
  "prepare the QA mailbox",
  "navigate to the sign-in page",
  "verify the sign-in page origin",
  "wait for the sign-in form",
  "fill the sign-in email",
  "submit the sign-in form",
  "wait for the magic-link confirmation",
  "receive the QA email",
  "validate the QA email link",
  "open the QA email link",
  "verify the QA email-link landing",
  "submit the email-link confirmation",
  "wait for the signed-in redirect",
  "verify the QA browser identity",
] as const;

export type SignInStage = (typeof SIGN_IN_STAGES)[number];

const QA_BROWSER_SETUP_STAGES = [
  "prepare the QA browser",
  "start the Browserbase session",
  "connect to the Browserbase session",
  "launch the local browser",
  "prepare the browser page",
] as const;

export type QaEmailLinkFailureStage =
  | SignInStage
  | (typeof QA_BROWSER_SETUP_STAGES)[number];

export class QaSignInError extends Error {
  diagnostics?: Record<string, unknown>;
  constructor(message: string, diagnostics?: Record<string, unknown>) {
    super(message);
    this.diagnostics = diagnostics;
  }
}

export function qaEmailLinkFailureDiagnostics(
  stage: SignInStage,
  error: unknown,
  pageUrl: string,
) {
  return {
    stage,
    cause: (error instanceof Error ? error.message : String(error))
      .split("\n")[0]
      .slice(0, 300),
    url: qaEmailLinkFailurePath(pageUrl),
  };
}

export function recordQaEmailLinkFailureDiagnostics(
  receipt: Record<string, unknown>,
  error: unknown,
) {
  if (
    error instanceof Error &&
    error.cause instanceof QaSignInError &&
    error.cause.diagnostics
  ) {
    receipt.signInDiagnostics = error.cause.diagnostics;
  }
}

export function formatQaEmailLinkFailure(
  stage: QaEmailLinkFailureStage,
): string {
  return `QA email-link verification did not complete while trying to ${stage}`;
}

export function qaEmailLinkFailurePath(pageUrl: string): string | null {
  const url = new URL(pageUrl);
  return url.origin === LABS_QA_ORIGIN ? url.pathname : null;
}
