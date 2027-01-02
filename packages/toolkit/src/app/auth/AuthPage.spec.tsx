import { readFileSync } from "node:fs";

import { getOnboardingHtml as getCoreOnboardingHtml } from "@agent-native/core/server/onboarding-html";
import { encodeContinuation } from "@agent-native/core/shared/sign-in-journey";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  AuthPage,
  buildChatGptSignInRequestBody,
  hasInvalidVerificationLinkInSearch,
  isAuthenticatedAuthSession,
  isConfirmedAnonymousAuthSession,
  isVerificationLinkInvalid,
  oauthReturnTarget,
  resolveGoogleAuthUrlPath,
  resolveOAuthReturnOrigin,
  shouldUseIdentitySsoForGoogle,
  shouldAutoFederateIdentitySso,
  shouldHideAuthSubtitle,
  shouldStartWithLocalDev,
  type AuthPageProps,
} from "./AuthPage.js";

const getOnboardingHtml: typeof getCoreOnboardingHtml = (opts = {}) =>
  getCoreOnboardingHtml({
    ...opts,
    renderSignInPage:
      opts.renderSignInPage ??
      ((props) => renderToString(<AuthPage {...props} />)),
  });

function propsFromHtml(html: string): AuthPageProps {
  const match = html.match(
    /<script type="application\/json" id="agent-native-auth-data">([\s\S]*?)<\/script>/,
  );
  if (!match) throw new Error("auth page data is missing");
  return JSON.parse(match[1]!) as AuthPageProps;
}

describe("AuthPage", () => {
  it("does not show raw Google OAuth exceptions to users", () => {
    const source = readFileSync(
      new URL("./AuthPage.tsx", import.meta.url),
      "utf8",
    );
    const start = source.indexOf("const startGoogle = React.useCallback");
    const end = source.indexOf(
      "  }, [\n    apiPath,\n    googleAuthUrlPath",
      start,
    );
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    const googleOAuthCatch = source.slice(start, end);

    expect(googleOAuthCatch).toContain('text: t("failedToConnect")');
    expect(googleOAuthCatch).not.toContain("error.message");
  });

  it("recognizes Better Auth invalid-token redirects as expired verification links", () => {
    expect(isVerificationLinkInvalid("verification_link_invalid")).toBe(true);
    expect(isVerificationLinkInvalid("INVALID_TOKEN")).toBe(true);
    expect(isVerificationLinkInvalid("INVALID_CALLBACK_URL")).toBe(false);

    expect(
      propsFromHtml(getOnboardingHtml({ requestPath: "/?error=INVALID_TOKEN" }))
        .initialView,
    ).toBe("login");
  });

  it("recognizes invalid verification links inside the sign-in continuation", () => {
    const continuation = encodeContinuation("/home?error=INVALID_TOKEN");

    expect(hasInvalidVerificationLinkInSearch(`?c=${continuation}`)).toBe(true);
    expect(shouldStartWithLocalDev("/sign-in", `?c=${continuation}`)).toBe(
      false,
    );
    expect(
      hasInvalidVerificationLinkInSearch(
        `?c=${encodeContinuation("/home?error=INVALID_CALLBACK_URL")}`,
      ),
    ).toBe(false);
  });

  it("hides account-only guidance when local development sign-in is available", () => {
    expect(shouldHideAuthSubtitle("signup", true)).toBe(true);
    expect(shouldHideAuthSubtitle("signup", false)).toBe(false);
    expect(shouldHideAuthSubtitle("login", true)).toBe(false);
  });

  it("starts local development sign-in collapsed unless the URL requests auth", () => {
    expect(shouldStartWithLocalDev("/", "")).toBe(true);
    expect(shouldStartWithLocalDev("/", "?tab=signup")).toBe(false);
    expect(shouldStartWithLocalDev("/", "?tab=login")).toBe(false);
    expect(shouldStartWithLocalDev("/", "?verified=1")).toBe(false);
    expect(shouldStartWithLocalDev("/", "?error=INVALID_TOKEN")).toBe(false);
    expect(shouldStartWithLocalDev("/login", "")).toBe(false);
    expect(shouldStartWithLocalDev("/signup/", "")).toBe(false);
    expect(shouldStartWithLocalDev("/sign-in", "")).toBe(true);
    expect(
      shouldStartWithLocalDev("/_agent-native/sign-in", "?return=%2Fplans"),
    ).toBe(true);
    expect(shouldStartWithLocalDev("/sign-in", "?c=%2Fplans")).toBe(true);
  });

  it("only confirms anonymous sessions from a readable auth response", () => {
    expect(
      isConfirmedAnonymousAuthSession(
        { ok: true, status: 200 },
        { error: "Not authenticated" },
        true,
      ),
    ).toBe(true);
    expect(
      isConfirmedAnonymousAuthSession(
        { ok: true, status: 200 },
        { error: "Session unavailable" },
        true,
      ),
    ).toBe(false);
    expect(
      isConfirmedAnonymousAuthSession(
        { ok: false, status: 503 },
        { error: "Not authenticated" },
        true,
      ),
    ).toBe(false);
  });

  it("only treats a successful session response with an email as signed in", () => {
    expect(
      isAuthenticatedAuthSession({ ok: true }, { email: "person@example.com" }),
    ).toBe(true);
    expect(
      isAuthenticatedAuthSession(
        { ok: true },
        { error: "Not authenticated", email: "person@example.com" },
      ),
    ).toBe(false);
    expect(isAuthenticatedAuthSession({ ok: false }, {})).toBe(false);
  });

  it("only auto-federates identity SSO on its canonical origin", () => {
    expect(
      shouldAutoFederateIdentitySso({
        identitySsoAuto: true,
        publicOAuthOrigin: "https://design.agent-native.com",
        currentOrigin: "https://design.agent-native.com",
      }),
    ).toBe(true);
    expect(
      shouldAutoFederateIdentitySso({
        identitySsoAuto: true,
        publicOAuthOrigin: "https://design.agent-native.com",
        currentOrigin: "https://pr-4689--agent-native-design.netlify.app",
      }),
    ).toBe(false);
  });

  it("uses Identity SSO for Google sign-in on immutable Netlify deploy URLs", () => {
    const deployOrigin = `https://${"a".repeat(24)}--agent-native-analytics.netlify.app`;
    expect(
      shouldUseIdentitySsoForGoogle({
        googleViaIdentitySso: true,
        currentOrigin: deployOrigin,
      }),
    ).toBe(true);
    expect(
      shouldUseIdentitySsoForGoogle({
        googleViaIdentitySso: true,
        currentOrigin:
          "https://deploy-preview-42--agent-native-analytics.netlify.app",
      }),
    ).toBe(false);
    expect(
      shouldUseIdentitySsoForGoogle({
        googleViaIdentitySso: false,
        currentOrigin: deployOrigin,
      }),
    ).toBe(false);
  });

  it("enables preview Google SSO only for the current immutable site deploy", () => {
    const previousSiteName = process.env.SITE_NAME;
    process.env.SITE_NAME = "agent-native-analytics";
    const deployHost = `${"a".repeat(24)}--agent-native-analytics.netlify.app`;

    try {
      const deployProps = propsFromHtml(
        getOnboardingHtml({ requestHost: deployHost }),
      );
      const aliasProps = propsFromHtml(
        getOnboardingHtml({
          requestHost: "deploy-preview-42--agent-native-analytics.netlify.app",
        }),
      );

      expect(deployProps.googleViaIdentitySso).toBe(true);
      expect(aliasProps.googleViaIdentitySso).toBe(false);
      expect(deployProps.identitySsoEnabled).toBe(false);

      const mailProps = propsFromHtml(
        getOnboardingHtml({
          requestHost: deployHost,
          googleScopes: ["https://www.googleapis.com/auth/gmail.readonly"],
        }),
      );
      expect(mailProps.googleViaIdentitySso).toBe(false);
    } finally {
      if (previousSiteName === undefined) delete process.env.SITE_NAME;
      else process.env.SITE_NAME = previousSiteName;
    }
  });

  it("renders the password auth surface on the server without browser globals", () => {
    const props = propsFromHtml(getOnboardingHtml());
    const html = renderToString(
      <AuthPage
        {...props}
        identitySsoEnabled={false}
        identitySsoAuto={false}
      />,
    );

    expect(html).toContain('id="signup-form"');
    expect(html).toContain('id="login-form"');
    expect(html).toContain('id="forgot-form"');
    expect(html).not.toContain("onclick");
  });

  it("offers manual federation only when silent sign-in is unavailable", () => {
    const props = propsFromHtml(getOnboardingHtml());
    const html = renderToString(
      <AuthPage {...props} identitySsoEnabled identitySsoAuto={false} />,
    );

    expect(html).toContain('id="identity-sso-btn"');
    expect(html).toContain('href="/_agent-native/identity/login?return=%2F"');
    expect(html).toContain("Continue with Agent-Native");
    expect(html).toContain("Use the same verified email");
  });

  it("keeps the manual federation CTA off canonical pages with silent sign-in", () => {
    const props = propsFromHtml(getOnboardingHtml());
    const html = renderToString(
      <AuthPage {...props} identitySsoEnabled identitySsoAuto />,
    );

    expect(html).not.toContain('id="identity-sso-btn"');
  });

  it("keeps the federation CTA off auth pages without an available hub", () => {
    const props = propsFromHtml(getOnboardingHtml());
    const html = renderToString(
      <AuthPage {...props} identitySsoEnabled={false} />,
    );

    expect(html).not.toContain('id="identity-sso-btn"');
  });

  it("preserves Google-only sign-in policy", () => {
    const props = propsFromHtml(getOnboardingHtml());
    const html = renderToString(
      <AuthPage {...props} identitySsoEnabled googleOnly />,
    );

    expect(html).not.toContain('id="identity-sso-btn"');
  });

  it("renders the organization SSO email entry point when enabled", () => {
    const props = propsFromHtml(getOnboardingHtml());
    const html = renderToString(<AuthPage {...props} organizationSsoEnabled />);

    expect(html).toContain('id="organization-sso-form"');
    expect(html).toContain('id="organization-sso-submit"');
  });

  it("renders the minimal centered sign-in card with header above the card and no marketing split panel", () => {
    const onboardingHtml = getOnboardingHtml({
      requestHost: "slides.agent-native.com",
    });
    const props = propsFromHtml(onboardingHtml);
    const html = renderToString(<AuthPage {...props} initialView="login" />);

    expect(html).toContain('class="auth-centered"');
    expect(html).toContain('class="hosted-sign-in-header"');
    expect(html).toContain('class="hosted-sign-in-mark"');
    expect(html).toContain("hosted-sign-in-card");
    expect(html).toContain('id="login-form"');
    expect(html).toContain('data-i18n="welcomeToApp"');
    expect(html).toContain("Welcome to Slides");
    expect(html.indexOf('class="hosted-sign-in-header"')).toBeLessThan(
      html.indexOf("hosted-sign-in-card"),
    );
    expect(html).not.toContain('data-agent-native-marketing-home="true"');
    expect(html).not.toContain('class="marketing-panel"');
    expect(html).not.toContain('data-agent-native-wave="true"');
    expect(html).not.toContain('class="auth-wave-background"');
    expect(html).not.toContain("data-agent-native-marketing-background");
  });

  it("renders shared account branding cleanly above the card without a release badge", () => {
    const props = propsFromHtml(
      getOnboardingHtml({
        authMode: "magic-link",
        requestPath: "/dispatch/apps",
        marketing: { appName: "Agent-Native", tagline: "" },
      }),
    );
    const html = renderToString(<AuthPage {...props} trackingApp="dispatch" />);

    expect(html).toContain("Welcome to Agent-Native");
    expect(html).not.toContain("Sign in or create your account");
    expect(html).not.toContain('id="subtitle"');
    expect(html).toContain('class="hosted-sign-in-header"');
    expect(html).not.toContain('class="app-status-badge"');
    expect(html).not.toContain('class="marketing-panel"');
    expect(html).not.toContain("grid-backdrop");
  });

  it("keeps the auth background empty in server HTML for login and signup", () => {
    const props = propsFromHtml(
      getOnboardingHtml({ requestHost: "slides.agent-native.com" }),
    );

    for (const initialView of ["login", "signup"] as const) {
      const html = renderToString(
        <AuthPage {...props} initialView={initialView} />,
      );
      expect(html).not.toContain('data-agent-native-wave="true"');
      expect(html).not.toContain('class="auth-wave-background"');
      expect(html).not.toContain('data-agent-native-auth-fallback="true"');
      expect(html).not.toContain("auth-marketing-signup-wave");
    }
  });

  it("renders localized welcome heading on the centered sign-in header", () => {
    const props = propsFromHtml(
      getOnboardingHtml({ requestHost: "slides.agent-native.com" }),
    );
    props.defaultLocale = "zh-CN";
    const html = renderToString(<AuthPage {...props} />);

    expect(html).toContain("欢迎使用 Slides");
    expect(html).not.toContain('class="marketing-panel"');
  });

  it("keeps the magic-link entry and completion surfaces in the React tree", () => {
    const props = propsFromHtml(getOnboardingHtml({ authMode: "magic-link" }));
    const html = renderToString(<AuthPage {...props} />);

    expect(props.initialView).toBe("magicLink");
    expect(html).toContain('id="magic-link-form"');
    expect(html).toContain('id="magic-link-success"');
    expect(html).toContain('id="magic-link-success-email"');
    expect(html).toContain('id="use-password-link"');
  });

  it("renders every selector the live QA harness drives to sign in", async () => {
    const { QA_SIGN_IN_PATH, QA_SIGN_IN_SELECTORS } =
      await import("../../../../../e2e/labs/qa-sign-in-selectors.ts");
    const props = propsFromHtml(getOnboardingHtml({ authMode: "magic-link" }));
    const html = renderToString(<AuthPage {...props} />);

    expect(QA_SIGN_IN_PATH).toBe("/sign-in");
    for (const selector of Object.values(QA_SIGN_IN_SELECTORS)) {
      expect(selector).toMatch(/^#[\w-]+$/);
      expect(html).toContain(`id="${selector.slice(1)}"`);
    }
    expect(html).toMatch(
      new RegExp(`<input[^>]*id="${QA_SIGN_IN_SELECTORS.email.slice(1)}"`),
    );
    expect(html).toMatch(
      new RegExp(`<button[^>]*id="${QA_SIGN_IN_SELECTORS.submit.slice(1)}"`),
    );
  });

  it("renders every sign-in form and tab disabled until the page hydrates", () => {
    for (const authMode of ["magic-link", "password"] as const) {
      const props = propsFromHtml(getOnboardingHtml({ authMode }));
      const html = renderToString(<AuthPage {...props} />);
      const disabledFieldset = '<fieldset[^>]*\\sdisabled=""[^>]*>';
      const forms = [
        ...html.matchAll(
          new RegExp(
            `(${disabledFieldset})?<form\\b[^>]*>(${disabledFieldset})?`,
            "g",
          ),
        ),
      ];

      expect(forms.length).toBeGreaterThan(0);
      for (const [, before, inside] of forms) {
        expect(before || inside).toBeTruthy();
      }
    }

    const html = renderToString(
      <AuthPage
        {...propsFromHtml(getOnboardingHtml({ authMode: "password" }))}
      />,
    );
    for (const id of ["auth-signup-tab", "auth-login-tab"]) {
      expect(html).toMatch(
        new RegExp(`<button[^>]*id="${id}"[^>]*\\sdisabled=""`),
      );
    }
  });

  it("keeps the magic-link entry subtitle honest about the controls it renders", () => {
    const props = propsFromHtml(getOnboardingHtml({ authMode: "magic-link" }));
    const html = renderToString(<AuthPage {...props} />);

    expect(props.initialView).toBe("magicLink");
    expect(html).toMatch(/id="auth-tabs"[^>]*\shidden=""/);
    expect(html).toContain("Sign in or create your account");
    expect(html).not.toContain("Create an account or sign in");
  });

  it("still shows the account chooser on the password entry view", () => {
    const props = propsFromHtml(getOnboardingHtml());
    const html = renderToString(<AuthPage {...props} />);

    expect(props.initialView).toBe("signup");
    expect(html).toContain('id="auth-tabs"');
    expect(html).not.toMatch(/id="auth-tabs"[^>]*\shidden=""/);
  });

  it("returns Builder Electron OAuth to the local workspace gateway", () => {
    const target = "/agent?tab=context";
    const genericElectron = "Mozilla/5.0 Electron/32.0 BuilderDesktop";
    const localApp = "http://127.0.0.1:8080";

    expect(oauthReturnTarget(target, "", genericElectron, localApp)).toBe(
      "http://127.0.0.1:8080/agent?tab=context",
    );
    for (const loopbackApp of [
      "http://localhost:8100",
      "http://127.1.2.3:8100",
      "http://[::1]:8100",
    ]) {
      expect(oauthReturnTarget(target, "", genericElectron, loopbackApp)).toBe(
        "http://127.0.0.1:8080/agent?tab=context",
      );
    }
    expect(
      oauthReturnTarget(
        target,
        "",
        "Mozilla/5.0 Electron/43.4.0 AgentNativeDesktop/0.1.150",
        localApp,
      ),
    ).toBe("http://127.0.0.1:8080/agent?tab=context");
    expect(
      oauthReturnTarget(target, "", "Mozilla/5.0 Chrome/138.0", localApp),
    ).toBe(target);
  });

  it("returns a hosted app's OAuth to the app in any Electron browser", () => {
    const target = "/deck/deck-1";
    const t3CodeBrowser =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) T3CodeBeta/0.1.6 Chrome/152.0.7977.169 Electron/44.10.0 Safari/537.36";

    for (const userAgent of [
      t3CodeBrowser,
      "Mozilla/5.0 Electron/32.0 BuilderDesktop",
      "Mozilla/5.0 Electron/43.4.0 AgentNativeDesktop/0.1.150",
    ]) {
      for (const hostedApp of [
        "https://slides.agent-native.com",
        "https://127.example.com",
      ]) {
        expect(oauthReturnTarget(target, "", userAgent, hostedApp)).toBe(
          target,
        );
      }
    }
    expect(oauthReturnTarget(target, "", t3CodeBrowser, "")).toBe(target);
    expect(
      resolveOAuthReturnOrigin({
        previewOrigin: "",
        workspaceGatewayReturnOrigin: "",
        userAgent: t3CodeBrowser,
      }),
    ).toBe("");
  });

  it("keeps Builder preview OAuth at the public app root", () => {
    expect(
      resolveGoogleAuthUrlPath({
        builderPreview: true,
        currentOrigin: "https://preview.builder.codes",
        publicOAuthOrigin: "https://dispatch.agent-native.com",
        runtimeAppBasePath: "/dispatch",
      }),
    ).toBe("https://dispatch.agent-native.com/_agent-native/google/auth-url");
    expect(
      resolveGoogleAuthUrlPath({
        builderPreview: true,
        currentOrigin: "https://agent-workspace.builder.io",
        publicOAuthOrigin: "https://agent-workspace.builder.io",
        runtimeAppBasePath: "/dispatch",
      }),
    ).toBe("/dispatch/_agent-native/google/auth-url");
  });

  it("renders the Sign in with ChatGPT button with OpenAI verification attributes when OPENAI_CLIENT_ID is set", () => {
    const prevId = process.env.OPENAI_CLIENT_ID;
    try {
      delete process.env.OPENAI_CLIENT_ID;
      const withoutChatgpt = getOnboardingHtml();
      expect(propsFromHtml(withoutChatgpt).showChatgpt).toBe(false);
      expect(withoutChatgpt).not.toContain('id="chatgpt-btn"');

      process.env.OPENAI_CLIENT_ID = "oaiapp_test123";
      const withChatgpt = getOnboardingHtml();
      const props = propsFromHtml(withChatgpt);
      expect(props.showChatgpt).toBe(true);
      expect(props.chatgptClientId).toBe("oaiapp_test123");
      expect(withChatgpt).toContain('id="chatgpt-btn"');
      expect(withChatgpt).toContain("data-oai-siwc-button");
      expect(withChatgpt).toContain(
        'data-oai-siwc-button-client="oaiapp_test123"',
      );
      expect(withChatgpt).toContain("Continue with ChatGPT");

      const googleOnlyHtml = getOnboardingHtml({ googleOnly: true });
      expect(googleOnlyHtml).not.toContain('id="chatgpt-btn"');

      expect(
        buildChatGptSignInRequestBody(
          "https://apps.agent-native.com/dispatch/",
          "https://apps.agent-native.com/dispatch/login?c=abc&error=access_denied",
        ),
      ).toEqual({
        provider: "chatgpt",
        callbackURL: "https://apps.agent-native.com/dispatch/",
        errorCallbackURL:
          "https://apps.agent-native.com/dispatch/login?c=abc&chatgpt_error=1",
      });
    } finally {
      if (prevId === undefined) delete process.env.OPENAI_CLIENT_ID;
      else process.env.OPENAI_CLIENT_ID = prevId;
    }
  });
});

describe("AuthPage destination copy", () => {
  const destination = {
    "en-US": {
      title: "View this design",
      subtitle: "Sign in or create an account to continue.",
    },
  };

  function headingOf(html: string): string | null {
    return html.match(/<h1 id="heading"[^>]*>([^<]*)<\/h1>/)?.[1] ?? null;
  }

  function subtitleOf(html: string): string | null {
    return html.match(/<p id="subtitle"[^>]*>([^<]*)<\/p>/)?.[1] ?? null;
  }

  it.each(["login", "signup", "magicLink", "googleOnly"] as const)(
    "replaces the welcome heading and sets the subtitle on the %s view",
    (initialView) => {
      const props = propsFromHtml(
        getOnboardingHtml({ requestHost: "slides.agent-native.com" }),
      );
      const html = renderToString(
        <AuthPage
          {...props}
          destinationCopy={destination}
          initialView={initialView}
        />,
      );

      expect(headingOf(html)).toBe("View this design");
      expect(subtitleOf(html)).toBe(
        "Sign in or create an account to continue.",
      );
    },
  );

  it.each(["forgot", "twoFactor", "verification", "magicLinkSent"] as const)(
    "keeps the own heading of the %s view",
    (initialView) => {
      const props = propsFromHtml(
        getOnboardingHtml({ requestHost: "slides.agent-native.com" }),
      );
      const own = renderToString(
        <AuthPage {...props} initialView={initialView} />,
      );
      const withCopy = renderToString(
        <AuthPage
          {...props}
          destinationCopy={destination}
          initialView={initialView}
        />,
      );

      expect(headingOf(own)).not.toBeNull();
      expect(headingOf(withCopy)).toBe(headingOf(own));
    },
  );

  it("shows the welcome heading and no subtitle without destination copy", () => {
    const props = propsFromHtml(
      getOnboardingHtml({ requestHost: "slides.agent-native.com" }),
    );
    const html = renderToString(<AuthPage {...props} initialView="login" />);

    expect(headingOf(html)).toBe("Welcome to Slides");
    expect(html).not.toContain('id="subtitle"');
  });
});
