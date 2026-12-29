import { z } from "zod";

/**
 * Where secrets live, for the whole deployment. The AN Vault provider's
 * per-app credentials and the branch flow's enroll-only token are secrets and
 * stay out of this schema; `an-vault/config.ts` reads them as deploy
 * credentials and validates the whole set together.
 */
export const secretsConfig = z.object({
  provider: z.enum(["built-in", "an-vault"]).default("built-in").meta({
    env: "AGENT_NATIVE_SECRETS_PROVIDER",
    doc: "Secrets provider for the whole deployment: `built-in` (the app database) or `an-vault` (hosted AN Vault).",
  }),
  anVaultUrl: z.string().trim().min(1).optional().meta({
    env: "AGENT_NATIVE_VAULT_URL",
    doc: "AN Vault base URL. Defaults to https://vault.agent-native.com.",
  }),
  anVaultBranch: z.string().trim().min(1).optional().meta({
    env: "AGENT_NATIVE_VAULT_BRANCH",
    doc: "Set by Builder Code in each branch container: the branch part of this app's AN Vault id (`<app>--<branch>`), used as-is.",
  }),
});

export type SecretsConfig = z.infer<typeof secretsConfig>;
