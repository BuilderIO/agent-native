import { EmailProviderError, type EmailReadiness } from "./email.js";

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
