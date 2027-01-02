import { AppSecretDecryptionError } from "@agent-native/core/secrets/errors";
import { defineEventHandler, createError } from "h3";

import { credentialKeys } from "../../lib/credential-keys";
import {
  getCredentialContextFromEvent,
  hasCredential,
} from "../../lib/credentials";
import { getGitHubAccessToken } from "../../lib/github-oauth";

export default defineEventHandler(async (event) => {
  const ctx = await getCredentialContextFromEvent(event);
  if (!ctx) {
    throw createError({
      statusCode: 401,
      statusMessage: "Sign in to view credential status.",
    });
  }
  const results = await Promise.all(
    credentialKeys.map(async (cfg) => {
      const base = { key: cfg.key, label: cfg.label, required: cfg.required };
      try {
        const configured =
          cfg.key === "GITHUB_TOKEN"
            ? !!(await getGitHubAccessToken(ctx)).token
            : await hasCredential(cfg.key, ctx);
        return { ...base, configured };
      } catch (error) {
        // One key this deployment can't decrypt must not hide the others.
        if (!(error instanceof AppSecretDecryptionError)) throw error;
        return {
          ...base,
          configured: false,
          unreadable: true,
          error: error.message,
        };
      }
    }),
  );
  return results;
});
