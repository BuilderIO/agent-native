import { z } from "zod";

export const authConfig = z.object({
  googleVerificationMode: z.enum(["identity", "workspace"]).optional().meta({
    env: "GOOGLE_VERIFICATION_MODE",
    doc: "Opt in to Google OAuth verification for a single QA browser login. Workspace mode also requests Mail and Calendar permissions.",
  }),
  googleVerificationEmail: z.string().trim().email().optional().meta({
    env: "GOOGLE_VERIFICATION_EMAIL",
    doc: "Verified QA email required before and after Google consent.",
  }),
  googleVerificationOrigin: z.string().trim().optional().meta({
    env: "GOOGLE_VERIFICATION_ORIGIN",
    doc: "Exact HTTPS origin allowed to start and finish QA Google consent.",
  }),
  googleVerificationClientId: z.string().trim().optional().meta({
    env: "GOOGLE_VERIFICATION_CLIENT_ID",
    doc: "Google OAuth client ID used only for QA verification.",
  }),
  googleVerificationClientSecret: z.string().optional().meta({
    env: "GOOGLE_VERIFICATION_CLIENT_SECRET",
    doc: "Server-only client secret for the QA verification client.",
  }),
  previousSecretEncryptionKeys: z.array(z.string().min(1)).default([]).meta({
    env: "SECRETS_ENCRYPTION_KEYS_PREVIOUS",
    doc: "Comma-separated previous encryption material accepted for reads during a coordinated re-encryption. New values always use the current key. Remove after migration.",
  }),
  identitySsoAppRegistryJson: z.string().optional().meta({
    env: "IDENTITY_SSO_APP_REGISTRY_JSON",
    doc: "First-party workspace application registrations used for document and agent chat trust. Parsed and validated by the workspace SSO registry resolver.",
  }),
  identitySsoExistingAccountsOnly: z.boolean().default(false).meta({
    env: "AGENT_NATIVE_IDENTITY_SSO_EXISTING_ACCOUNTS_ONLY",
    doc: "Restrict identity SSO to verified existing accounts with existing organization membership; do not provision users or organizations.",
  }),
  allowBuilderPreviewLocalDev: z.boolean().default(false).meta({
    env: "AGENT_NATIVE_ALLOW_BUILDER_PREVIEW_LOCAL_DEV",
    doc: "Enable local development conveniences (local-dev sign-in, the automatic dev account, and dev agent tools) when running in a Builder cloud dev container. Ignored in production. It never lets the dev identity hold credentials or run privileged operations: the container's public preview proxy makes every visitor look local.",
  }),
  disableDesktopSsoFallbackInDevelopment: z.boolean().default(false).meta({
    env: "AGENT_NATIVE_DISABLE_DESKTOP_SSO_FALLBACK",
    doc: "Disable the loopback Desktop SSO fallback in development so isolated acceptance runs can use their configured local identity. Ignored in production.",
  }),
  mcpOwnerEmail: z.string().trim().email().optional().meta({
    env: "AGENT_NATIVE_OWNER_EMAIL",
    doc: "Owner email used to scope static-token MCP requests when no per-caller identity is available.",
  }),
  runnerSessionSecret: z.string().min(32).optional().meta({
    env: "RUNNER_SESSION_SECRET",
    doc: "Shared secret that signs requests to the automated test-runner sign-in route. The route stays off unless this and an email allowlist are both set. At least 32 characters.",
  }),
  runnerSessionAllowedEmails: z
    .array(z.string().trim().toLowerCase().email())
    .default([])
    .meta({
      env: "RUNNER_SESSION_ALLOWED_EMAILS",
      doc: "Comma-separated existing accounts the automated test-runner sign-in route may sign in. Empty keeps the route off.",
    }),
  skipEmailVerification: z
    .boolean()
    .optional()
    .meta({
      env: "AUTH_SKIP_EMAIL_VERIFICATION",
      envParse: (raw: string) =>
        !["", "0", "false"].includes(raw.trim().toLowerCase()),
      doc: "Override the local email verification default. An empty value, 0, or false disables the skip. Hosted signup uses requireEmailVerification instead.",
    }),
  requireEmailVerification: z.boolean().optional().meta({
    env: "AUTH_REQUIRE_EMAIL_VERIFICATION",
    doc: "Whether password signup must verify email before a session. Unset: hosted deployments verify with a provider and skip verification without one; local development skips it. Setting false accepts unverified email in production. Email remains optional.",
  }),
});
