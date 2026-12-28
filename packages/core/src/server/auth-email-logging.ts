import { EmailProviderError, type EmailReadiness } from "./email.js";

// Never forward provider payloads, addresses or sign-in URLs to error tracking.
export class MagicLinkDeliveryError extends Error {
  constructor() {
    super("Sign-in email rejected by mail provider");
    this.name = "MagicLinkDeliveryError";
  }
}

export function verificationEmailFailureLogFields(
  error: unknown,
  emailReadiness: EmailReadiness,
  recipient: string,
) {
  return {
    readiness: emailReadiness.status,
    recipientDomain: recipient.split("@")[1],
    ...(error instanceof EmailProviderError
      ? {
          provider: error.provider,
          status: error.responseStatus,
          response: error.responseBody.replace(
            /[^\s<>"'@]+@[^\s<>"',;]+/g,
            "[email]",
          ),
        }
      : { deploymentProvider: emailReadiness.provider, error }),
  };
}
