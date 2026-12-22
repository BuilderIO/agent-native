import { getAppConfig } from "../app-config/index.js";
import { isDeployPreview } from "./deploy-environment.js";
import type { EmailReadiness } from "./email.js";

export function shouldSkipEmailVerification(): boolean {
  return (
    getAppConfig().auth.skipEmailVerification ??
    (process.env.NODE_ENV === "development" ||
      process.env.NODE_ENV === "test" ||
      isDeployPreview())
  );
}

export function resolveEmailPasswordAuthPolicy(
  emailReadiness: EmailReadiness,
): {
  requireEmailVerification: boolean;
  disableSignUp: boolean;
} {
  const emailConfigured = emailReadiness.status === "ready";
  const emailProviderMissing = emailReadiness.status === "not-configured";
  const declared = getAppConfig().auth.requireEmailVerification;
  if (declared !== undefined) {
    return {
      requireEmailVerification: declared && emailConfigured,
      disableSignUp: emailProviderMissing ? declared : !emailConfigured,
    };
  }
  const hosted = process.env.NODE_ENV === "production" || isDeployPreview();
  return {
    requireEmailVerification:
      emailConfigured && (hosted || !shouldSkipEmailVerification()),
    disableSignUp: !emailConfigured && !emailProviderMissing,
  };
}
