import { resolveGoogleProviderCredentialCandidates } from "../server/google-oauth-credentials.js";
import { startIntervalJob } from "../server/interval-job.js";
import { resolveOAuthTokenBundleAccess } from "./lifecycle.js";
import { listOAuthAccounts, saveOAuthTokens } from "./store.js";

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const REFRESH_REQUEST_TIMEOUT_MS = 15_000;

interface GoogleTokens {
  access_token?: string;
  refresh_token?: string;
  expiry_date?: number;
  token_type?: string;
  scope?: string;
}

interface RefreshResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
  scope?: string;
}

async function refreshOne(refreshToken: string): Promise<RefreshResponse> {
  const credentialCandidates = resolveGoogleProviderCredentialCandidates();
  if (!credentialCandidates.length) {
    throw new Error("GOOGLE_CLIENT_ID/SECRET not set");
  }

  let data: Record<string, unknown> | null = null;
  let lastStatusText = "refresh failed";
  for (const credentials of credentialCandidates) {
    const res = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        grant_type: "refresh_token",
      }),
      redirect: "error",
      signal: AbortSignal.timeout(REFRESH_REQUEST_TIMEOUT_MS),
    });
    lastStatusText = res.statusText;
    data = (await res.json()) as Record<string, unknown>;
    if (res.ok) return data as unknown as RefreshResponse;
    if (
      data.error !== "invalid_grant" &&
      data.error !== "unauthorized_client" &&
      data.error !== "invalid_client"
    ) {
      break;
    }
  }

  if (data) {
    const err = (data.error_description ||
      data.error ||
      lastStatusText) as string;
    throw new Error(err);
  }
  throw new Error(lastStatusText);
}

export function resolveStoredGoogleAccountTokens(
  accountId: string,
  ownerEmail: string,
): Promise<GoogleTokens> {
  return resolveOAuthTokenBundleAccess<GoogleTokens>(
    {
      provider: "google",
      accountId,
      resource: "google-broker",
      owner: { scope: "user", id: ownerEmail },
    },
    {
      storageOwner: ownerEmail,
      shouldRefresh: (tokens, now) =>
        Boolean(
          tokens.refresh_token &&
          typeof tokens.expiry_date === "number" &&
          tokens.expiry_date <= now,
        ),
      refresh: async (tokens) => {
        if (!tokens.refresh_token)
          throw new Error("Google account has no refresh token");
        const refreshed = await refreshOne(tokens.refresh_token);
        return {
          ...tokens,
          access_token: refreshed.access_token,
          expiry_date: Date.now() + refreshed.expires_in * 1000,
          token_type: refreshed.token_type,
          ...(refreshed.scope !== undefined && { scope: refreshed.scope }),
        };
      },
    },
  );
}

export async function refreshExpiringGoogleTokens(
  opts: {
    bufferMs?: number;
  } = {},
): Promise<void> {
  const bufferMs = opts.bufferMs ?? 15 * 60 * 1000;
  const now = Date.now();
  for (const provider of ["google", "google_sheets"]) {
    let accounts: Awaited<ReturnType<typeof listOAuthAccounts>>;
    try {
      accounts = await listOAuthAccounts(provider);
    } catch (err) {
      console.error(
        `[google-refresh] failed to list ${provider} accounts:`,
        err,
      );
      continue;
    }
    for (const acct of accounts) {
      const tokens = acct.tokens as GoogleTokens;
      if (!tokens?.refresh_token) continue;
      if (tokens.expiry_date && tokens.expiry_date > now + bufferMs) continue;
      try {
        const refreshed = await refreshOne(tokens.refresh_token);
        const merged: GoogleTokens = {
          ...tokens,
          access_token: refreshed.access_token,
          expiry_date: now + refreshed.expires_in * 1000,
          token_type: refreshed.token_type,
          scope: refreshed.scope ?? tokens.scope,
        };
        await saveOAuthTokens(
          provider,
          acct.accountId,
          merged as unknown as Record<string, unknown>,
        );
      } catch (err) {
        console.warn(
          `[google-refresh] refresh failed for ${provider}:${acct.accountId}:`,
          (err as Error).message,
        );
      }
    }
  }
}

let _started = false;

export function startGoogleTokenRefreshLoop(
  opts: {
    intervalMs?: number;
    bufferMs?: number;
  } = {},
): void {
  if (_started) return;
  _started = true;

  if (process.env.NODE_ENV !== "production") {
    return;
  }
  const intervalMs = opts.intervalMs ?? 20 * 60 * 1000;
  const bufferMs = opts.bufferMs ?? 15 * 60 * 1000;

  const startupTimer = setTimeout(() => {
    startIntervalJob(() => refreshExpiringGoogleTokens({ bufferMs }), {
      intervalMs,
      onError: (err) => {
        console.error("[google-refresh] refresh pass failed:", err);
      },
    });
  }, 30_000);
  startupTimer.unref?.();
}
