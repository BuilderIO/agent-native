// Mail and Calendar have no public source. Open WebUI has public code under its own
// license, and PostHog mixes MIT code with a separate paid enterprise license.
// Titles must not call any of these four plainly open source.
export const notPlainlyOpenSource = new Set([
  "mail",
  "calendar",
  "open-webui",
  "posthog",
]);
