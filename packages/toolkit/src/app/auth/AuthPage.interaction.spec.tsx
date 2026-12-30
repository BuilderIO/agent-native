// @vitest-environment happy-dom

import { getOnboardingHtml } from "@agent-native/core/server/onboarding-html";
import { fireEvent, waitFor, within } from "@testing-library/react";
import { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const beacon = vi.hoisted(() => ({ post: vi.fn() }));

vi.mock("@agent-native/core/client/analytics-beacon", () => ({
  postAnalyticsBeacon: beacon.post,
}));

import { AuthPage, type AuthPageProps } from "./AuthPage.js";

function propsFromHtml(html: string): AuthPageProps {
  const match = html.match(
    /<script type="application\/json" id="agent-native-auth-data">([\s\S]*?)<\/script>/,
  );
  if (!match) throw new Error("auth page data is missing");
  return JSON.parse(match[1]!) as AuthPageProps;
}

describe("AuthPage interactions", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    window.history.replaceState({}, "", "/sign-in?c=%2Fhome");
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => ({
        ok: true,
        status: 200,
        json: async () =>
          String(input).includes("/auth/local-dev")
            ? { available: true }
            : { error: "Not authenticated" },
      })),
    );
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows the verification instruction and normalized email after unverified signup", async () => {
    window.history.replaceState({}, "", "/signup");
    window.localStorage.removeItem("an.onboarding.tab");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/_agent-native/auth/register")) {
          return Response.json({});
        }
        if (url.endsWith("/_agent-native/auth/login")) {
          return Response.json(
            { error: "Email not verified" },
            { status: 403 },
          );
        }
        if (url.endsWith("/_agent-native/auth/local-dev")) {
          return Response.json({ available: false });
        }
        return Response.json({
          status: "assigned",
          id: "a".repeat(32),
          variant: "control",
          policy: "builder-signup-2026-11-06",
        });
      }),
    );
    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(
            getOnboardingHtml({
              builderSignupEnabled: true,
              requestHost: "127.0.0.1",
              requestPath: "/signup",
            }),
          )}
          initialView="signup"
          trackingApp="design"
          identitySsoEnabled={false}
          showGoogle={false}
        />,
      );
    });
    const page = within(container);
    const signupForm = container.querySelector<HTMLFormElement>("#signup-form");
    if (!signupForm) throw new Error("signup form is missing");
    const signup = within(signupForm);
    const email = signupForm.querySelector<HTMLInputElement>("#s-email");
    const password = signupForm.querySelector<HTMLInputElement>("#s-pass");
    const confirmation = signupForm.querySelector<HTMLInputElement>("#s-pass2");
    if (!email || !password || !confirmation) {
      throw new Error("signup form fields are missing");
    }
    await waitFor(() => expect(email.matches(":disabled")).toBe(false));
    fireEvent.change(email, { target: { value: "Screen-Test@example.test" } });
    fireEvent.change(password, { target: { value: "test-password" } });
    fireEvent.change(confirmation, { target: { value: "test-password" } });
    const submit = signup.getByRole<HTMLButtonElement>("button", {
      name: "Create account",
    });
    await waitFor(() => expect(submit.disabled).toBe(false));
    await act(async () => {
      submit.click();
    });

    expect(
      page.getByRole("heading", { name: "Check your email" }),
    ).toBeTruthy();
    const verificationCopy = container.querySelector(".verification-copy");
    expect(verificationCopy?.textContent).toContain("We sent a secure link to");
    expect(container.querySelector("#verify-email")?.textContent).toBe(
      "screen-test@example.test",
    );
    expect(verificationCopy?.textContent).toContain(
      ". Click it, return here, and this app will finish signing you in automatically.",
    );
  });

  it("enables the server-rendered email field on hydration and sends a sign-in link", async () => {
    const sendLink = vi.fn();
    const assignment = Promise.withResolvers<Response>();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("builder-signup-experiment")) {
          return assignment.promise;
        }
        if (url.endsWith("/_agent-native/auth/magic-link")) {
          sendLink(init);
          return Response.json({ ok: true });
        }
        if (url.endsWith("/_agent-native/auth/local-dev")) {
          return Response.json({ available: false });
        }
        return Response.json({ error: "Not authenticated" });
      }),
    );
    const page = (
      <AuthPage
        {...propsFromHtml(
          getOnboardingHtml({
            authMode: "magic-link",
            builderSignupEnabled: true,
            requestPath: "/sign-in?c=%2Fhome",
          }),
        )}
        identitySsoEnabled={false}
        showGoogle={false}
      />
    );
    act(() => root.unmount());
    container.innerHTML = renderToString(page);
    const screen = within(container);
    const submit = screen.getByRole<HTMLButtonElement>("button", {
      name: "Continue with email",
    });
    const emailForm = submit.closest("form");
    if (!emailForm) throw new Error("Email sign-in button has no form");
    const email = within(emailForm).getByRole<HTMLInputElement>("textbox", {
      name: "Email",
    });
    expect(email.matches(":disabled, fieldset[disabled] *")).toBe(true);
    expect(submit.matches(":disabled, fieldset[disabled] *")).toBe(true);

    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, page, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(email.matches(":disabled, fieldset[disabled] *")).toBe(false);
    fireEvent.change(email, { target: { value: "Person@Example.com" } });
    const waiting = screen.getByRole("status", { name: "Checking..." });
    expect(waiting.getAttribute("aria-busy")).toBe("true");
    expect(submit.matches(":disabled, fieldset[disabled] *")).toBe(true);
    await act(async () => {
      assignment.resolve(
        Response.json({
          status: "assigned",
          id: "a".repeat(32),
          variant: "control",
          policy: "builder-signup-2026-11-06",
        }),
      );
    });
    expect(screen.queryByRole("status", { name: "Checking..." })).toBeNull();
    expect(submit.matches(":disabled, fieldset[disabled] *")).toBe(false);
    await act(async () => {
      submit.click();
    });
    expect(sendLink).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          email: "person@example.com",
          callbackURL: "/home",
        }),
      }),
    );
    expect(
      screen.getByRole("heading", { name: "Check your email" }),
    ).toBeTruthy();
    expect(
      screen.getByText("person@example.com").closest('[aria-live="polite"]'),
    ).not.toBeNull();
  });

  it.each([503, 200])(
    "keeps password sign-in available after a rejected email (HTTP %i)",
    async (status) => {
      vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith("/_agent-native/auth/magic-link")) {
          return Response.json(
            { error: "Provider details", code: "MAGIC_LINK_DELIVERY_FAILED" },
            { status },
          );
        }
        if (url.endsWith("/_agent-native/auth/local-dev")) {
          return Response.json({ available: false });
        }
        return Response.json({ error: "Not authenticated" });
      });
      await act(async () => {
        root.render(
          <AuthPage
            {...propsFromHtml(getOnboardingHtml({ authMode: "magic-link" }))}
            identitySsoEnabled={false}
            showGoogle={false}
          />,
        );
      });
      const page = within(container);
      fireEvent.change(page.getByRole("textbox", { name: "Email" }), {
        target: { value: "person@example.test" },
      });
      const submit = page.getByRole<HTMLButtonElement>("button", {
        name: "Continue with email",
      });
      await waitFor(() => expect(submit.disabled).toBe(false));
      await act(async () => submit.click());
      expect(page.getByRole("status").textContent).toContain(
        "We couldn't send a sign-in link",
      );
      expect(
        page.queryByRole("heading", { name: "Check your email" }),
      ).toBeNull();
      expect(container.textContent).not.toContain("Provider details");
      fireEvent.click(
        page.getByRole("button", { name: "Use a password instead" }),
      );
      const signIn = within(page.getByRole("tabpanel", { name: "Sign in" }));
      expect(
        signIn.getByLabelText("Password").getAttribute("autocomplete"),
      ).toBe("current-password");
    },
  );

  it("submits the labeled password form after switching from email links", async () => {
    const login = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/_agent-native/auth/login")) {
          login(init);
          return Response.json(
            { error: "Incorrect email or password" },
            { status: 401 },
          );
        }
        if (url.endsWith("/_agent-native/auth/local-dev")) {
          return Response.json({ available: false });
        }
        return Response.json({ error: "Not authenticated" });
      }),
    );
    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(getOnboardingHtml({ authMode: "magic-link" }))}
          identitySsoEnabled={false}
          showGoogle={false}
        />,
      );
    });
    const page = within(container);
    fireEvent.click(
      page.getByRole("button", { name: "Use a password instead" }),
    );
    const passwordForm = within(
      page.getByRole("tabpanel", { name: "Sign in" }),
    );
    fireEvent.change(passwordForm.getByRole("textbox", { name: "Email" }), {
      target: { value: "Person@Example.com" },
    });
    const password = passwordForm.getByLabelText("Password");
    expect(password.getAttribute("autocomplete")).toBe("current-password");
    fireEvent.change(password, { target: { value: "test-password" } });
    await act(async () => {
      passwordForm.getByRole("button", { name: "Sign in" }).click();
    });
    expect(login).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          email: "person@example.com",
          password: "test-password",
        }),
      }),
    );
    expect(passwordForm.getByRole("status").textContent).toBe(
      "Incorrect email or password",
    );
  });

  it("exposes one submit button per mode and supports keyboard tab switching", async () => {
    window.history.replaceState({}, "", "/signup");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ available: false }),
      })),
    );
    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(
            getOnboardingHtml({
              requestHost: "127.0.0.1",
              requestPath: "/signup",
            }),
          )}
          initialView="signup"
          googleOnly={false}
        />,
      );
    });
    const page = within(container);
    const signupTab = page.getByRole("tab", {
      name: "Create account",
      selected: true,
    });
    expect(
      page
        .getByRole("tabpanel", { name: "Create account" })
        .contains(
          page.getByRole("button", { name: "Create account", exact: true }),
        ),
    ).toBe(true);

    signupTab.focus();
    await act(async () =>
      signupTab.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      ),
    );
    const loginTab = page.getByRole("tab", { name: "Sign in", selected: true });
    expect(document.activeElement).toBe(loginTab);
    expect(
      page
        .getByRole("tabpanel", { name: "Sign in" })
        .contains(page.getByRole("button", { name: "Sign in", exact: true })),
    ).toBe(true);
    expect(
      page.queryByRole("button", { name: "Create account", exact: true }),
    ).toBeNull();
  });

  it.each(
    [
      "analytics",
      "assets",
      "brain",
      "calendar",
      "clips",
      "content",
      "crm",
      "design",
      "dispatch",
      "factory",
      "forms",
      "mail",
      "plan",
      "slides",
    ].flatMap((app) =>
      (["control", "automatic"] as const).map((variant) => ({ app, variant })),
    ),
  )(
    "shows Builder legal disclosure before $app signup only for $variant",
    async ({ app, variant }) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL) => ({
          ok: true,
          status: 200,
          json: async () =>
            String(input).includes("builder-signup-experiment")
              ? {
                  status: "assigned",
                  id: "a".repeat(32),
                  variant,
                  policy: "builder-signup-2026-11-06",
                }
              : { available: false },
        })),
      );
      await act(async () => {
        root.render(
          <AuthPage
            {...propsFromHtml(
              getOnboardingHtml({
                requestHost: "127.0.0.1",
                requestPath: "/signup",
                builderSignupEnabled: true,
              }),
            )}
            trackingApp={app}
            googleOnly
            showGoogle
            signupLegalNotice={{
              termsUrl: "https://example.com/terms",
              privacyUrl: "https://example.com/privacy",
            }}
            identitySsoEnabled={false}
          />,
        );
      });
      expect(
        container.textContent?.includes(
          "You also create a Builder.io account and agree to Builder’s",
        ),
      ).toBe(variant === "automatic");
      expect(
        container.querySelector<HTMLButtonElement>("#google-btn")?.disabled,
      ).toBe(false);
      const footer = container.querySelector(".legal-note");
      if (variant === "automatic") {
        expect(footer?.textContent).not.toContain(
          "By signing up, you accept our",
        );
        expect(
          container
            .querySelector("#google-btn")
            ?.compareDocumentPosition(footer ?? container),
        ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(footer?.querySelectorAll("a").length).toBe(2);
        expect(
          container.querySelector(
            'a[href="https://www.builder.io/legal/terms"]',
          ),
        ).not.toBeNull();
        expect(
          container.querySelector(
            'a[href="https://www.builder.io/legal/privacy"]',
          ),
        ).not.toBeNull();
      } else {
        expect(footer).toBeNull();
      }
    },
  );

  it("joins the app terms and Builder's into one short sentence under the card", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => ({
        ok: true,
        status: 200,
        json: async () =>
          String(input).includes("builder-signup-experiment")
            ? {
                status: "assigned",
                id: "a".repeat(32),
                variant: "automatic",
                policy: "builder-signup-2026-11-06",
              }
            : { available: false },
      })),
    );
    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(
            getOnboardingHtml({
              requestHost: "127.0.0.1",
              requestPath: "/signup",
              authMode: "magic-link",
              builderSignupEnabled: true,
            }),
          )}
          trackingApp="dispatch"
          showGoogle
          signupLegalNotice={{
            termsUrl: "https://example.com/terms",
            privacyUrl: "https://example.com/privacy",
          }}
          identitySsoEnabled={false}
        />,
      );
    });
    expect(container.querySelector(".legal-note")?.textContent).toBe(
      "By signing up, you accept our Terms and Privacy Policy and Builder.io’s Terms and Privacy Policy.",
    );
  });

  it("keeps a configured legal suffix when joining the app terms and Builder's", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => ({
        ok: true,
        status: 200,
        json: async () =>
          String(input).includes("builder-signup-experiment")
            ? {
                status: "assigned",
                id: "a".repeat(32),
                variant: "automatic",
                policy: "builder-signup-2026-11-06",
              }
            : { available: false },
      })),
    );
    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(
            getOnboardingHtml({
              requestHost: "127.0.0.1",
              requestPath: "/signup",
              authMode: "magic-link",
              builderSignupEnabled: true,
            }),
          )}
          trackingApp="dispatch"
          showGoogle
          signupLegalNotice={{
            termsUrl: "https://example.com/terms",
            privacyUrl: "https://example.com/privacy",
            suffix: " (custom).",
          }}
          identitySsoEnabled={false}
        />,
      );
    });
    expect(container.querySelector(".legal-note")?.textContent).toBe(
      "By signing up, you accept our Terms and Privacy Policy and Builder.io’s Terms and Privacy Policy (custom).",
    );
  });

  it("never asks for a Builder assignment when the server has not enabled it", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => ({
      ok: true,
      status: 200,
      json: async () =>
        String(input).includes("builder-signup-experiment")
          ? {
              status: "assigned",
              id: "a".repeat(32),
              variant: "automatic",
              policy: "builder-signup-2026-11-06",
            }
          : { available: false },
    }));
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(
            getOnboardingHtml({
              requestHost: "design.example.com",
              requestPath: "/signup",
            }),
          )}
          trackingApp="design"
          googleOnly
          showGoogle
          identitySsoEnabled={false}
        />,
      );
    });
    expect(
      fetchMock.mock.calls.some(([input]) =>
        String(input).includes("builder-signup-experiment"),
      ),
    ).toBe(false);
    expect(container.textContent).not.toContain("Builder.io account");
    expect(
      container.querySelector<HTMLButtonElement>("#google-btn")?.disabled,
    ).toBe(false);
  });

  it.each([200, 409])(
    "opens Google immediately and preserves the existing flow when acceptance returns %s",
    async (acceptStatus) => {
      window.history.replaceState({}, "", "/signup");
      const popup = {
        closed: false,
        location: { href: "" },
      } as unknown as Window;
      const open = vi.fn(() => popup);
      vi.stubGlobal("open", open);
      let accept: () => void = () => {
        throw new Error("Acceptance has not started");
      };
      const oauthRequests = vi.fn();
      let oauthUrl: string | undefined;
      vi.stubGlobal(
        "fetch",
        vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (
            url.includes("builder-signup-experiment") &&
            init?.method === "POST"
          ) {
            return new Promise<Response>((resolve) => {
              accept = () =>
                resolve(
                  new Response(JSON.stringify({ status: "accepted" }), {
                    status: acceptStatus,
                  }),
                );
            });
          }
          if (url.includes("google/auth-url")) {
            oauthUrl = url;
            oauthRequests();
            return new Promise<Response>(() => {});
          }
          return Promise.resolve(
            new Response(
              JSON.stringify(
                url.includes("builder-signup-experiment")
                  ? {
                      status: "assigned",
                      id: "a".repeat(32),
                      variant: "automatic",
                      policy: "builder-signup-2026-11-06",
                    }
                  : { available: false },
              ),
            ),
          );
        }),
      );
      await act(async () => {
        root.render(
          <AuthPage
            {...propsFromHtml(
              getOnboardingHtml({
                requestHost: "127.0.0.1",
                requestPath: "/signup",
                builderSignupEnabled: true,
              }),
            )}
            trackingApp="design"
            identitySsoEnabled={false}
            googleViaIdentitySso={false}
            googleAuthMode="popup"
            showGoogle
          />,
        );
      });
      const button = container.querySelector<HTMLButtonElement>("#google-btn");
      await act(async () => button?.click());
      expect(open).toHaveBeenCalledTimes(1);
      expect(button?.getAttribute("aria-busy")).toBe("true");
      expect(oauthRequests).not.toHaveBeenCalled();
      await act(async () => accept());
      expect(oauthRequests).toHaveBeenCalledTimes(1);
      expect(
        new URL(oauthUrl ?? "", "https://design.example.com").searchParams.has(
          "builder_signup_attempt",
        ),
      ).toBe(acceptStatus === 200);
    },
  );
  const jsonReply = (body: unknown) =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: async () => body,
    } as Response);

  const renderGooglePopup = async () => {
    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(
            getOnboardingHtml({
              requestHost: "127.0.0.1",
              requestPath: "/sign-in?c=%2Fhome",
            }),
          )}
          identitySsoEnabled={false}
          googleViaIdentitySso={false}
          googleAuthMode="popup"
          showGoogle
        />,
      );
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("#local-dev-full-options")
        ?.click();
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>("#google-btn")?.click();
      await vi.advanceTimersByTimeAsync(100);
    });
  };

  it("opens and closes the auth options without dropping focus from the localized toggle", async () => {
    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(
            getOnboardingHtml({
              requestHost: "127.0.0.1",
              requestPath: "/sign-in?c=%2Fhome",
            }),
          )}
          identitySsoEnabled={false}
        />,
      );
      await Promise.resolve();
    });

    const toggle = container.querySelector<HTMLButtonElement>(
      "#local-dev-full-options",
    );
    const options =
      container.querySelector<HTMLDivElement>("#full-auth-options");
    expect(toggle).not.toBeNull();
    expect(options?.hidden).toBe(true);
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(toggle?.dataset.i18n).toBe("localDevFullOptions");
    expect(toggle?.textContent?.trim()).toBe("Show full sign in options");

    toggle?.focus();
    await act(async () => toggle?.click());

    expect(container.querySelector("#local-dev-full-options")).toBe(toggle);
    expect(document.activeElement).toBe(toggle);
    expect(options?.hidden).toBe(false);
    expect(toggle?.getAttribute("aria-expanded")).toBe("true");
    expect(toggle?.dataset.i18n).toBe("localDevHideFullOptions");
    expect(toggle?.textContent?.trim()).toBe("Hide full sign in options");

    await act(async () => toggle?.click());

    expect(document.activeElement).toBe(toggle);
    expect(options?.hidden).toBe(true);
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(toggle?.dataset.i18n).toBe("localDevFullOptions");
    expect(toggle?.textContent?.trim()).toBe("Show full sign in options");
  });

  it("uses a full-page Google redirect from email-link sign-in", async () => {
    const open = vi.spyOn(window, "open");
    const replace = vi
      .spyOn(window.location, "replace")
      .mockImplementation(() => {});
    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(
            getOnboardingHtml({
              authMode: "magic-link",
              requestHost: "127.0.0.1",
            }),
          )}
          identitySsoEnabled={false}
          googleViaIdentitySso={false}
          googleAuthMode="auto"
          showGoogle
        />,
      );
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("#local-dev-full-options")
        ?.click();
    });
    const button = within(container).getByRole<HTMLButtonElement>("button", {
      name: "Continue with Google",
    });
    expect(button.disabled).toBe(false);
    await act(async () => button.click());
    expect(open).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledOnce();
    const target = new URL(replace.mock.calls[0]![0], window.location.origin);
    expect(target.pathname).toBe("/_agent-native/google/auth-url");
    expect(target.searchParams.get("redirect")).toBe("1");
    expect(target.searchParams.get("return")).toBeTruthy();
    expect(target.searchParams.has("flow_id")).toBe(false);
  });

  it("keeps automatic Google sign-in in a popup when embedded", async () => {
    vi.stubGlobal("top", {});
    const popup = {
      closed: false,
      location: { href: "" },
    } as unknown as Window;
    const open = vi.spyOn(window, "open").mockReturnValue(popup);
    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(getOnboardingHtml({ requestHost: "127.0.0.1" }))}
          identitySsoEnabled={false}
          googleViaIdentitySso={false}
          googleAuthMode="auto"
          showGoogle
        />,
      );
    });
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("#local-dev-full-options")
        ?.click();
    });
    await act(async () =>
      container.querySelector<HTMLButtonElement>("#google-btn")?.click(),
    );
    expect(open).toHaveBeenCalledOnce();
    expect(open.mock.calls[0]?.[1]).toBe("_blank");
  });

  it("shows a loader in the disabled Google button while OAuth starts", async () => {
    const popup = {
      closed: false,
      location: { href: "" },
    } as unknown as Window;
    vi.stubGlobal(
      "open",
      vi.fn(() => popup),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        if (String(input).includes("google/auth-url")) {
          return new Promise<Response>(() => {});
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () =>
            String(input).includes("/auth/local-dev")
              ? { available: true }
              : { error: "Not authenticated" },
        } as Response);
      }),
    );

    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(
            getOnboardingHtml({
              requestHost: "127.0.0.1",
              requestPath: "/sign-in?c=%2Fhome",
            }),
          )}
          identitySsoEnabled={false}
          googleViaIdentitySso={false}
          googleAuthMode="popup"
          showGoogle
        />,
      );
      await Promise.resolve();
    });

    await act(async () => {
      container
        .querySelector<HTMLButtonElement>("#local-dev-full-options")
        ?.click();
    });

    const page = within(container);
    const googleButton = page.getByRole<HTMLButtonElement>("button", {
      name: "Continue with Google",
    });
    expect(googleButton.disabled).toBe(false);

    await act(async () => googleButton.click());

    expect(googleButton.disabled).toBe(true);
    expect(googleButton.getAttribute("aria-busy")).toBe("true");
    expect(googleButton.hasAttribute("data-loading")).toBe(true);
    expect(page.getByRole("button", { name: "Continue with Google" })).toBe(
      googleButton,
    );
  });

  // Once the popup reaches Google, Cross-Origin-Opener-Policy makes the
  // opener read `popup.closed === true` while the user is still signing in.
  // That used to end the flow with "Allow popups…" and stop polling, so the
  // completed sign-in only showed up after a manual refresh.
  it("keeps finishing Google sign-in after the opener reads the popup as closed", async () => {
    vi.useFakeTimers();
    const replace = vi
      .spyOn(window.location, "replace")
      .mockImplementation(() => {});
    const popup = {
      closed: false,
      location: { href: "" },
    } as unknown as Window & { closed: boolean };
    vi.stubGlobal(
      "open",
      vi.fn(() => popup),
    );
    let exchangeReady = false;
    const reply = (body: unknown) =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: async () => body,
      } as Response);
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("google/auth-url")) {
          return reply({ url: "https://accounts.google.com/o/oauth2/v2/auth" });
        }
        if (url.includes("desktop-exchange")) {
          return reply(
            exchangeReady
              ? { email: "person@example.com", token: "session-token" }
              : {},
          );
        }
        if (url.includes("/auth/local-dev")) return reply({ available: true });
        return reply({ error: "Not authenticated" });
      }),
    );

    try {
      await act(async () => {
        root.render(
          <AuthPage
            {...propsFromHtml(
              getOnboardingHtml({
                requestHost: "127.0.0.1",
                requestPath: "/sign-in?c=%2Fhome",
              }),
            )}
            identitySsoEnabled={false}
            googleViaIdentitySso={false}
            googleAuthMode="popup"
            showGoogle
          />,
        );
        await vi.advanceTimersByTimeAsync(0);
      });
      await act(async () => {
        container
          .querySelector<HTMLButtonElement>("#local-dev-full-options")
          ?.click();
      });
      await act(async () => {
        container.querySelector<HTMLButtonElement>("#google-btn")?.click();
        await vi.advanceTimersByTimeAsync(100);
      });

      popup.closed = true;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(7_000);
      });

      expect(container.textContent).not.toContain("Allow popups");
      expect(replace).not.toHaveBeenCalled();

      exchangeReady = true;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1_500);
      });

      expect(replace).toHaveBeenCalledTimes(1);
      expect(container.textContent).not.toContain("Allow popups");
    } finally {
      replace.mockRestore();
      delete window.__agentNativeNavigationStarted;
      vi.useRealTimers();
    }
  });

  it("clears Google busy with a retry notice when a closed popup has no session", async () => {
    vi.useFakeTimers();
    const replace = vi
      .spyOn(window.location, "replace")
      .mockImplementation(() => {});
    const popup = {
      closed: false,
      location: { href: "" },
    } as unknown as Window & { closed: boolean };
    vi.stubGlobal(
      "open",
      vi.fn(() => popup),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("google/auth-url")) {
          return jsonReply({
            url: "https://accounts.google.com/o/oauth2/v2/auth",
          });
        }
        if (url.includes("desktop-exchange")) return jsonReply({});
        if (url.includes("/auth/session")) {
          return jsonReply({ error: "Not authenticated" });
        }
        if (url.includes("/auth/local-dev"))
          return jsonReply({ available: true });
        return jsonReply({ error: "Not authenticated" });
      }),
    );

    try {
      await renderGooglePopup();
      popup.closed = true;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6_000);
      });

      const googleButton =
        container.querySelector<HTMLButtonElement>("#google-btn");
      expect(googleButton?.disabled).toBe(false);
      expect(googleButton?.getAttribute("aria-busy")).toBe("false");
      expect(
        container.querySelector("#google-signin .msg.error")?.textContent,
      ).toContain("Unable to sign in with Google");
      expect(replace).not.toHaveBeenCalled();
    } finally {
      replace.mockRestore();
      delete window.__agentNativeNavigationStarted;
      vi.useRealTimers();
    }
  });

  it.each([false, true])(
    "bounds Google busy independently of popup state (closed=%s)",
    async (closed) => {
      vi.useFakeTimers();
      const popup = {
        closed,
        location: { href: "" },
      } as unknown as Window & { closed: boolean };
      vi.stubGlobal(
        "open",
        vi.fn(() => popup),
      );
      vi.stubGlobal(
        "fetch",
        vi.fn((input: RequestInfo | URL) => {
          const url = String(input);
          if (url.includes("google/auth-url")) {
            return jsonReply({
              url: "https://accounts.google.com/o/oauth2/v2/auth",
            });
          }
          if (url.includes("desktop-exchange")) return jsonReply({});
          if (closed && url.includes("/auth/session")) {
            return new Promise<Response>(() => {});
          }
          if (url.includes("/auth/local-dev"))
            return jsonReply({ available: true });
          return jsonReply({ error: "Not authenticated" });
        }),
      );

      try {
        await renderGooglePopup();
        const googleButton =
          container.querySelector<HTMLButtonElement>("#google-btn");
        expect(googleButton?.disabled).toBe(true);

        await act(async () => {
          await vi.advanceTimersByTimeAsync(30_000);
        });

        expect(popup.closed).toBe(closed);
        expect(googleButton?.disabled).toBe(false);
        expect(googleButton?.getAttribute("aria-busy")).toBe("false");
        expect(
          container.querySelector("#google-signin .msg.error")?.textContent,
        ).toContain("Unable to sign in with Google");
      } finally {
        delete window.__agentNativeNavigationStarted;
        vi.useRealTimers();
      }
    },
  );

  it("still finishes Google after the busy bound cleared the spinner", async () => {
    vi.useFakeTimers();
    const replace = vi
      .spyOn(window.location, "replace")
      .mockImplementation(() => {});
    const popup = {
      closed: false,
      location: { href: "" },
    } as unknown as Window & { closed: boolean };
    vi.stubGlobal(
      "open",
      vi.fn(() => popup),
    );
    let exchangeReady = false;
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("google/auth-url")) {
          return jsonReply({
            url: "https://accounts.google.com/o/oauth2/v2/auth",
          });
        }
        if (url.includes("desktop-exchange")) {
          return jsonReply(
            exchangeReady
              ? { email: "person@example.com", token: "session-token" }
              : {},
          );
        }
        if (url.includes("/auth/local-dev"))
          return jsonReply({ available: true });
        return jsonReply({ error: "Not authenticated" });
      }),
    );

    try {
      await renderGooglePopup();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
      });
      expect(
        container.querySelector<HTMLButtonElement>("#google-btn")?.disabled,
      ).toBe(false);
      expect(
        container.querySelector("#google-signin .msg.error"),
      ).not.toBeNull();
      expect(replace).not.toHaveBeenCalled();

      exchangeReady = true;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1_500);
      });

      expect(replace).toHaveBeenCalledTimes(1);
    } finally {
      replace.mockRestore();
      delete window.__agentNativeNavigationStarted;
      vi.useRealTimers();
    }
  });

  it("ignores a late completion from a stale Google flow after retry", async () => {
    vi.useFakeTimers();
    const replace = vi
      .spyOn(window.location, "replace")
      .mockImplementation(() => {});
    const popup = {
      closed: false,
      location: { href: "" },
    } as unknown as Window & { closed: boolean };
    vi.stubGlobal(
      "open",
      vi.fn(() => popup),
    );
    const pending: Array<(value: Response) => void> = [];
    const holdResponse = () =>
      new Promise<Response>((resolve) => {
        pending.push(resolve);
      });
    let flowA: string | null = null;
    let flowB: string | null = null;
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("google/auth-url")) {
          return jsonReply({
            url: "https://accounts.google.com/o/oauth2/v2/auth",
          });
        }
        if (url.includes("desktop-exchange")) {
          const id =
            new URL(url, "http://localhost").searchParams.get("flow_id") ?? "";
          if (!flowA) flowA = id;
          if (id === flowA) return holdResponse();
          if (!flowB) flowB = id;
          if (id === flowB) return holdResponse();
          return jsonReply({});
        }
        if (url.includes("/auth/local-dev"))
          return jsonReply({ available: true });
        return jsonReply({ error: "Not authenticated" });
      }),
    );

    try {
      await renderGooglePopup();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(600);
      });
      expect(flowA).not.toBeNull();
      expect(pending.length).toBe(1);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
      });
      expect(
        container.querySelector<HTMLButtonElement>("#google-btn")?.disabled,
      ).toBe(false);

      await act(async () => {
        container.querySelector<HTMLButtonElement>("#google-btn")?.click();
        await vi.advanceTimersByTimeAsync(100);
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(600);
      });
      expect(flowB).not.toBeNull();
      expect(flowB).not.toBe(flowA);

      await act(async () => {
        pending[0]!({
          ok: true,
          status: 200,
          json: async () => ({
            email: "stale@example.com",
            token: "stale-token",
          }),
        } as Response);
        await vi.advanceTimersByTimeAsync(50);
      });

      expect(replace).not.toHaveBeenCalled();
      expect(
        container
          .querySelector<HTMLButtonElement>("#google-btn")
          ?.getAttribute("aria-busy"),
      ).toBe("true");

      await act(async () => {
        pending[pending.length - 1]!({
          ok: true,
          status: 200,
          json: async () => ({
            email: "live@example.com",
            token: "live-token",
          }),
        } as Response);
        await vi.advanceTimersByTimeAsync(1_000);
      });

      expect(replace).toHaveBeenCalledTimes(1);
    } finally {
      replace.mockRestore();
      delete window.__agentNativeNavigationStarted;
      vi.useRealTimers();
    }
  });

  it("stores no visitor id on the sign-in page before analytics consent", async () => {
    const originalHref = window.location.href;
    beacon.post.mockClear();
    window.happyDOM.setURL("https://clips.agent-native.com/signup");
    // Earlier renders in this file already settled the region.
    Reflect.deleteProperty(
      globalThis,
      Symbol.for("agent-native.client.consent"),
    );
    window.localStorage.removeItem("agent-native.anonymous_id");
    document.cookie = "an_aid=; path=/; max-age=0";
    window.sessionStorage.setItem("an_consent_region", "consent");
    (
      window as Window & { __AGENT_NATIVE_CONFIG__?: Record<string, string> }
    ).__AGENT_NATIVE_CONFIG__ = {
      agentNativeAnalyticsPublicKey: "anpk_test",
      agentNativeAnalyticsEndpoint: "https://analytics.agent-native.com/track",
    };

    try {
      await act(async () => {
        root.render(
          <AuthPage
            {...propsFromHtml(
              getOnboardingHtml({
                requestHost: "clips.agent-native.com",
                requestPath: "/signup",
              }),
            )}
            initialView="signup"
          />,
        );
        await Promise.resolve();
      });

      const email = container.querySelector<HTMLInputElement>("#s-email");
      await act(async () => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )!.set!.call(email, "person@example.com");
        email!.dispatchEvent(new Event("input", { bubbles: true }));
      });

      expect(beacon.post).toHaveBeenCalled();
      for (const [, body] of beacon.post.mock.calls as unknown as [
        string,
        string,
      ][]) {
        const sent = JSON.parse(body);
        expect(sent.anonymousId).toBeUndefined();
        expect(sent.properties.analytics_consent).toBe("withheld");
      }
      expect(window.localStorage.getItem("agent-native.anonymous_id")).toBe(
        null,
      );
      expect(document.cookie).not.toMatch(/an_aid=[^;]/);
    } finally {
      delete (window as Window & { __AGENT_NATIVE_CONFIG__?: unknown })
        .__AGENT_NATIVE_CONFIG__;
      window.sessionStorage.removeItem("an_consent_region");
      Reflect.deleteProperty(
        globalThis,
        Symbol.for("agent-native.client.consent"),
      );
      window.happyDOM.setURL(originalHref);
    }
  });

  it("sends a beta app's sign-up events to beta Analytics", async () => {
    const originalHref = window.location.href;
    beacon.post.mockClear();
    window.happyDOM.setURL("https://beta.clips.agent-native.com/signup");
    window.localStorage.setItem("agent-native.anonymous_id", "anon_1");
    (
      window as Window & { __AGENT_NATIVE_CONFIG__?: Record<string, string> }
    ).__AGENT_NATIVE_CONFIG__ = {
      agentNativeAnalyticsPublicKey: "anpk_test",
      agentNativeAnalyticsEndpoint: "https://analytics.agent-native.com/track",
    };

    try {
      await act(async () => {
        root.render(
          <AuthPage
            {...propsFromHtml(
              getOnboardingHtml({
                requestHost: "beta.clips.agent-native.com",
                requestPath: "/signup",
              }),
            )}
            initialView="signup"
          />,
        );
        await Promise.resolve();
      });

      const email = container.querySelector<HTMLInputElement>("#s-email");
      expect(email).not.toBeNull();
      await act(async () => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )!.set!.call(email, "person@example.com");
        email!.dispatchEvent(new Event("input", { bubbles: true }));
      });

      expect(beacon.post).toHaveBeenCalled();
      const sessionId = window.localStorage.getItem("agent-native.session_id");
      expect(sessionId).toBeTruthy();
      for (const [url, body] of beacon.post.mock.calls as unknown as [
        string,
        string,
      ][]) {
        expect(url).toBe("https://beta.analytics.agent-native.com/track");
        expect(JSON.parse(body).sessionId).toBe(sessionId);
      }
      expect(document.cookie).toContain(
        `an_sid=${encodeURIComponent(sessionId!)}`,
      );
    } finally {
      delete (window as Window & { __AGENT_NATIVE_CONFIG__?: unknown })
        .__AGENT_NATIVE_CONFIG__;
      window.localStorage.removeItem("agent-native.anonymous_id");
      window.happyDOM.setURL(originalHref);
    }
  });

  it("shows Builder disclosure on /login when Google is shown and enrolls Google signups from login", async () => {
    window.history.replaceState({}, "", "/login");
    const popup = {
      closed: false,
      location: { href: "" },
    } as unknown as Window;
    vi.stubGlobal(
      "open",
      vi.fn(() => popup),
    );
    const acceptCalls: Array<Record<string, unknown>> = [];
    let oauthUrl = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("builder-signup-experiment")) {
          if (init?.method === "POST") {
            acceptCalls.push(
              JSON.parse(String(init.body)) as Record<string, unknown>,
            );
            return new Response(JSON.stringify({ status: "accepted" }), {
              status: 200,
            });
          }
          return new Response(
            JSON.stringify({
              status: "assigned",
              id: "b".repeat(32),
              variant: "automatic",
              policy: "builder-signup-2026-11-06",
            }),
            { status: 200 },
          );
        }
        if (url.includes("google/auth-url")) {
          oauthUrl = url;
          return new Response(
            JSON.stringify({
              url: "https://accounts.google.com/o/oauth2/v2/auth",
            }),
            {
              status: 200,
            },
          );
        }
        return new Response(JSON.stringify({ available: false }), {
          status: 200,
        });
      }),
    );

    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(
            getOnboardingHtml({
              requestHost: "127.0.0.1",
              requestPath: "/login",
              builderSignupEnabled: true,
            }),
          )}
          trackingApp="clips"
          initialView="login"
          showGoogle
          identitySsoEnabled={false}
          googleViaIdentitySso={false}
          googleAuthMode="popup"
        />,
      );
      await Promise.resolve();
    });

    const loginForm = container.querySelector("#login-form");
    expect(loginForm?.querySelector(".legal-note")?.textContent).toContain(
      "Builder.io account",
    );
    expect(
      loginForm?.querySelector('a[href="https://www.builder.io/legal/terms"]'),
    ).not.toBeNull();

    const googleButton =
      container.querySelector<HTMLButtonElement>("#google-btn");
    await act(async () => {
      googleButton?.click();
    });
    await vi.waitFor(() => {
      expect(oauthUrl).not.toBe("");
    });

    expect(acceptCalls).toEqual([
      expect.objectContaining({
        operation: "accept",
        assignmentId: "b".repeat(32),
        method: "google",
      }),
    ]);
    expect(
      new URL(oauthUrl, "https://clips.example.com").searchParams.get(
        "builder_signup_attempt",
      ),
    ).toBeTruthy();
  });

  it("hides Builder disclosure on /login when Google sign-in is disabled", async () => {
    window.history.replaceState({}, "", "/login");
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async (input: RequestInfo | URL) =>
          new Response(
            JSON.stringify(
              String(input).includes("builder-signup-experiment")
                ? {
                    status: "assigned",
                    id: "c".repeat(32),
                    variant: "automatic",
                    policy: "builder-signup-2026-11-06",
                  }
                : { available: false },
            ),
            { status: 200 },
          ),
      ),
    );

    await act(async () => {
      root.render(
        <AuthPage
          {...propsFromHtml(
            getOnboardingHtml({
              requestHost: "127.0.0.1",
              requestPath: "/login",
              builderSignupEnabled: true,
            }),
          )}
          trackingApp="clips"
          initialView="login"
          showGoogle={false}
          identitySsoEnabled={false}
        />,
      );
      await Promise.resolve();
    });

    const loginForm = container.querySelector("#login-form");
    expect(loginForm?.querySelector(".legal-note")).toBeNull();
  });

  it("records acceptance and attaches builder_signup_attempt for mobile WebView Google OAuth", async () => {
    window.history.replaceState({}, "", "/signup");
    const mobileStart = vi.fn(async () => "cancelled" as const);
    window.__agentNativeMobileOAuth = { start: mobileStart };
    const acceptCalls: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("builder-signup-experiment")) {
          if (init?.method === "POST") {
            acceptCalls.push(
              JSON.parse(String(init.body)) as Record<string, unknown>,
            );
            return new Response(JSON.stringify({ status: "accepted" }), {
              status: 200,
            });
          }
          return new Response(
            JSON.stringify({
              status: "assigned",
              id: "d".repeat(32),
              variant: "automatic",
              policy: "builder-signup-2026-11-06",
            }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ available: false }), {
          status: 200,
        });
      }),
    );

    try {
      await act(async () => {
        root.render(
          <AuthPage
            {...propsFromHtml(
              getOnboardingHtml({
                requestHost: "127.0.0.1",
                requestPath: "/signup",
                builderSignupEnabled: true,
              }),
            )}
            trackingApp="design"
            showGoogle
            identitySsoEnabled={false}
            googleViaIdentitySso={false}
          />,
        );
        await Promise.resolve();
      });

      const googleButton =
        container.querySelector<HTMLButtonElement>("#google-btn");
      await act(async () => {
        googleButton?.click();
      });
      await vi.waitFor(() => {
        expect(mobileStart).toHaveBeenCalledTimes(1);
      });

      expect(acceptCalls).toHaveLength(1);
      expect(acceptCalls[0]).toMatchObject({
        operation: "accept",
        assignmentId: "d".repeat(32),
        method: "google",
      });
      expect(mobileStart).toHaveBeenCalledTimes(1);
      const startedUrl = new URL(String(mobileStart.mock.calls[0]?.[0]));
      expect(startedUrl.searchParams.get("builder_signup_attempt")).toBe(
        acceptCalls[0]?.attemptId,
      );
    } finally {
      delete window.__agentNativeMobileOAuth;
    }
  });
  describe("signin_provider deep link", () => {
    const desktopUserAgent = "Mozilla/5.0 AgentNativeDesktop/1.0";
    const realUserAgent = window.navigator.userAgent;
    const socialCalls = vi.fn();

    function stubSocialFetch() {
      vi.stubGlobal(
        "fetch",
        vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
          const url = String(input);
          if (url.endsWith("/_agent-native/auth/ba/sign-in/social")) {
            socialCalls(JSON.parse(String(init?.body)));
            return Response.json({ error: "stop" }, { status: 400 });
          }
          if (url.endsWith("/_agent-native/auth/local-dev")) {
            return Response.json({ available: false });
          }
          return Response.json({ error: "Not authenticated" });
        }),
      );
    }

    function setUserAgent(value: string) {
      Object.defineProperty(window.navigator, "userAgent", {
        value,
        configurable: true,
      });
    }

    async function renderWithHint(provider: string) {
      window.history.replaceState(
        {},
        "",
        `/sign-in?c=%2Fhome&signin_provider=${provider}`,
      );
      const prev = process.env.OPENAI_CLIENT_ID;
      process.env.OPENAI_CLIENT_ID = "oaiapp_test123";
      try {
        const props = propsFromHtml(
          getOnboardingHtml({
            authMode: "magic-link",
            requestPath: "/sign-in?c=%2Fhome",
          }),
        );
        await act(async () => {
          root.render(<AuthPage {...props} identitySsoEnabled={false} />);
        });
      } finally {
        if (prev === undefined) delete process.env.OPENAI_CLIENT_ID;
        else process.env.OPENAI_CLIENT_ID = prev;
      }
    }

    afterEach(() => {
      setUserAgent(realUserAgent);
      socialCalls.mockClear();
    });

    it("starts ChatGPT once inside Desktop and strips the hint", async () => {
      stubSocialFetch();
      setUserAgent(desktopUserAgent);
      await renderWithHint("chatgpt");
      expect(socialCalls).toHaveBeenCalledTimes(1);
      expect(window.location.search).not.toContain("signin_provider");
      expect(window.location.search).toContain("c=%2Fhome");
    });

    it("ignores the hint outside Desktop and for unknown providers", async () => {
      stubSocialFetch();
      await renderWithHint("chatgpt");
      expect(socialCalls).not.toHaveBeenCalled();
      expect(window.location.search).toContain("signin_provider=chatgpt");
      act(() => root.unmount());
      root = createRoot(container);
      setUserAgent(desktopUserAgent);
      await renderWithHint("github");
      expect(socialCalls).not.toHaveBeenCalled();
    });
  });

  describe("destination copy by language", () => {
    const destination = {
      "en-US": {
        title: "View this design",
        subtitle: "Sign in or create an account to continue.",
      },
      "fr-FR": {
        title: "Voir cette création",
        subtitle: "Connectez-vous ou créez un compte pour continuer.",
      },
    };

    afterEach(() => {
      window.localStorage.clear();
    });

    async function renderWithDestination(props: AuthPageProps) {
      await act(async () => {
        root.render(
          <AuthPage
            {...props}
            destinationCopy={destination}
            initialView="login"
          />,
        );
      });
    }

    it("uses the visitor's language when the copy has it", async () => {
      const props = propsFromHtml(
        getOnboardingHtml({ requestHost: "slides.agent-native.com" }),
      );
      window.localStorage.setItem(props.localeStorageKey, "fr-FR");

      await renderWithDestination(props);

      expect(container.querySelector("#heading")?.textContent).toBe(
        "Voir cette création",
      );
      expect(container.querySelector("#subtitle")?.textContent).toBe(
        "Connectez-vous ou créez un compte pour continuer.",
      );
    });

    it("falls back to the default language's copy when the visitor's language has none", async () => {
      const props = propsFromHtml(
        getOnboardingHtml({ requestHost: "slides.agent-native.com" }),
      );
      window.localStorage.setItem(props.localeStorageKey, "ja-JP");

      await renderWithDestination(props);

      expect(container.querySelector("#heading")?.textContent).toBe(
        "View this design",
      );
    });
  });
});
