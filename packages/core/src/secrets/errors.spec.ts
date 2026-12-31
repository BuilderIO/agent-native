import { describe, expect, it } from "vitest";

import { PersonalProviderKeysRestrictedError } from "../server/personal-provider-key-policy.js";
import {
  AppSecretDecryptionError,
  CredentialUnavailableError,
  describeCredential,
} from "./errors.js";

describe("CredentialUnavailableError", () => {
  it.each([
    [
      "missing",
      { providerLabel: "HubSpot", method: "oauth", secretScope: "user" },
      "Your HubSpot OAuth connection isn't set up. Connect HubSpot.",
    ],
    [
      "expired",
      { providerLabel: "Zoom", method: "oauth", grantType: "user" },
      "The Zoom OAuth connection has expired. Reconnect Zoom.",
    ],
    [
      "rejected",
      { providerLabel: "Stripe", method: "api-key", secretScope: "org" },
      "The organization's Stripe API key was rejected. Ask an admin to replace it.",
    ],
    [
      "missing",
      { key: "APOLLO_API_KEY" },
      "APOLLO_API_KEY isn't set up. Add it in Settings.",
    ],
    [
      "insufficient-scope",
      { providerLabel: "Slack", method: "oauth", secretScope: "user" },
      "Your Slack OAuth connection doesn't have the access this needs. Reconnect Slack.",
    ],
  ] as const)("names %s for %j", (reason, credential, message) => {
    const error = new CredentialUnavailableError(reason, credential);
    expect(error.message).toBe(message);
    expect(error).toMatchObject({
      errorCode: "credential_unavailable",
      expected: true,
      reason,
    });
  });

  it("carries the display facts in details, never a value or scope id", () => {
    const error = new CredentialUnavailableError("revoked", {
      provider: "hubspot",
      providerLabel: "HubSpot",
      method: "oauth",
      grantType: "user",
      secretScope: "user",
      key: "HUBSPOT_ACCESS_TOKEN",
    });
    expect(error.details).toEqual({
      reason: "revoked",
      provider: "hubspot",
      method: "oauth",
      grantType: "user",
      secretScope: "user",
      credential: "HUBSPOT_ACCESS_TOKEN",
    });
  });

  it("keeps the underlying error for logs and puts only the safe code in details", () => {
    const underlying = new Error(
      "Unsupported state or unable to authenticate data",
    );
    const unreadable = new AppSecretDecryptionError(
      { key: "SLACK_BOT_TOKEN" },
      { cause: underlying },
    );
    expect(unreadable.cause).toBe(underlying);
    expect(unreadable.details).toEqual({
      reason: "unreadable",
      credential: "SLACK_BOT_TOKEN",
    });

    const revoked = new CredentialUnavailableError(
      "revoked",
      { provider: "slack" },
      undefined,
      { causeCode: "slack: invalid_grant" },
    );
    expect(revoked.cause).toBeUndefined();
    expect(revoked.details).toEqual({
      reason: "revoked",
      provider: "slack",
      cause: "slack: invalid_grant",
    });
  });

  it("keeps the unreadable and policy errors in the family with their own codes", () => {
    const unreadable = new AppSecretDecryptionError({
      key: "SLACK_BOT_TOKEN",
      scope: "org",
      scopeId: "org-1",
    });
    expect(unreadable).toBeInstanceOf(CredentialUnavailableError);
    expect(unreadable).toMatchObject({
      errorCode: "app_secret_unreadable",
      reason: "unreadable",
      credential: "SLACK_BOT_TOKEN",
    });
    expect(JSON.stringify(unreadable)).not.toContain("org-1");

    const policy = new PersonalProviderKeysRestrictedError();
    expect(policy).toBeInstanceOf(CredentialUnavailableError);
    expect(policy).toMatchObject({
      errorCode: "personal_provider_keys_restricted",
      reason: "policy",
      statusCode: 403,
    });
  });

  it("names the organization's OAuth app when its client credentials are missing", () => {
    expect(
      new CredentialUnavailableError("missing", {
        providerLabel: "HubSpot",
        method: "oauth-client",
        secretScope: "org",
        key: "HUBSPOT_CLIENT_ID",
      }).message,
    ).toBe(
      "The organization's HubSpot OAuth app isn't set up. Ask an admin to add it.",
    );
  });

  it("describes a credential by owner, provider and method", () => {
    expect(
      describeCredential({
        providerLabel: "GitHub",
        method: "pat",
        secretScope: "org",
      }),
    ).toBe("the organization's GitHub personal access token");
  });
});
