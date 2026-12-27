export const PRERENDERED_PUBLIC_PAGE_PATHS = ["/download"] as const;

/**
 * Impersonal static app shell prerendered at build time and served directly by
 * Netlify Edge for `/r/*` so brand-new recording links never wait on a cold SSR
 * function. Contains no clip, user, or workspace data; all auth and
 * private-clip access checks run server-side on the API calls after load.
 */
export const PRERENDERED_RECORDING_SHELL_PATH = "/r/_shell" as const;

export const PRERENDERED_BUILD_PATHS = [
  ...PRERENDERED_PUBLIC_PAGE_PATHS,
  PRERENDERED_RECORDING_SHELL_PATH,
] as const;
