import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  resolveGoogleProviderCredentialCandidatesWithReader: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
  GOOGLE_PRIMARY_PROVIDER_CREDENTIAL_KEYS: {
    clientIdKey: "GOOGLE_CLIENT_ID",
    clientSecretKey: "GOOGLE_CLIENT_SECRET",
  },
  resolveGoogleProviderCredentialCandidatesWithReader:
    mocks.resolveGoogleProviderCredentialCandidatesWithReader,
}));

import {
  GOOGLE_CALENDAR_SCOPES,
  describeGoogleOAuthError,
  detectPlatform,
  pickJoinUrl,
  refreshAccessToken,
  refreshAccessTokenWithFallback,
  resolveGoogleOAuthCredentialCandidates,
} from "./google-calendar-client";

describe("Clips Google Calendar OAuth client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    mocks.resolveGoogleProviderCredentialCandidatesWithReader.mockReset();
  });

  it("asks Google only for Calendar permissions verified for Builder's client", () => {
    expect(GOOGLE_CALENDAR_SCOPES).toEqual([
      "openid",
      "email",
      "profile",
      "https://www.googleapis.com/auth/calendar.readonly",
    ]);
  });

  it("detects and extracts Teams Live meeting links", () => {
    const joinUrl = "https://teams.live.com/meet/123";

    expect(detectPlatform(joinUrl)).toBe("teams");
    expect(
      pickJoinUrl({
        id: "teams-live",
        description: `Join the call: ${joinUrl}`,
      }),
    ).toBe(joinUrl);
  });

  it("rejects Teams Live lookalike hosts", () => {
    const joinUrl = "https://teams.live.com.attacker.test/meet/123";

    expect(detectPlatform(joinUrl)).toBe("other");
    expect(
      pickJoinUrl({ id: "lookalike", description: joinUrl }),
    ).toBeUndefined();
  });

  it("restricts Clips Calendar OAuth to the primary Google credential pair", async () => {
    mocks.resolveGoogleProviderCredentialCandidatesWithReader.mockResolvedValue(
      [],
    );

    await expect(resolveGoogleOAuthCredentialCandidates()).resolves.toEqual([]);

    expect(
      mocks.resolveGoogleProviderCredentialCandidatesWithReader,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        credentialKeyPairs: [
          {
            clientIdKey: "GOOGLE_CLIENT_ID",
            clientSecretKey: "GOOGLE_CLIENT_SECRET",
          },
        ],
      }),
    );
  });

  it("tries legacy credentials after a permanent refresh failure on the primary client", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch");
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "unauthorized_client" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "legacy-access-token",
            expires_in: 3600,
            token_type: "Bearer",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    const tokens = await refreshAccessTokenWithFallback({
      refreshToken: "old-refresh-token",
      credentials: [
        { clientId: "new-client-id", clientSecret: "new-client-secret" },
        {
          clientId: "legacy-client-id",
          clientSecret: "legacy-client-secret",
        },
      ],
    });

    expect(tokens.access_token).toBe("legacy-access-token");
    expect(String(fetchMock.mock.calls[0]?.[1]?.body)).toContain(
      "client_id=new-client-id",
    );
    expect(String(fetchMock.mock.calls[1]?.[1]?.body)).toContain(
      "client_id=legacy-client-id",
    );
  });

  it("folds Google's token error to one line with its code and reason", () => {
    expect(
      describeGoogleOAuthError(
        '{\n  "error": "invalid_grant",\n  "error_description": "Token has been expired or revoked."\n}',
      ),
    ).toBe("invalid_grant (Token has been expired or revoked.)");
    expect(describeGoogleOAuthError('{"error":"invalid_client"}')).toBe(
      "invalid_client",
    );
    expect(describeGoogleOAuthError("<html>\n  Bad gateway\n</html>")).toBe(
      "<html> Bad gateway </html>",
    );
    expect(describeGoogleOAuthError("x".repeat(400))).toHaveLength(300);
  });

  it("names Google's refusal in a failed refresh's message", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify(
          {
            error: "invalid_grant",
            error_description: "Token has been expired or revoked.",
          },
          null,
          2,
        ),
        { status: 400, headers: { "content-type": "application/json" } },
      ),
    );

    await expect(
      refreshAccessToken({
        refreshToken: "refresh-token",
        clientId: "client-id",
        clientSecret: "client-secret",
      }),
    ).rejects.toThrow(
      new Error(
        "Google token refresh failed (400): invalid_grant (Token has been expired or revoked.)",
      ),
    );
  });
});
