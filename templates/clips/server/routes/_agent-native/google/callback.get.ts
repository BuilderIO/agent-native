import {
  completeGoogleVerification,
  createOAuthSession,
  recordBuilderSignupBinding,
  decodeOAuthState,
  ensureGoogleAuthIdentity,
  getAppUrl,
  logOAuthStateDecodeFailure,
  oauthCallbackResponse,
  oauthErrorPage,
  resolveGoogleSignInCredentials,
  resolveOAuthOwner,
  matchesDesktopOAuthBrowserBinding,
  setDesktopExchange,
  type OAuthStatePayload,
} from "@agent-native/core/server";
import { putSetting } from "@agent-native/core/settings";
import { isGoogleProfileImageUrl } from "@agent-native/core/shared";
import {
  defineEventHandler,
  getQuery,
  setResponseStatus,
  type H3Event,
} from "h3";

import {
  GOOGLE_TOKEN_URL,
  GOOGLE_USERINFO_URL,
} from "../../../lib/google-calendar-client.js";
import {
  handleGoogleCalendarCallback,
  isCalendarConnectState,
} from "../../../lib/google-calendar-oauth.js";

export async function persistGoogleProfileImage(
  email: string,
  picture: unknown,
) {
  if (!isGoogleProfileImageUrl(picture)) return;

  await putSetting(
    `avatar:${email}`,
    { image: picture.trim() },
    { owner: email.trim().toLowerCase() },
  ).catch((error) => {
    console.warn("[auth] failed to store Google profile image:", error);
  });
}

async function handleGoogleSignInCallback(
  event: H3Event,
  state: OAuthStatePayload,
) {
  const desktop = state.desktop;
  const flowId = state.flowId;
  if (
    flowId &&
    (!state.desktopVerifierHash ||
      (state.desktopWebview &&
        (!state.desktopBrowserBindingHash ||
          !matchesDesktopOAuthBrowserBinding(
            event,
            state.desktopBrowserBindingHash,
          ))))
  ) {
    return oauthErrorPage("Desktop OAuth browser binding is invalid.");
  }

  try {
    const query = getQuery(event);
    const googleError = query.error as string | undefined;
    if (googleError) {
      const errorDesc =
        (query.error_description as string | undefined) || googleError;
      const isPermission =
        googleError === "access_denied" ||
        errorDesc.includes("Insufficient Permission");
      const userMessage = isPermission
        ? "Access was denied. If the app is in testing mode, add this email as a test user in Google Cloud Console."
        : `Connection failed: ${errorDesc}`;
      return oauthErrorPage(userMessage);
    }

    const code = query.code as string | undefined;
    if (!code) {
      setResponseStatus(event, 400);
      return { error: "Missing authorization code" };
    }

    const credentials = resolveGoogleSignInCredentials();
    if (!credentials) {
      return oauthErrorPage(
        "Google sign-in is not configured (missing client id/secret).",
      );
    }

    const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        code,
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        redirect_uri: state.redirectUri,
        grant_type: "authorization_code",
      }),
    });
    const tokens = await tokenRes.json();
    if (!tokenRes.ok) {
      throw new Error(
        tokens.error_description || tokens.error || "Token exchange failed",
      );
    }

    const userRes = await fetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const user = await userRes.json();
    const email = user.email as string | undefined;
    if (!email) throw new Error("Could not get email from Google");
    if (user.verified_email !== true) {
      throw new Error(
        "Google account email is not verified. Please verify your email with Google and try again.",
      );
    }
    const googleAccountId = typeof user.id === "string" ? user.id.trim() : "";
    if (!googleAccountId) throw new Error("Could not get Google account id");
    const isNewUser = await ensureGoogleAuthIdentity({
      email,
      accountId: googleAccountId,
      name: typeof user.name === "string" ? user.name : undefined,
      image: typeof user.picture === "string" ? user.picture : undefined,
    });
    await persistGoogleProfileImage(email, user.picture);

    const { hasProductionSession } = await resolveOAuthOwner(
      event,
      state.owner,
    );
    const { sessionToken } = await createOAuthSession(event, email, {
      hasProductionSession,
      desktop,
      trackSignup: {
        authProvider: "google",
        name: typeof user.name === "string" ? user.name : undefined,
        isNewUser,
      },
    });

    if (isNewUser) {
      await recordBuilderSignupBinding(
        event,
        state.builderSignupAttemptId,
        "google",
        email,
        {
          email,
          ...(sessionToken ? { token: sessionToken } : {}),
          ...(typeof user.name === "string" ? { name: user.name } : {}),
          emailVerified: true,
        },
      );
    }

    if (flowId && sessionToken) {
      if (!state.desktopVerifierHash) {
        throw new Error("Missing desktop exchange challenge.");
      }
      await setDesktopExchange(
        flowId,
        sessionToken,
        email,
        state.desktopVerifierHash,
      );
    }

    if (state.handoffScheme) {
      // The system browser finished consent and Desktop reopened this callback in its own view,
      // so the session cookie is already set here: go back to the app, not the legacy deep-link page.
      return oauthCallbackResponse(
        event,
        email,
        state.returnUrl ? { returnUrl: state.returnUrl } : {},
      );
    }

    return oauthCallbackResponse(event, email, {
      sessionToken,
      desktop,
      desktopWebview: state.desktopWebview,
      returnUrl: state.returnUrl,
      flowId,
      appName: "Clips",
    });
  } catch (err: any) {
    return oauthErrorPage(
      `Connection failed: ${err?.message ?? "Unknown error"}`,
    );
  }
}

export default defineEventHandler(async (event: H3Event) => {
  const decoded = decodeOAuthState(
    getQuery(event).state as string | undefined,
    getAppUrl(event, "/_agent-native/google/callback"),
  );
  if (!decoded.ok) {
    logOAuthStateDecodeFailure(event, decoded.reason, "google");
    return oauthErrorPage(
      "Connection failed: your sign-in link expired or is invalid. Please try again.",
    );
  }
  const state = decoded;

  if (state.provider === "google-verification")
    return completeGoogleVerification(event, state);
  if (isCalendarConnectState(state)) {
    return handleGoogleCalendarCallback(event, state);
  }

  return handleGoogleSignInCallback(event, state);
});
