export function isHostedRuntime(): boolean {
  if (process.env.NETLIFY_LOCAL === "true") return false;
  if (process.env.NETLIFY === "false") return false;
  if (process.env.SITE_ID) return true; // guard:allow-env-credential -- Netlify's read-only public site identifier is a runtime host marker, not a user credential.
  if (
    process.env.NETLIFY &&
    process.env.NETLIFY !== "false" &&
    process.env.NETLIFY_LOCAL !== "true"
  ) {
    return true;
  }
  if (
    process.env.AWS_LAMBDA_FUNCTION_NAME &&
    process.env.NETLIFY_LOCAL !== "true"
  ) {
    return true;
  }
  return Boolean(
    process.env.CF_PAGES ||
    process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.RENDER ||
    process.env.FLY_APP_NAME ||
    process.env.K_SERVICE,
  );
}

/**
 * A hosted runtime without a short request wall. Netlify, Lambda, Vercel and
 * Cloudflare Pages end a synchronous request within about a minute, which is
 * what the 40s foreground ceiling exists for; these hosts do not.
 */
export function isLongRunningHostedRuntime(): boolean {
  if (!isHostedRuntime()) return false;
  if (
    process.env.SITE_ID || // guard:allow-env-credential -- Netlify's read-only public site identifier is a runtime host marker, not a user credential.
    (process.env.NETLIFY && process.env.NETLIFY !== "false") ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.CF_PAGES ||
    process.env.VERCEL ||
    process.env.VERCEL_ENV
  ) {
    return false;
  }
  return Boolean(
    process.env.K_SERVICE || process.env.FLY_APP_NAME || process.env.RENDER,
  );
}

/** The hosted runtimes whose foreground runs get the 40s ceiling. */
export function isShortRequestWallRuntime(): boolean {
  return isHostedRuntime() && !isLongRunningHostedRuntime();
}
