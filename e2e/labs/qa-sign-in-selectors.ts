export const QA_SIGN_IN_PATH = "/sign-in";
export const QA_SIGN_IN_SELECTORS = {
  form: "#magic-link-form",
  email: "#m-email",
  submit: "#magic-link-submit",
  success: "#magic-link-success",
} as const;

/**
 * The refusal the sign-in page shows when the server could not send the link,
 * so a canary failure names the provider-side problem instead of a selector.
 */
export function signInRefusalNotice(pageText: unknown): string | null {
  if (typeof pageText !== "string") return null;
  return pageText.match(/We couldn['’]t send[^.]*\./)?.[0] ?? null;
}
