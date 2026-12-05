export const QA_SIGN_IN_PATH = "/sign-in";

export async function runFreshQaSignIn(
  page: {
    goto(url: string): Promise<unknown>;
    context(): { clearCookies(): Promise<void> };
  },
  signIn: () => Promise<void>,
): Promise<void> {
  await page.goto("about:blank");
  await page.context().clearCookies();
  await signIn();
}
export const QA_SIGN_IN_SELECTORS = {
  form: "#magic-link-form",
  email: "#m-email",
  submit: "#magic-link-submit",
  success: "#magic-link-success",
} as const;

export const QA_AUTH_MODES = {
  "legacy-password": {
    label: "sign-in (browser UI)",
    requestsMagicLink: false,
  },
  "qa-email-link": {
    label: "sign-in (QA email link)",
    requestsMagicLink: true,
  },
} as const;

export type QaAuthMethod = keyof typeof QA_AUTH_MODES;

export function qaAuthMode(raw: string | undefined) {
  const method = raw?.trim() || "legacy-password";
  if (!Object.hasOwn(QA_AUTH_MODES, method)) {
    throw new Error("Unsupported QA verify authentication mode");
  }
  return {
    method: method as QaAuthMethod,
    ...QA_AUTH_MODES[method as QaAuthMethod],
  };
}

export function needsPersonAnnotation(status: number): string | null {
  return status >= 400 && status <= 599
    ? `::error::needs-person:provider-refusal Labs answered ${status} to the magic-link request`
    : null;
}
