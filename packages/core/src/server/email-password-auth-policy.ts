import { getAppConfig } from "../app-config/index.js";
import type { EmailReadiness } from "./email.js";

export function shouldSkipEmailVerification(): boolean {
  const value = process.env.AUTH_SKIP_EMAIL_VERIFICATION;
  if (value == null) {
    const deployContext =
      process.env.AGENT_NATIVE_BUILD_DEPLOY_CONTEXT || process.env.CONTEXT;
    return (
      process.env.NODE_ENV === "development" ||
      process.env.NODE_ENV === "test" ||
      deployContext === "deploy-preview"
    );
  }
  const normalized = value.trim().toLowerCase();
  return normalized !== "" && normalized !== "0" && normalized !== "false";
}

export function isDeployPreview(): boolean {
  const deployContext =
    process.env.AGENT_NATIVE_BUILD_DEPLOY_CONTEXT || process.env.CONTEXT;
  return deployContext === "deploy-preview";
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
