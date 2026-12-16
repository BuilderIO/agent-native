export const GMAIL_OAUTH_SETUP_EVENT = "mail2:gmail-oauth-setup";
export const GMAIL_OAUTH_SETUP_CLOSE_EVENT = "mail2:gmail-oauth-setup-close";

export function openGmailOAuthSetup(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(GMAIL_OAUTH_SETUP_EVENT));
}

export function closeGmailOAuthSetup(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(GMAIL_OAUTH_SETUP_CLOSE_EVENT));
}
