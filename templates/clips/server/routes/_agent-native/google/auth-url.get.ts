import {
  startGoogleVerification,
  DESKTOP_OAUTH_HANDOFF_HEADER,
  desktopOAuthHandoffScheme,
  encodeOAuthState,
  getSession,
  isElectron,
  resolveGoogleSignInCredentials,
  resolveOAuthRedirectUri,
  wrapNetlifyPreviewGoogleOAuthState,
  registerDesktopExchange,
  prepareDesktopOAuthBrowserBinding,
  safeReturnPath,
} from "@agent-native/core/server";
import {
  defineEventHandler,
  getHeader,
  getMethod,
  getQuery,
  setResponseStatus,
  type H3Event,
} from "h3";

import {
  GOOGLE_AUTH_URL,
  GOOGLE_CALENDAR_SCOPES,
  resolveGoogleOAuthCredentialCandidates,
} from "../../../lib/google-calendar-client.js";
import { CLIPS_GOOGLE_OAUTH_APP_ID } from "../../../lib/google-calendar-oauth.js";

const GOOGLE_IDENTITY_SCOPES = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
];

function oauthRedirectResponse(url: string) {
  return new Response(null, {
    status: 302,
    headers: { Location: url },
  });
}

export default defineEventHandler(async (event: H3Event) => {
  try {
    const q = getQuery(event);
    const redirectUri = resolveOAuthRedirectUri(
      event,
      "/_agent-native/google/callback",
      {
        useNetlifyPreviewGoogleOAuthRelay: true,
      },
    );
    if (!redirectUri) {
      setResponseStatus(event, 400);
      return {
        error: "invalid_redirect_uri",
        message: "redirect_uri must stay on this app's _agent-native routes.",
      };
    }

    if (q.verification === "1")
      return startGoogleVerification(event, redirectUri);
    const session = await getSession(event);
    const owner = session?.email;
    const desktop =
      isElectron(event) || q.desktop === "1" || q.desktop === "true";
    const calendarConnect =
      q.calendar === "1" || q.calendar === "true" || q.product === "calendar";
    const flowId =
      typeof q.flow_id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(q.flow_id)
        ? q.flow_id
        : undefined;
    const rawOauthTargetId = q.oauth_target_id;
    if (
      calendarConnect &&
      rawOauthTargetId !== undefined &&
      (typeof rawOauthTargetId !== "string" ||
        !/^[a-zA-Z0-9_-]{1,128}$/.test(rawOauthTargetId))
    ) {
      setResponseStatus(event, 400);
      return { error: "Invalid calendar account target." };
    }
    const oauthTargetId =
      calendarConnect && typeof rawOauthTargetId === "string"
        ? rawOauthTargetId
        : undefined;
    if (getMethod(event) === "POST" && (!desktop || !flowId)) {
      setResponseStatus(event, 400);
      return { error: "Invalid desktop exchange challenge." };
    }
    const desktopWebview = desktop && q.webview === "1" && !calendarConnect;
    const handoffScheme = desktopOAuthHandoffScheme(
      getHeader(event, DESKTOP_OAUTH_HANDOFF_HEADER),
    );
    let desktopVerifierHash: string | undefined;
    let desktopBrowserBindingHash: string | undefined;
    if (flowId && !calendarConnect) {
      if (getMethod(event) !== "POST" || q.redirect !== undefined) {
        setResponseStatus(event, 400);
        return { error: "Invalid desktop exchange challenge." };
      }
      const verifier = getHeader(event, "x-agent-native-desktop-verifier");
      if (!verifier || q.verifier !== undefined) {
        setResponseStatus(event, 400);
        return { error: "Invalid desktop exchange challenge." };
      }
      try {
        if (desktopWebview) {
          desktopBrowserBindingHash = prepareDesktopOAuthBrowserBinding(event);
          desktopVerifierHash = await registerDesktopExchange(
            flowId,
            verifier,
            desktopBrowserBindingHash,
          );
        } else if (handoffScheme) {
          // Desktop runs consent in the system browser and finishes the flow in its own session,
          // so the callback needs the same browser binding the shared auth route sets.
          desktopBrowserBindingHash = prepareDesktopOAuthBrowserBinding(event);
          desktopVerifierHash = await registerDesktopExchange(
            flowId,
            verifier,
            desktopBrowserBindingHash,
          );
        } else {
          desktopVerifierHash = await registerDesktopExchange(flowId, verifier);
        }
      } catch {
        setResponseStatus(event, 400);
        return { error: "Invalid desktop exchange challenge." };
      }
    }
    const requestedReturn =
      typeof q.return === "string" ? safeReturnPath(q.return) : "/";
    const returnUrl = requestedReturn !== "/" ? requestedReturn : undefined;
    const credentials = calendarConnect
      ? ((await resolveGoogleOAuthCredentialCandidates())[0] ?? null)
      : resolveGoogleSignInCredentials();
    if (!credentials) {
      setResponseStatus(event, 422);
      return {
        error: "missing_credentials",
        message: calendarConnect
          ? "Google Calendar OAuth credentials are not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET."
          : "Google sign-in credentials are not configured. Set GOOGLE_SIGN_IN_CLIENT_ID and GOOGLE_SIGN_IN_CLIENT_SECRET.",
      };
    }

    if (calendarConnect && !owner) {
      setResponseStatus(event, 401);
      return {
        error: "not_authenticated",
        message: "Sign in before connecting a calendar.",
      };
    }

    const state = encodeOAuthState({
      redirectUri,
      owner,
      desktop,
      desktopWebview,
      addAccount: calendarConnect,
      app: CLIPS_GOOGLE_OAUTH_APP_ID,
      returnUrl: desktopWebview ? "/?desktop_auth=complete" : returnUrl,
      flowId,
      oauthTargetId,
      builderSignupAttemptId:
        !calendarConnect && typeof q.builder_signup_attempt === "string"
          ? q.builder_signup_attempt.slice(0, 128)
          : undefined,
      desktopVerifierHash,
      desktopBrowserBindingHash,
      handoffScheme:
        desktopVerifierHash && desktopBrowserBindingHash && !desktopWebview
          ? handoffScheme
          : undefined,
    });
    const oauthState = wrapNetlifyPreviewGoogleOAuthState(event, state);

    const params = new URLSearchParams({
      client_id: credentials.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      state: oauthState,
    });

    if (calendarConnect) {
      params.set("access_type", "offline");
      params.set("prompt", "consent");
      params.set("include_granted_scopes", "true");
      params.set("scope", GOOGLE_CALENDAR_SCOPES.join(" "));
    } else {
      params.set("access_type", "online");
      params.set("prompt", "select_account");
      params.set("scope", GOOGLE_IDENTITY_SCOPES.join(" "));
    }

    const url = `${GOOGLE_AUTH_URL}?${params.toString()}`;
    if (q.redirect === "1") return oauthRedirectResponse(url);
    return { url };
  } catch (err: any) {
    setResponseStatus(event, 500);
    return { error: err?.message ?? "Unknown error" };
  }
});
