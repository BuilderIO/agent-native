/**
 * The sign-in page surface the live QA harness drives. The toolkit's AuthPage
 * spec renders the real page and fails when any of these stops existing, so a
 * sign-in change cannot silently blind live verification.
 */
export const QA_SIGN_IN_PATH = "/sign-in";
export const QA_SIGN_IN_SELECTORS = {
  form: "#magic-link-form",
  email: "#m-email",
  submit: "#magic-link-submit",
  success: "#magic-link-success",
} as const;
