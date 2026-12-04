import { describe, expect, it, vi } from "vitest";

import {
  DESKTOP_IDENTITY_COMPLETE_PATH,
  DesktopIdentityBroker,
  desktopWorkspaceLogoutPath,
  fetchDesktopIdentityAvailability,
  isDesktopIdentityAppConfigEligible,
  isDesktopIdentityOriginEligible,
  isDesktopIdentityAuthorizeNavigation,
  isDesktopIdentityCompletion,
  isDesktopIdentityConfiguredAppEligible,
  isDesktopWorkspaceLogoutRequest,
  shouldStartDesktopIdentitySignIn,
  type DesktopIdentityApp,
} from "./desktop-identity";

function cookieStore(
  initial: Electron.Cookie[] = [],
  options: { omitUrlFiltered?: boolean } = {},
) {
  const cookies = [...initial];
  const matchesUrl = (cookie: Electron.Cookie, url?: string) => {
    if (!url) return true;
    const hostname = new URL(url).hostname;
    const domain = (cookie.domain ?? "").replace(/^\./, "");
    return (
      hostname === domain ||
      (!cookie.hostOnly && hostname.endsWith(`.${domain}`))
    );
  };
  return {
    get: vi.fn(async (filter?: Electron.CookiesGetFilter) => {
      if (filter?.url && options.omitUrlFiltered) return [];
      return cookies.filter((cookie) => matchesUrl(cookie, filter?.url));
    }),
    set: vi.fn(async (cookie: Electron.CookiesSetDetails) => {
      const nextCookie: Electron.Cookie = {
        name: cookie.name!,
        value: cookie.value!,
        domain: new URL(cookie.url).hostname,
        hostOnly: true,
        path: cookie.path ?? "/",
        secure: cookie.secure ?? true,
        httpOnly: cookie.httpOnly ?? true,
        session: !cookie.expirationDate,
        sameSite: cookie.sameSite ?? "lax",
        ...(cookie.expirationDate
          ? { expirationDate: cookie.expirationDate }
          : {}),
      };
      const existingIndex = cookies.findIndex(
        (candidate) =>
          candidate.name === nextCookie.name &&
          candidate.domain === nextCookie.domain &&
          candidate.path === nextCookie.path,
      );
      if (existingIndex >= 0) cookies[existingIndex] = nextCookie;
      else cookies.push(nextCookie);
    }),
    remove: vi.fn(async (url: string, name: string) => {
      const index = cookies.findIndex(
        (cookie) => cookie.name === name && matchesUrl(cookie, url),
      );
      if (index >= 0) cookies.splice(index, 1);
    }),
  };
}

function appFixture(): DesktopIdentityApp {
  return {
    id: "mail",
    origin: "https://mail.agent-native.com",
    cookieNames: ["an_session_mail", "an_session"],
    cookieNamesToClear: [
      "an_session_mail",
      "an_session",
      "an_mail.session_token",
      "__Secure-an_mail.session_token",
    ],
    workspaceSso: true,
    session: {
      cookies: cookieStore(),
      fetch: vi.fn(async () => new Response(null, { status: 200 })),
    } as unknown as Electron.Session,
  };
}

function authorityFixture(): DesktopIdentityApp {
  return {
    ...appFixture(),
    id: "dispatch",
    origin: "https://dispatch.agent-native.com",
    cookieNames: ["an_session_dispatch", "an_session"],
    cookieNamesToClear: [
      "an_session_dispatch",
      "an_session",
      "an_dispatch.session_token",
      "__Secure-an_dispatch.session_token",
    ],
    identityAuthority: true,
  };
}

function authorizeUrl(
  authority: DesktopIdentityApp,
  target: DesktopIdentityApp,
): string {
  const result = new URL("/_agent-native/identity/authorize", authority.origin);
  result.searchParams.set("app", target.id);
  result.searchParams.set(
    "redirect_uri",
    new URL("/_agent-native/identity/callback", target.origin).toString(),
  );
  result.searchParams.set("state", "state_123");
  return result.toString();
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

// The broker only touches a session's cookies, fetch and storage clearing.
function fakeSession(
  cookies: ReturnType<typeof cookieStore>,
  extra: { clearStorageData?: () => Promise<void> } = {},
): Electron.Session {
  return {
    cookies,
    fetch: vi.fn(async () => sessionResponse("a@example.com")),
    ...extra,
  } as unknown as Electron.Session;
}

// Adopt a login from Mail with Calendar and Tasks still to synchronize. The
// next read of Calendar's cookie store can be held, to stand in for a store
// that answers late or never.
function adoptionRig(
  options: {
    calendarAlreadySynchronized?: boolean;
    // A valid session of the same account that differs from the adopted one.
    calendarSessionValue?: string;
  } = {},
) {
  const source = appFixture();
  source.session = fakeSession(
    cookieStore([
      sessionCookie("an_session_mail", source.origin, "shared-session"),
    ]),
  );
  const authority = authorityFixture();
  authority.session = fakeSession(cookieStore());
  const laterApp = (id: string, initial: Electron.Cookie[] = []) => {
    const cookies = cookieStore(initial);
    const app: DesktopIdentityApp = {
      ...appFixture(),
      id,
      origin: `https://${id}.agent-native.com`,
      cookieNames: [`an_session_${id}`, "an_session"],
      cookieNamesToClear: [`an_session_${id}`, "an_session"],
      session: fakeSession(cookies),
    };
    return { app, cookies };
  };
  const calendar = laterApp(
    "calendar",
    options.calendarAlreadySynchronized
      ? [
          sessionCookie(
            "an_session_calendar",
            "https://calendar.agent-native.com",
            "shared-session",
          ),
        ]
      : options.calendarSessionValue
        ? [
            sessionCookie(
              "an_session_calendar",
              "https://calendar.agent-native.com",
              options.calendarSessionValue,
            ),
          ]
        : [],
  );
  if (options.calendarAlreadySynchronized)
    calendar.app.alternateOrigins = ["https://beta.calendar.agent-native.com"];
  const tasks = laterApp("tasks");
  const apps = [source, authority, calendar.app, tasks.app];
  const identityCookies = cookieStore([
    sessionCookie("an_session_dispatch", authority.origin, "shared-session"),
  ]);
  const createWindow = vi.fn(() => {
    let didNavigate:
      | ((event: unknown, url: string, statusCode: number) => void)
      | null = null;
    return {
      webContents: {
        on: vi.fn((event: string, handler: typeof didNavigate) => {
          if (event === "did-navigate") didNavigate = handler;
        }),
        setWindowOpenHandler: vi.fn(),
      },
      loadURL: vi.fn(async (url: string) => {
        const target = apps.find(
          (app) => new URL(url).hostname === new URL(app.origin).hostname,
        );
        const cookieName = target?.cookieNames[0];
        if (target && cookieName) {
          await identityCookies.set({
            url: target.origin,
            name: cookieName,
            value: "shared-session",
            path: "/",
            httpOnly: true,
            secure: true,
            sameSite: "lax",
          });
        }
        queueMicrotask(() => didNavigate?.({}, url, 200));
      }),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn(),
    } as never;
  });
  const broker = new DesktopIdentityBroker({
    identitySession: fakeSession(identityCookies, {
      clearStorageData: vi.fn(async () => {}),
    }),
    isAvailable: vi.fn(async () => true),
    resolveLoginRedirect: vi.fn(async (loginUrl: string) => {
      const returnPath = new URL(loginUrl).searchParams.get("return") ?? "/";
      return new URL(returnPath, new URL(loginUrl).origin).toString();
    }),
    resolveApp: (id) => apps.find((app) => app.id === id) ?? null,
    listApps: () => apps,
    createWindow,
    reloadApp: vi.fn(),
    clearLocalBroker: vi.fn(),
  });
  const readCalendar = calendar.cookies.get.getMockImplementation();
  const held = new Map<number, () => Promise<Electron.Cookie[]>>();
  let calendarReads = 0;
  calendar.cookies.get.mockImplementation(async (filter) => {
    calendarReads += 1;
    return held.get(calendarReads)?.() ?? readCalendar?.(filter) ?? [];
  });
  const removeCalendar = calendar.cookies.remove.getMockImplementation();
  let removalGate: Promise<void> | null = null;
  calendar.cookies.remove.mockImplementation(async (url, name) => {
    await removalGate;
    return removeCalendar?.(url, name);
  });
  return {
    broker,
    source,
    authority,
    calendar,
    tasks,
    createWindow,
    // The nth read of Calendar's cookie store, counted from now, answers
    // with `answer` instead of the real store.
    holdCalendarRead(nth: number, answer: Promise<Electron.Cookie[]>) {
      held.set(calendarReads + nth, () => answer);
    },
    // The same, but the answer arrives `ms` after the read starts.
    delayCalendarRead(nth: number, ms: number, answer: Electron.Cookie[]) {
      held.set(
        calendarReads + nth,
        () => new Promise((resolve) => setTimeout(() => resolve(answer), ms)),
      );
    },
    // Calendar's cookie removals wait until the returned release is called.
    holdCalendarRemovals() {
      const gate = deferred<void>();
      removalGate = gate.promise;
      return { release: () => gate.resolve() };
    },
    adopt() {
      const outcome: { value?: boolean } = {};
      const done = broker
        .adoptAppSession(source.id)
        .then((value) => (outcome.value = value));
      return { outcome, done };
    },
  };
}

function sessionCookie(
  name: string,
  origin: string,
  value = "example-session-value",
): Electron.Cookie {
  return {
    name,
    value,
    domain: new URL(origin).hostname,
    hostOnly: true,
    path: "/",
    secure: true,
    httpOnly: true,
    session: true,
    sameSite: "lax",
  };
}

function sessionResponse(email = "steve@example.com"): Response {
  return new Response(JSON.stringify({ email }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

const rolloutAccount = { email: "alice@example.com", inRollout: true };
const excludedAccount = { email: "bob@example.com", inRollout: false };

function dispatchServer(
  accounts: Record<string, { email: string; inRollout: boolean }>,
) {
  return vi.fn(async (url: string, init?: RequestInit) => {
    const cookie = new Headers(init?.headers).get("Cookie") ?? "";
    const value = /(?:^|; )an_session_dispatch=([^;]+)/.exec(cookie)?.[1];
    const account = value ? accounts[value] : undefined;
    const path = new URL(url).pathname;
    if (path === "/_agent-native/identity/availability") {
      return Response.json({ available: account?.inRollout ?? true });
    }
    if (path === "/_agent-native/auth/session") {
      return account
        ? sessionResponse(account.email)
        : Response.json({ error: "Not authenticated" });
    }
    return new Response(null, { status: 404 });
  });
}

describe("Desktop identity navigation boundaries", () => {
  const app = appFixture();

  it("accepts completion only for the exact origin, path, and nonce", () => {
    const nonce = "nonce_12345678901234567890123456789012";
    expect(
      isDesktopIdentityCompletion(
        `https://mail.agent-native.com${DESKTOP_IDENTITY_COMPLETE_PATH}?nonce=${nonce}`,
        app,
        nonce,
      ),
    ).toBe(true);
    expect(
      isDesktopIdentityCompletion(
        `https://calendar.agent-native.com${DESKTOP_IDENTITY_COMPLETE_PATH}?nonce=${nonce}`,
        app,
        nonce,
      ),
    ).toBe(false);
    expect(
      isDesktopIdentityCompletion(
        `https://mail.agent-native.com${DESKTOP_IDENTITY_COMPLETE_PATH}?nonce=stale`,
        app,
        nonce,
      ),
    ).toBe(false);
  });

  it("accepts authorize redirects only for the exact authority and callback", () => {
    const app = appFixture();
    const authority = authorityFixture();
    expect(
      isDesktopIdentityAuthorizeNavigation(
        authorizeUrl(authority, app),
        authority,
        app,
      ),
    ).toBe(true);
    expect(
      isDesktopIdentityAuthorizeNavigation(
        authorizeUrl(authority, { ...app, id: "calendar" }),
        authority,
        app,
      ),
    ).toBe(false);
    const hostile = new URL(authorizeUrl(authority, app));
    hostile.searchParams.set(
      "redirect_uri",
      "https://evil.example/_agent-native/identity/callback",
    );
    expect(
      isDesktopIdentityAuthorizeNavigation(hostile.toString(), authority, app),
    ).toBe(false);
  });

  it("recognizes workspace logout only on the canonical app origin", () => {
    expect(
      isDesktopWorkspaceLogoutRequest(
        "https://mail.agent-native.com/_agent-native/auth/logout",
        app,
      ),
    ).toBe(true);
    expect(
      isDesktopWorkspaceLogoutRequest(
        "https://evil.example/_agent-native/auth/logout",
        app,
      ),
    ).toBe(false);
    expect(
      desktopWorkspaceLogoutPath(
        "https://mail.agent-native.com/_agent-native/auth/logout-all",
        app,
      ),
    ).toBe("/_agent-native/auth/logout-all");
  });

  it("includes disabled or dev canonical apps only in cleanup inventory", () => {
    for (const id of ["mail", "dispatch"]) {
      const configured = { id, enabled: false, mode: "prod" };
      expect(isDesktopIdentityConfiguredAppEligible(configured)).toBe(false);
      expect(
        isDesktopIdentityConfiguredAppEligible(configured, {
          forCleanup: true,
        }),
      ).toBe(true);
    }
    expect(
      isDesktopIdentityConfiguredAppEligible(
        { enabled: false, mode: "dev" },
        { forCleanup: true },
      ),
    ).toBe(true);
  });

  it("requires explicit opt-in and production HTTPS for custom app SSO", () => {
    const custom = {
      id: "custom-workspace-app",
      enabled: true,
      mode: "prod",
      isBuiltIn: false,
    };

    expect(isDesktopIdentityAppConfigEligible(custom)).toBe(false);
    expect(
      isDesktopIdentityAppConfigEligible({ ...custom, workspaceSso: true }),
    ).toBe(true);
    expect(
      isDesktopIdentityAppConfigEligible({
        ...custom,
        workspaceSso: true,
        mode: "dev",
      }),
    ).toBe(false);
    expect(
      isDesktopIdentityAppConfigEligible({
        ...custom,
        workspaceSso: true,
        enabled: false,
      }),
    ).toBe(false);
    expect(
      isDesktopIdentityAppConfigEligible(custom, { canonical: true }),
    ).toBe(true);
    expect(
      isDesktopIdentityAppConfigEligible(
        { id: "dispatch", enabled: false, mode: "prod" },
        { allowDisabled: true, canonical: true },
      ),
    ).toBe(true);
    expect(isDesktopIdentityOriginEligible("https://custom.example")).toBe(
      true,
    );
    expect(isDesktopIdentityOriginEligible("http://custom.example")).toBe(
      false,
    );
    expect(isDesktopIdentityOriginEligible("https://custom.example/path")).toBe(
      false,
    );
  });

  it("only starts the automatic ceremony for a signed-out authority", () => {
    const authority = authorityFixture();

    expect(
      shouldStartDesktopIdentitySignIn("sign-in-required", authority),
    ).toBe(true);
    expect(shouldStartDesktopIdentitySignIn("signed-in", authority)).toBe(
      false,
    );
    expect(shouldStartDesktopIdentitySignIn("failed", authority)).toBe(false);
    expect(shouldStartDesktopIdentitySignIn("sign-in-required", null)).toBe(
      false,
    );
  });
});

describe("DesktopIdentityBroker", () => {
  it("authenticates from the parent surface and fans the session out", async () => {
    const authority = authorityFixture();
    const authorityCookies = cookieStore();
    authority.session = {
      cookies: authorityCookies,
      fetch: vi.fn(async () => sessionResponse()),
    } as unknown as Electron.Session;
    const identityCookies = cookieStore();
    const identityFetch = vi.fn(async (url: string) => {
      if (url.endsWith("/_agent-native/auth/login")) {
        await identityCookies.set({
          url: authority.origin,
          name: "an_session_dispatch",
          value: "new-session",
        });
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ email: "steve@example.com" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    const createWindow = vi.fn(() => {
      let didNavigate:
        | ((event: unknown, url: string, statusCode: number) => void)
        | undefined;
      const webContents = {
        on: vi.fn((event: string, handler: typeof didNavigate) => {
          if (event === "did-navigate") didNavigate = handler;
        }),
        setWindowOpenHandler: vi.fn(),
      };
      return {
        webContents,
        loadURL: vi.fn(async (url: string) => {
          const returnPath = new URL(url).searchParams.get("return");
          queueMicrotask(() =>
            didNavigate?.(
              {},
              new URL(returnPath!, new URL(url).origin).toString(),
              200,
            ),
          );
        }),
        isDestroyed: vi.fn(() => false),
        close: vi.fn(),
        on: vi.fn(),
      } as never;
    });
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveApp: (id) => (id === authority.id ? authority : null),
      listApps: () => [authority],
      createWindow,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await expect(
      broker.authenticateWithPassword({
        mode: "sign-in",
        email: "steve@example.com",
        password: "not-logged-or-stored",
      }),
    ).resolves.toEqual({ ok: true, email: "steve@example.com" });

    expect(identityFetch).toHaveBeenCalledWith(
      `${authority.origin}/_agent-native/auth/login`,
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({
          email: "steve@example.com",
          password: "not-logged-or-stored",
        }),
      }),
    );
    expect(authorityCookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_dispatch",
        value: "new-session",
      }),
    );
    expect(broker.getStatus()).toBe("signed-in");
    expect(createWindow).toHaveBeenCalledOnce();
  });

  it("starts email verification recovery after an unverified signup", async () => {
    const authority = authorityFixture();
    const externalAuthentication = deferred<boolean>();
    const identityFetch = vi.fn(async (url: string) => {
      if (url.endsWith("/_agent-native/auth/register")) {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.endsWith("/_agent-native/auth/login")) {
        return new Response(JSON.stringify({ error: "Email not verified" }), {
          status: 403,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.endsWith("/_agent-native/auth/magic-link")) {
        return new Response(
          JSON.stringify({ flowId: "flow_123", verifier: "verifier_123" }),
          {
            status: 200,
            headers: { "content-type": "application/json" },
          },
        );
      }
      throw new Error(`Unexpected identity request: ${url}`);
    });
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === authority.id ? authority : null),
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });
    const finishExternalAuthentication = vi
      .spyOn(
        broker as unknown as {
          finishExternalAuthentication: (...args: never[]) => Promise<boolean>;
        },
        "finishExternalAuthentication",
      )
      .mockReturnValue(externalAuthentication.promise);

    await expect(
      broker.authenticateWithPassword({
        mode: "sign-up",
        email: "steve@example.com",
        password: "not-logged-or-stored",
      }),
    ).resolves.toEqual({
      ok: false,
      error: "Account created. Check your email to verify it, then sign in.",
    });

    expect(identityFetch).toHaveBeenCalledTimes(3);
    expect(identityFetch).toHaveBeenNthCalledWith(
      3,
      `${authority.origin}/_agent-native/auth/magic-link`,
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify({
          email: "steve@example.com",
          callbackURL: "/_agent-native/auth/magic-link/desktop-callback",
        }),
      }),
    );
    expect(finishExternalAuthentication).toHaveBeenCalledWith(
      authority,
      "flow_123",
      "verifier_123",
      expect.any(Number),
    );
    expect(broker.getStatus()).toBe("signing-in");

    externalAuthentication.resolve(true);
    await externalAuthentication.promise;
  });

  it("does not use email verification recovery for other signup 403s", async () => {
    const authority = authorityFixture();
    const identityFetch = vi.fn(async (url: string) => {
      if (url.endsWith("/_agent-native/auth/register")) {
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.endsWith("/_agent-native/auth/login")) {
        return new Response(
          JSON.stringify({ error: "Google sign-in is required." }),
          {
            status: 403,
            headers: { "content-type": "application/json" },
          },
        );
      }
      throw new Error(`Unexpected identity request: ${url}`);
    });
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === authority.id ? authority : null),
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await expect(
      broker.authenticateWithPassword({
        mode: "sign-up",
        email: "steve@example.com",
        password: "not-logged-or-stored",
      }),
    ).resolves.toEqual({ ok: false, error: "Google sign-in is required." });
    expect(identityFetch).toHaveBeenCalledTimes(2);
  });

  it("times out while reading a stalled magic-link response body", async () => {
    vi.useFakeTimers();
    try {
      const authority = authorityFixture();
      const response = {
        ok: true,
        json: vi.fn(() => new Promise<never>(() => {})),
      } as unknown as Response;
      const identityFetch = vi.fn(async () => response);
      const broker = new DesktopIdentityBroker({
        identitySession: {
          cookies: cookieStore(),
          fetch: identityFetch,
          clearStorageData: vi.fn(async () => {}),
        } as unknown as Electron.Session,
        resolveApp: (id) => (id === authority.id ? authority : null),
        createWindow: vi.fn() as never,
        reloadApp: vi.fn(),
        clearLocalBroker: vi.fn(),
      });

      const request = broker.requestMagicLink({ email: "steve@example.com" });
      await vi.advanceTimersByTimeAsync(0);
      expect(identityFetch).toHaveBeenCalledOnce();

      await vi.advanceTimersByTimeAsync(20_000);

      await expect(request).resolves.toEqual({
        ok: false,
        error:
          "The identity service did not respond in time. Please try again.",
      });
      expect(broker.getStatus()).toBe("failed");
    } finally {
      vi.useRealTimers();
    }
  });

  it("adopts a normal Dispatch login into the isolated identity session", async () => {
    const authority = authorityFixture();
    const authorityCookies = cookieStore(
      [
        sessionCookie(
          "an_session_dispatch",
          authority.origin,
          "dispatch-session",
        ),
      ],
      { omitUrlFiltered: true },
    );
    authority.session = {
      cookies: authorityCookies,
      fetch: vi.fn(async () => sessionResponse()),
    } as unknown as Electron.Session;
    const identityCookies = cookieStore([], { omitUrlFiltered: true });
    const identityFetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ email: "steve@example.com" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    const createWindow = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveApp: (id) => (id === authority.id ? authority : null),
      listApps: () => [authority],
      createWindow: createWindow as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await expect(broker.adoptAppSession(authority.id)).resolves.toBe(true);

    expect(identityFetch).toHaveBeenCalledWith(
      `${authority.origin}/_agent-native/auth/session`,
      expect.objectContaining({ credentials: "include" }),
    );
    expect(identityCookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_dispatch",
        value: "dispatch-session",
      }),
    );
    expect(identityCookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session",
        value: "dispatch-session",
      }),
    );
    expect(createWindow).not.toHaveBeenCalled();
    expect(broker.getStatus()).toBe("signed-in");
  });

  it("rejects adopting a different account over the active identity session", async () => {
    const source = appFixture();
    source.session = {
      cookies: cookieStore([
        sessionCookie("an_session_mail", source.origin, "bob-session"),
      ]),
      fetch: vi.fn(async () => sessionResponse("bob@example.com")),
    } as unknown as Electron.Session;
    const authority = authorityFixture();
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "alice-session"),
    ]);
    const identityFetch = vi.fn(async () =>
      sessionResponse("alice@example.com"),
    );
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) =>
        id === source.id ? source : id === authority.id ? authority : null,
      listApps: () => [source, authority],
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await expect(broker.adoptAppSession(source.id)).resolves.toBe(false);
    expect(await identityCookies.get({ url: authority.origin })).toEqual([
      expect.objectContaining({
        name: "an_session_dispatch",
        value: "alice-session",
      }),
    ]);
    expect(broker.getStatus()).toBe("idle");
  });

  it("does not promote a child app session into an empty Dispatch authority", async () => {
    const source = appFixture();
    source.session = {
      cookies: cookieStore([
        sessionCookie("an_session_mail", source.origin, "shared-session"),
      ]),
      fetch: vi.fn(async () => sessionResponse()),
    } as unknown as Electron.Session;
    const authority = authorityFixture();
    authority.session = {
      cookies: cookieStore([
        sessionCookie(
          "an_session_dispatch",
          authority.origin,
          "shared-session",
        ),
      ]),
      fetch: vi.fn(async () => sessionResponse()),
    } as unknown as Electron.Session;
    const identityCookies = cookieStore();
    const identityFetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ email: "steve@example.com" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveApp: (id) =>
        id === source.id ? source : id === authority.id ? authority : null,
      listApps: () => [source, authority],
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await expect(broker.adoptAppSession(source.id)).resolves.toBe(false);

    expect(identityFetch).not.toHaveBeenCalled();
    expect(identityCookies.set).not.toHaveBeenCalled();
    expect(broker.getStatus()).toBe("idle");
  });

  it("fans a verified parent login out to built-in and opted-in workspace apps", async () => {
    const source = authorityFixture();
    source.session = {
      cookies: cookieStore([
        sessionCookie("an_session_dispatch", source.origin, "shared-session"),
      ]),
      fetch: vi.fn(async () => sessionResponse()),
    } as unknown as Electron.Session;
    const authority = source;
    const calendar = {
      ...appFixture(),
      id: "calendar",
      origin: "https://calendar.agent-native.com",
      cookieNames: ["an_session_calendar", "an_session"],
      cookieNamesToClear: ["an_session_calendar", "an_session"],
    };
    calendar.session = {
      cookies: cookieStore([
        sessionCookie(
          "an_session_calendar",
          calendar.origin,
          "previous-session",
        ),
      ]),
      fetch: vi.fn(async () => sessionResponse()),
    } as unknown as Electron.Session;
    const custom = {
      ...appFixture(),
      id: "custom-workspace-app",
      origin: "https://custom.example",
      cookieNames: ["an_session_custom_workspace_app", "an_session"],
      cookieNamesToClear: ["an_session_custom_workspace_app", "an_session"],
    };
    const untrusted = {
      ...appFixture(),
      id: "untrusted-workspace-app",
      origin: "https://untrusted.example",
      workspaceSso: false,
    };
    const identityCookies = cookieStore();
    const identityFetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ email: "steve@example.com" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    const windows: Array<{
      webContents: {
        on: ReturnType<typeof vi.fn>;
        setWindowOpenHandler: ReturnType<typeof vi.fn>;
      };
      loadURL: ReturnType<typeof vi.fn>;
      isDestroyed: ReturnType<typeof vi.fn>;
      close: ReturnType<typeof vi.fn>;
      on: ReturnType<typeof vi.fn>;
    }> = [];
    const createWindow = vi.fn(() => {
      let didNavigate:
        | ((event: unknown, url: string, statusCode: number) => void)
        | null = null;
      const webContents = {
        on: vi.fn((event: string, handler: typeof didNavigate) => {
          if (event === "did-navigate") didNavigate = handler;
        }),
        setWindowOpenHandler: vi.fn(),
      };
      const identityWindow = {
        webContents,
        loadURL: vi.fn(async (url: string) => {
          const target = apps.find(
            (app) => new URL(url).hostname === new URL(app.origin).hostname,
          );
          if (target) {
            await identityCookies.set({
              url: target.origin,
              name: target.cookieNames[0],
              value: "shared-session",
              path: "/",
              httpOnly: true,
              secure: true,
              sameSite: "lax",
            });
          }
          queueMicrotask(() => didNavigate?.({}, url, 200));
        }),
        isDestroyed: vi.fn(() => false),
        close: vi.fn(),
        on: vi.fn(),
      };
      windows.push(identityWindow);
      return identityWindow as never;
    });
    const apps = [source, calendar, custom, untrusted];
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveLoginRedirect: vi.fn(async (loginUrl: string) => {
        const returnPath = new URL(loginUrl).searchParams.get("return")!;
        return new URL(returnPath, new URL(loginUrl).origin).toString();
      }),
      resolveApp: (id) => apps.find((app) => app.id === id) ?? null,
      listApps: () => apps,
      createWindow,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await expect(broker.adoptAppSession(source.id)).resolves.toBe(true);

    expect(createWindow).toHaveBeenCalledTimes(2);
    expect(windows).toHaveLength(2);
    expect(identityCookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_dispatch",
        value: "shared-session",
      }),
    );
    expect(calendar.session.cookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_calendar",
        value: "shared-session",
      }),
    );
    expect(custom.session.cookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_custom_workspace_app",
        value: "shared-session",
      }),
    );
    expect(untrusted.session.cookies.set).not.toHaveBeenCalled();
    expect(broker.getStatus()).toBe("signed-in");
  });

  it("keeps the verified email when a same-account adoption runs the legacy authority ceremony", async () => {
    const source = appFixture();
    source.session = {
      cookies: cookieStore([
        sessionCookie("an_session_mail", source.origin, "shared-session"),
      ]),
      fetch: vi.fn(async () => sessionResponse("a@example.com")),
    } as unknown as Electron.Session;
    const authority = authorityFixture();
    authority.session = {
      cookies: cookieStore(),
      fetch: vi.fn(async () => sessionResponse("a@example.com")),
    } as unknown as Electron.Session;
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "shared-session"),
    ]);
    const identityFetch = vi.fn(async () => sessionResponse("a@example.com"));
    const createWindow = vi.fn(() => {
      let didNavigate:
        | ((event: unknown, url: string, statusCode: number) => void)
        | null = null;
      return {
        webContents: {
          on: vi.fn((event: string, handler: typeof didNavigate) => {
            if (event === "did-navigate") didNavigate = handler;
          }),
          setWindowOpenHandler: vi.fn(),
        },
        loadURL: vi.fn(async (url: string) => {
          queueMicrotask(() => didNavigate?.({}, url, 200));
        }),
        isDestroyed: vi.fn(() => false),
        close: vi.fn(),
        on: vi.fn(),
      } as never;
    });
    const onOwnerChange = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveLoginRedirect: vi.fn(async (loginUrl: string) => {
        const returnPath = new URL(loginUrl).searchParams.get("return")!;
        return new URL(returnPath, new URL(loginUrl).origin).toString();
      }),
      resolveApp: (id) =>
        id === source.id ? source : id === authority.id ? authority : null,
      listApps: () => [source, authority],
      createWindow,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
      onOwnerChange,
    });

    await expect(broker.adoptAppSession(source.id)).resolves.toBe(true);

    expect(createWindow).toHaveBeenCalledTimes(1);
    expect(broker.getStatus()).toBe("signed-in");
    expect(broker.getVerifiedEmail()).toBe("a@example.com");
    const owners = onOwnerChange.mock.calls.map(([owner]) => owner);
    expect(owners).not.toContain(null);
    expect(owners.at(-1)).toBe("account:a@example.com");
  });

  it("lets an active adoption finish every app when a status read arrives during it", async () => {
    const source = appFixture();
    source.session = {
      cookies: cookieStore([
        sessionCookie("an_session_mail", source.origin, "shared-session"),
      ]),
      fetch: vi.fn(async () => sessionResponse("a@example.com")),
    } as unknown as Electron.Session;
    const authority = authorityFixture();
    authority.session = {
      cookies: cookieStore(),
      fetch: vi.fn(async () => sessionResponse("a@example.com")),
    } as unknown as Electron.Session;
    const laterApp = (id: string): DesktopIdentityApp => ({
      ...appFixture(),
      id,
      origin: `https://${id}.agent-native.com`,
      cookieNames: [`an_session_${id}`, "an_session"],
      cookieNamesToClear: [`an_session_${id}`, "an_session"],
      session: {
        cookies: cookieStore(),
        fetch: vi.fn(async () => sessionResponse("a@example.com")),
      } as unknown as Electron.Session,
    });
    const calendar = laterApp("calendar");
    const tasks = laterApp("tasks");
    const apps = [source, authority, calendar, tasks];
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "shared-session"),
    ]);
    const identityFetch = vi.fn(async () => sessionResponse("a@example.com"));
    const createWindow = vi.fn(() => {
      let didNavigate:
        | ((event: unknown, url: string, statusCode: number) => void)
        | null = null;
      return {
        webContents: {
          on: vi.fn((event: string, handler: typeof didNavigate) => {
            if (event === "did-navigate") didNavigate = handler;
          }),
          setWindowOpenHandler: vi.fn(),
        },
        loadURL: vi.fn(async (url: string) => {
          const target = apps.find(
            (app) => new URL(url).hostname === new URL(app.origin).hostname,
          );
          const cookieName = target?.cookieNames[0];
          if (target && cookieName) {
            await identityCookies.set({
              url: target.origin,
              name: cookieName,
              value: "shared-session",
              path: "/",
              httpOnly: true,
              secure: true,
              sameSite: "lax",
            });
          }
          queueMicrotask(() => didNavigate?.({}, url, 200));
        }),
        isDestroyed: vi.fn(() => false),
        close: vi.fn(),
        on: vi.fn(),
      } as never;
    });
    const calendarPreflight = deferred<void>();
    const calendarPreflightReached = deferred<void>();
    const onOwnerChange = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveLoginRedirect: vi.fn(async (loginUrl: string) => {
        if (new URL(loginUrl).hostname === new URL(calendar.origin).hostname) {
          calendarPreflightReached.resolve();
          await calendarPreflight.promise;
        }
        const returnPath = new URL(loginUrl).searchParams.get("return")!;
        return new URL(returnPath, new URL(loginUrl).origin).toString();
      }),
      resolveApp: (id) => apps.find((app) => app.id === id) ?? null,
      listApps: () => apps,
      createWindow,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
      onOwnerChange,
    });

    const adoption = broker.adoptAppSession(source.id);
    await calendarPreflightReached.promise;
    const generation = Reflect.get(broker, "ceremonyGeneration");
    expect(broker.getStatus()).toBe("signing-in");

    await broker.refreshStatus(authority);

    expect(Reflect.get(broker, "ceremonyGeneration")).toBe(generation);
    expect(broker.getStatus()).toBe("signing-in");

    calendarPreflight.resolve();
    await expect(adoption).resolves.toBe(true);

    expect(calendar.session.cookies.set).toHaveBeenCalledWith(
      expect.objectContaining({ name: "an_session_calendar" }),
    );
    expect(tasks.session.cookies.set).toHaveBeenCalledWith(
      expect.objectContaining({ name: "an_session_tasks" }),
    );
    expect(broker.getStatus()).toBe("signed-in");
    expect(broker.getVerifiedEmail()).toBe("a@example.com");
    const owners = onOwnerChange.mock.calls.map(([owner]) => owner);
    expect(owners).not.toContain(null);
    expect(owners.at(-1)).toBe("account:a@example.com");
  });

  describe("an adoption step whose cookie reads stall", () => {
    const deadlineMs = 30_000;
    const never = () => new Promise<Electron.Cookie[]>(() => {});
    const syncedWith = (app: {
      app: { id: string };
      cookies: { set: unknown };
    }) =>
      expect(app.cookies.set).toHaveBeenCalledWith(
        expect.objectContaining({ name: `an_session_${app.app.id}` }),
      );
    const withTimers = async (body: () => Promise<void>) => {
      vi.useFakeTimers();
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        await body();
      } finally {
        warn.mockRestore();
        vi.useRealTimers();
      }
    };
    const failureWarning = [
      "[desktop identity] automatic app session sync had failures",
      { appIds: ["calendar"] },
    ];

    it.each([
      ["the first read", 1, false],
      ["the read that matches the adopted session", 2, false],
      ["the alternate cookie synchronization read", 3, true],
    ])(
      "ends adoption and recovers the status when %s never settles",
      async (_name, nth, alreadySynchronized) => {
        await withTimers(async () => {
          const rig = adoptionRig({
            calendarAlreadySynchronized: alreadySynchronized,
          });
          rig.holdCalendarRead(nth, never());
          const { outcome, done } = rig.adopt();
          await vi.advanceTimersByTimeAsync(deadlineMs - 1);
          expect(outcome.value).toBeUndefined();
          expect(rig.broker.getStatus()).toBe("signing-in");
          await vi.advanceTimersByTimeAsync(1);
          expect(outcome.value).toBe(true);
          await done;
          expect(rig.broker.getStatus()).toBe("signed-in");
          expect(
            Reflect.get(rig.broker, "sessionAdoptionOperation"),
          ).toBeNull();
          if (!alreadySynchronized)
            expect(rig.calendar.cookies.set).not.toHaveBeenCalled();
          // The hung step did not hold the queue: Tasks still synchronized.
          syncedWith(rig.tasks);
          expect(console.warn).toHaveBeenCalledWith(...failureWarning);
        });
      },
    );

    it("synchronizes the app when a read settles just before the deadline", async () => {
      await withTimers(async () => {
        const rig = adoptionRig();
        const read = deferred<Electron.Cookie[]>();
        rig.holdCalendarRead(1, read.promise);
        const { outcome, done } = rig.adopt();
        await vi.advanceTimersByTimeAsync(deadlineMs - 1);
        read.resolve([]);
        await vi.advanceTimersByTimeAsync(deadlineMs);
        await done;
        expect(outcome.value).toBe(true);
        syncedWith(rig.calendar);
        syncedWith(rig.tasks);
        expect(console.warn).not.toHaveBeenCalledWith(...failureWarning);
      });
    });

    it.each([
      ["first", 1, false],
      ["alternate cookie synchronization", 3, true],
    ])(
      "changes nothing when the %s read answers after the deadline",
      async (_name, nth, alreadySynchronized) => {
        await withTimers(async () => {
          const rig = adoptionRig({
            calendarAlreadySynchronized: alreadySynchronized,
          });
          const read = deferred<Electron.Cookie[]>();
          rig.holdCalendarRead(nth, read.promise);
          const { outcome, done } = rig.adopt();
          await vi.advanceTimersByTimeAsync(deadlineMs);
          expect(outcome.value).toBe(true);
          await done;
          const windows = rig.createWindow.mock.calls.length;
          const writes = rig.calendar.cookies.set.mock.calls.length;
          const removals = rig.calendar.cookies.remove.mock.calls.length;
          // Late answers that would each trigger a change if acted on: a
          // matching cookie (alternate sync) or a stale one (clear).
          read.resolve([
            sessionCookie(
              "an_session_calendar",
              rig.calendar.app.origin,
              alreadySynchronized ? "shared-session" : "stale-session",
            ),
          ]);
          await vi.advanceTimersByTimeAsync(deadlineMs);
          expect(rig.broker.getStatus()).toBe("signed-in");
          expect(rig.createWindow.mock.calls.length).toBe(windows);
          expect(rig.calendar.cookies.set.mock.calls.length).toBe(writes);
          expect(rig.calendar.cookies.remove.mock.calls.length).toBe(removals);
          expect(
            Reflect.get(rig.broker, "synchronizedAlternateSessionCookies"),
          ).toEqual(new Set());
        });
      },
    );

    describe("once the step starts clearing", () => {
      const cookie = (value: string) =>
        sessionCookie(
          "an_session_calendar",
          "https://calendar.agent-native.com",
          value,
        );

      it("finishes clear and replace even when the clear crosses the deadline", async () => {
        await withTimers(async () => {
          const rig = adoptionRig({ calendarSessionValue: "child-session" });
          // 9.9s + 19.9s of reads, then a clear that settles after 30s.
          rig.delayCalendarRead(1, 9_900, [cookie("child-session")]);
          rig.delayCalendarRead(2, 19_900, [cookie("child-session")]);
          const removals = rig.holdCalendarRemovals();
          const { outcome, done } = rig.adopt();
          await vi.advanceTimersByTimeAsync(29_800);
          expect(rig.calendar.cookies.remove).toHaveBeenCalled();
          await vi.advanceTimersByTimeAsync(300);
          // Past the 30s deadline, but the step is mid-clear and still owns
          // the operation.
          expect(outcome.value).toBeUndefined();
          expect(rig.calendar.cookies.set).not.toHaveBeenCalled();
          removals.release();
          await vi.advanceTimersByTimeAsync(0);
          await done;
          expect(outcome.value).toBe(true);
          expect(rig.calendar.cookies.set).toHaveBeenCalledWith(
            expect.objectContaining({
              name: "an_session_calendar",
              value: "shared-session",
            }),
          );
          expect(rig.broker.getStatus()).toBe("signed-in");
          expect(console.warn).not.toHaveBeenCalledWith(...failureWarning);
        });
      });

      it("finishes copying to the alternate origins when their clear crosses the deadline", async () => {
        await withTimers(async () => {
          const rig = adoptionRig({ calendarAlreadySynchronized: true });
          rig.delayCalendarRead(1, 9_900, [cookie("shared-session")]);
          rig.delayCalendarRead(2, 19_900, [cookie("shared-session")]);
          const removals = rig.holdCalendarRemovals();
          const { outcome, done } = rig.adopt();
          await vi.advanceTimersByTimeAsync(30_100);
          expect(rig.calendar.cookies.remove).toHaveBeenCalled();
          expect(outcome.value).toBeUndefined();
          removals.release();
          await vi.advanceTimersByTimeAsync(0);
          await done;
          expect(outcome.value).toBe(true);
          expect(rig.calendar.cookies.set).toHaveBeenCalledWith(
            expect.objectContaining({
              url: "https://beta.calendar.agent-native.com",
              value: "shared-session",
            }),
          );
          expect(
            Reflect.get(rig.broker, "synchronizedAlternateSessionCookies"),
          ).toEqual(
            new Set(["calendar\u0000https://beta.calendar.agent-native.com"]),
          );
        });
      });
    });

    it("lets a newer adoption run once the stalled one expires, and keeps the old one from overwriting it", async () => {
      await withTimers(async () => {
        const rig = adoptionRig();
        const read = deferred<Electron.Cookie[]>();
        rig.holdCalendarRead(1, read.promise);
        const first = rig.adopt();
        await vi.advanceTimersByTimeAsync(deadlineMs / 2);
        rig.broker.setStatusForSetting("idle");
        await vi.advanceTimersByTimeAsync(deadlineMs / 2);
        expect(first.outcome.value).toBe(false);
        await first.done;
        expect(rig.broker.getStatus()).toBe("idle");
        expect(Reflect.get(rig.broker, "sessionAdoptionOperation")).toBeNull();

        const second = rig.adopt();
        await vi.advanceTimersByTimeAsync(0);
        await second.done;
        expect(second.outcome.value).toBe(true);
        expect(rig.broker.getStatus()).toBe("signed-in");
        syncedWith(rig.calendar);

        const windows = rig.createWindow.mock.calls.length;
        read.resolve([]);
        await vi.advanceTimersByTimeAsync(deadlineMs);
        expect(rig.broker.getStatus()).toBe("signed-in");
        expect(rig.createWindow.mock.calls.length).toBe(windows);
      });
    });
  });

  describe("a slow valid cookie read outside adoption", () => {
    const slowFirstRead = (cookies: ReturnType<typeof cookieStore>) => {
      const read = cookies.get.getMockImplementation();
      let slowed = false;
      cookies.get.mockImplementation(
        (filter) =>
          new Promise<Electron.Cookie[]>((resolve) => {
            const answer = read?.(filter) ?? Promise.resolve([]);
            if (slowed) {
              void answer.then(resolve);
              return;
            }
            slowed = true;
            setTimeout(() => void answer.then(resolve), 10_100);
          }),
      );
    };
    const matchingMail = () => {
      const authority = authorityFixture();
      const mail = appFixture();
      mail.cookieNames = [...mail.cookieNames, "an_embed_session"];
      mail.cookieNamesToClear = [
        ...mail.cookieNamesToClear,
        "an_embed_session",
      ];
      const mailCookies = cookieStore([
        sessionCookie(
          "an_embed_session",
          mail.origin,
          "workspace-embed-session",
        ),
      ]);
      mail.session = {
        cookies: mailCookies,
        fetch: vi.fn(async () => sessionResponse("owner@example.com")),
      } as unknown as Electron.Session;
      const statuses: string[] = [];
      const reloadApp = vi.fn();
      const broker = new DesktopIdentityBroker({
        identitySession: {
          cookies: cookieStore([
            sessionCookie(
              "an_session_dispatch",
              authority.origin,
              "desktop-session",
            ),
          ]),
          fetch: vi.fn(async () => sessionResponse("owner@example.com")),
          clearStorageData: vi.fn(async () => {}),
        } as unknown as Electron.Session,
        resolveApp: (id) =>
          id === authority.id ? authority : id === mail.id ? mail : null,
        listApps: () => [authority, mail],
        openExternal: vi.fn(async () => {}),
        reloadApp,
        clearLocalBroker: vi.fn(),
        createWindow: vi.fn() as never,
        onStatus: (status) => statuses.push(status),
      });
      broker.setStatusForSetting("signed-in");
      statuses.length = 0;
      slowFirstRead(mailCookies);
      return { broker, mail, statuses, mailCookies };
    };

    it("still succeeds in modern sign-in", async () => {
      vi.useFakeTimers();
      try {
        const rig = matchingMail();
        const outcome: { value?: boolean } = {};
        const done = rig.broker
          .ensureAppSession(rig.mail.id)
          .then((value) => (outcome.value = value));
        await vi.advanceTimersByTimeAsync(10_100);
        expect(outcome.value).toBe(true);
        await done;
        expect(rig.broker.getStatus()).toBe("signed-in");
        expect(rig.statuses).toEqual([]);
      } finally {
        vi.useRealTimers();
      }
    });

    it("still returns without adoption on a cookie change", async () => {
      vi.useFakeTimers();
      try {
        const rig = matchingMail();
        const outcome: { value?: boolean } = {};
        const done = rig.broker
          .adoptAppSession(rig.mail.id, { fromCookieChange: true })
          .then((value) => (outcome.value = value));
        await vi.advanceTimersByTimeAsync(10_100);
        expect(outcome.value).toBe(true);
        await done;
        expect(rig.broker.getStatus()).toBe("signed-in");
        expect(rig.statuses).not.toContain("signing-in");
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it("restores the previous identity session and revalidation timestamp when authority synchronization fails", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(0);
      const source = appFixture();
      source.session = {
        cookies: cookieStore([
          sessionCookie("an_session_mail", source.origin, "new-session"),
        ]),
        fetch: vi.fn(async () => sessionResponse()),
      } as unknown as Electron.Session;
      const authority = authorityFixture();
      const identityCookies = cookieStore([
        sessionCookie(
          "an_session_dispatch",
          authority.origin,
          "previous-session",
        ),
      ]);
      const identityFetch = vi.fn(
        async () =>
          new Response(JSON.stringify({ email: "steve@example.com" }), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
      );
      const reloadApp = vi.fn();
      const broker = new DesktopIdentityBroker({
        identitySession: {
          cookies: identityCookies,
          fetch: identityFetch,
          clearStorageData: vi.fn(async () => {}),
        } as unknown as Electron.Session,
        resolveLoginRedirect: vi.fn(async () => null),
        resolveApp: (id) =>
          id === source.id ? source : id === authority.id ? authority : null,
        listApps: () => [source, authority],
        createWindow: vi.fn() as never,
        reloadApp,
        clearLocalBroker: vi.fn(),
        statusRevalidationIntervalMs: 1_000,
      });
      broker.setStatusForSetting("signed-in");
      vi.setSystemTime(500);

      await expect(broker.adoptAppSession(source.id)).resolves.toBe(false);

      expect(await identityCookies.get()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: "an_session_dispatch",
            value: "previous-session",
          }),
        ]),
      );
      expect(reloadApp).toHaveBeenCalledWith(authority);
      expect(broker.getStatus()).toBe("signed-in");

      const fetchCallsAfterAdoption = identityFetch.mock.calls.length;
      vi.setSystemTime(1_100);
      await broker.refreshStatus(authority);
      expect(identityFetch).toHaveBeenCalledTimes(fetchCallsAfterAdoption + 1);
      expect(broker.getStatus()).toBe("signed-in");
    } finally {
      vi.useRealTimers();
    }
  });

  it("fails closed and restores an existing identity session for an invalid app cookie", async () => {
    const source = appFixture();
    source.session = {
      cookies: cookieStore([
        sessionCookie("an_session_mail", source.origin, "invalid-session"),
      ]),
      fetch: vi.fn(async () => new Response(null, { status: 200 })),
    } as unknown as Electron.Session;
    const authority = authorityFixture();
    const identityCookies = cookieStore([
      sessionCookie(
        "an_session_dispatch",
        authority.origin,
        "existing-session",
      ),
    ]);
    const identityFetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: "Not authenticated" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveApp: (id) =>
        id === source.id ? source : id === authority.id ? authority : null,
      listApps: () => [source, authority],
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await expect(broker.adoptAppSession(source.id)).resolves.toBe(false);

    const restored = await identityCookies.get();
    expect(restored).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "an_session_dispatch",
          value: "existing-session",
        }),
      ]),
    );
    expect(broker.getStatus()).toBe("idle");
  });

  it("refuses explicit workspace sign-in when the Dispatch authority is unavailable", async () => {
    const app = appFixture();
    const createWindow = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow: createWindow as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await expect(broker.signIn(app.id)).resolves.toBe(false);
    expect(createWindow).not.toHaveBeenCalled();
  });

  it("starts explicit workspace sign-in when anonymous availability is false", async () => {
    const app = appFixture();
    const authority = authorityFixture();
    let closedHandler: (() => void) | undefined;
    const identityWindow = {
      webContents: {
        on: vi.fn(),
        setWindowOpenHandler: vi.fn(),
      },
      loadURL: vi.fn(async () => {}),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(() => closedHandler?.()),
      on: vi.fn((event: string, handler: () => void) => {
        if (event === "closed") closedHandler = handler;
      }),
    };
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => false),
      resolveApp: (id) =>
        id === app.id ? app : id === authority.id ? authority : null,
      createWindow: vi.fn(() => identityWindow) as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const signIn = broker.signIn(app.id);
    await vi.waitFor(() => expect(identityWindow.loadURL).toHaveBeenCalled());
    closedHandler?.();
    await expect(signIn).resolves.toBe(false);
  });

  it("fails explicit sign-in if Dispatch disappears before the ceremony", async () => {
    const app = appFixture();
    const authority = authorityFixture();
    const reloadApp = vi.fn();
    let authorityReads = 0;
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveApp: (id) => {
        if (id === app.id) return app;
        if (id !== authority.id) return null;
        authorityReads += 1;
        return authorityReads === 1 ? authority : null;
      },
      createWindow: vi.fn() as never,
      reloadApp,
      clearLocalBroker: vi.fn(),
    });

    await broker.refreshStatus(authority);

    await expect(broker.signIn(app.id)).resolves.toBe(false);
    await vi.waitFor(() => expect(reloadApp).toHaveBeenCalledWith(app));
    expect(broker.getStatus()).toBe("idle");
  });

  it("shows the parent sign-in surface when rollout availability is off", async () => {
    const app = appFixture();
    const authority = authorityFixture();
    const createWindow = vi.fn();
    const resolveLoginRedirect = vi.fn();
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => false),
      resolveLoginRedirect,
      resolveApp: (id) =>
        id === app.id ? app : id === authority.id ? authority : null,
      createWindow: createWindow as never,
      reloadApp,
      clearLocalBroker: vi.fn(),
    });

    await broker.refreshStatus(authority);
    expect(createWindow).not.toHaveBeenCalled();
    expect(resolveLoginRedirect).not.toHaveBeenCalled();
    expect(reloadApp).not.toHaveBeenCalled();
    expect(broker.getStatus()).toBe("sign-in-required");
  });

  it.each([
    {
      name: "leaves workspace sign-in off for a signed-in account outside the rollout",
      probe: async () => false,
      status: "idle",
    },
    {
      name: "keeps a signed-in account fail-closed when the rollout probe cannot be read",
      probe: async (): Promise<boolean> => {
        throw new Error("availability unreachable");
      },
      status: "signed-in",
    },
  ])("$name", async ({ probe, status }) => {
    const authority = authorityFixture();
    const mail = appFixture();
    const identityFetch = vi.fn(async () => sessionResponse());
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore([
          sessionCookie("an_session_dispatch", authority.origin),
        ]),
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(probe),
      resolveApp: (id) =>
        id === authority.id ? authority : id === mail.id ? mail : null,
      listApps: () => [authority, mail],
      openExternal: vi.fn(async () => {}),
      createWindow: vi.fn() as never,
      reloadApp,
      clearLocalBroker: vi.fn(),
    });

    await broker.refreshStatus(authority);

    expect(broker.getStatus()).toBe(status);
    expect(broker.isAvailable()).toBe(false);
    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(false);
    expect(identityFetch).toHaveBeenCalledTimes(1);
    expect(reloadApp).not.toHaveBeenCalled();
  });

  it("checks the rollout before settling a stale sign-in", async () => {
    const authority = authorityFixture();
    const isAvailable = vi.fn(async () => false);
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore([
          sessionCookie("an_session_dispatch", authority.origin),
        ]),
        fetch: vi.fn(async () => sessionResponse()),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable,
      resolveApp: (id) => (id === authority.id ? authority : null),
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });
    broker.setStatusForSetting("signing-in");

    await broker.refreshStatus(authority);

    expect(isAvailable).toHaveBeenCalledOnce();
    expect(broker.getStatus()).toBe("idle");
    expect(broker.isAvailable()).toBe(false);
  });

  it.each([
    {
      isolated: rolloutAccount,
      pane: excludedAccount,
      staleSignIn: false,
      status: "signed-in",
    },
    {
      isolated: excludedAccount,
      pane: rolloutAccount,
      staleSignIn: false,
      status: "idle",
    },
    {
      isolated: rolloutAccount,
      pane: excludedAccount,
      staleSignIn: true,
      status: "signed-in",
    },
    {
      isolated: excludedAccount,
      pane: rolloutAccount,
      staleSignIn: true,
      status: "idle",
    },
  ])(
    "settles $isolated.email as $status while the Dispatch pane holds $pane.email (stale sign-in: $staleSignIn)",
    async ({ isolated, pane, staleSignIn, status }) => {
      const server = dispatchServer({
        "isolated-session": isolated,
        "pane-session": pane,
      });
      const authority = authorityFixture();
      authority.session = {
        cookies: cookieStore([
          sessionCookie(
            "an_session_dispatch",
            authority.origin,
            "pane-session",
          ),
        ]),
        fetch: server,
      } as unknown as Electron.Session;
      const broker = new DesktopIdentityBroker({
        identitySession: {
          cookies: cookieStore([
            sessionCookie(
              "an_session_dispatch",
              authority.origin,
              "isolated-session",
            ),
          ]),
          fetch: server,
          clearStorageData: vi.fn(async () => {}),
        } as unknown as Electron.Session,
        isAvailable: fetchDesktopIdentityAvailability,
        resolveApp: (id) => (id === authority.id ? authority : null),
        createWindow: vi.fn() as never,
        reloadApp: vi.fn(),
        clearLocalBroker: vi.fn(),
      });
      if (staleSignIn) broker.setStatusForSetting("signing-in");

      await broker.refreshStatus(authority);

      expect(broker.getStatus()).toBe(status);
      expect(broker.isAvailable()).toBe(isolated.inRollout);
    },
  );

  it.each([
    { account: rolloutAccount, adopted: true, status: "signed-in" },
    { account: excludedAccount, adopted: false, status: "idle" },
  ])(
    "decides adoption from the Dispatch pane by $account.email's rollout",
    async ({ account, adopted, status }) => {
      const server = dispatchServer({ "pane-session": account });
      const authority = authorityFixture();
      authority.session = {
        cookies: cookieStore([
          sessionCookie(
            "an_session_dispatch",
            authority.origin,
            "pane-session",
          ),
        ]),
        fetch: server,
      } as unknown as Electron.Session;
      const identityCookies = cookieStore();
      const broker = new DesktopIdentityBroker({
        identitySession: {
          cookies: identityCookies,
          fetch: server,
          clearStorageData: vi.fn(async () => {}),
        } as unknown as Electron.Session,
        isAvailable: fetchDesktopIdentityAvailability,
        resolveApp: (id) => (id === authority.id ? authority : null),
        listApps: () => [authority],
        createWindow: vi.fn() as never,
        reloadApp: vi.fn(),
        clearLocalBroker: vi.fn(),
      });

      await expect(broker.adoptAppSession(authority.id)).resolves.toBe(adopted);

      expect(broker.getStatus()).toBe(status);
      expect(broker.isAvailable()).toBe(account.inRollout);
      expect(identityCookies.set.mock.calls.length > 0).toBe(adopted);
    },
  );

  it("keeps the signed-in account available when the Dispatch pane offers an excluded one", async () => {
    const server = dispatchServer({
      "isolated-session": rolloutAccount,
      "pane-session": excludedAccount,
    });
    const authority = authorityFixture();
    authority.session = {
      cookies: cookieStore([
        sessionCookie("an_session_dispatch", authority.origin, "pane-session"),
      ]),
      fetch: server,
    } as unknown as Electron.Session;
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore([
          sessionCookie(
            "an_session_dispatch",
            authority.origin,
            "isolated-session",
          ),
        ]),
        fetch: server,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: fetchDesktopIdentityAvailability,
      resolveApp: (id) => (id === authority.id ? authority : null),
      listApps: () => [authority],
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });
    await broker.refreshStatus(authority);
    expect(broker.getStatus()).toBe("signed-in");

    await expect(broker.adoptAppSession(authority.id)).resolves.toBe(false);

    expect(broker.getStatus()).toBe("signed-in");
    expect(broker.isAvailable()).toBe(true);
  });

  it("announces a status only when it actually changes", async () => {
    const authority = authorityFixture();
    const onStatus = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore([
          sessionCookie("an_session_dispatch", authority.origin),
        ]),
        fetch: vi.fn(async () => sessionResponse()),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === authority.id ? authority : null),
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
      statusRevalidationIntervalMs: 0,
      onStatus,
    });

    await broker.refreshStatus(authority);
    await broker.refreshStatus(authority);
    await broker.refreshStatus(authority);

    expect(broker.getStatus()).toBe("signed-in");
    expect(onStatus).toHaveBeenCalledTimes(1);
    expect(onStatus).toHaveBeenCalledWith("signed-in");
  });

  function ownerBroker(
    authority: DesktopIdentityApp,
    identityFetch: ReturnType<typeof vi.fn>,
    onOwnerChange: (owner: string | null) => void,
  ) {
    return new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore([
          sessionCookie("an_session_dispatch", authority.origin),
        ]),
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === authority.id ? authority : null),
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
      statusRevalidationIntervalMs: 0,
      onOwnerChange,
    });
  }

  it("announces an owner change when only the verified email changes", async () => {
    const authority = authorityFixture();
    const onOwnerChange = vi.fn();
    const broker = ownerBroker(
      authority,
      vi
        .fn()
        .mockResolvedValueOnce(sessionResponse("a@example.com"))
        .mockResolvedValueOnce(sessionResponse("b@example.com")),
      onOwnerChange,
    );

    await broker.refreshStatus(authority);
    expect(onOwnerChange).toHaveBeenCalledTimes(1);
    expect(onOwnerChange).toHaveBeenLastCalledWith("account:a@example.com");

    await broker.refreshStatus(authority);
    expect(broker.getStatus()).toBe("signed-in");
    expect(onOwnerChange).toHaveBeenCalledTimes(2);
    expect(onOwnerChange).toHaveBeenLastCalledWith("account:b@example.com");
  });

  it("restores the verified email with the signed-in status when a re-verification fails", async () => {
    const authority = authorityFixture();
    const source = appFixture();
    source.session = {
      cookies: cookieStore([
        sessionCookie("an_session_mail", source.origin, "a-second-session"),
      ]),
      fetch: vi.fn(async () => sessionResponse("a@example.com")),
    } as unknown as Electron.Session;
    const onOwnerChange = vi.fn();
    const identityFetch = vi
      .fn()
      .mockResolvedValueOnce(sessionResponse("a@example.com"))
      .mockResolvedValueOnce(sessionResponse("a@example.com"))
      .mockResolvedValueOnce(new Response(null, { status: 500 }));
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore([
          sessionCookie("an_session_dispatch", authority.origin),
        ]),
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) =>
        id === source.id ? source : id === authority.id ? authority : null,
      listApps: () => [source, authority],
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
      statusRevalidationIntervalMs: 0,
      onOwnerChange,
    });

    await broker.refreshStatus(authority);
    await expect(broker.adoptAppSession(source.id)).resolves.toBe(false);

    expect(broker.getStatus()).toBe("signed-in");
    expect(broker.getVerifiedEmail()).toBe("a@example.com");
    expect(onOwnerChange.mock.calls.map(([owner]) => owner)).toEqual([
      "account:a@example.com",
      "no-account",
      "account:a@example.com",
    ]);
  });

  it("announces no owner change when the same email is verified again", async () => {
    const authority = authorityFixture();
    const onOwnerChange = vi.fn();
    const broker = ownerBroker(
      authority,
      vi.fn(async () => sessionResponse("a@example.com")),
      onOwnerChange,
    );

    await broker.refreshStatus(authority);
    await broker.refreshStatus(authority);
    await broker.refreshStatus(authority);

    expect(onOwnerChange).toHaveBeenCalledTimes(1);
  });

  it("announces no owner change when the first note keeps the start owner", async () => {
    const authority = authorityFixture();
    const onOwnerChange = vi.fn();
    const broker = ownerBroker(
      authority,
      vi.fn(async () => new Response(null, { status: 401 })),
      onOwnerChange,
    );

    await broker.refreshStatus(authority);

    expect(broker.getStatus()).toBe("sign-in-required");
    expect(onOwnerChange).not.toHaveBeenCalled();
  });

  it("preserves a verified session across a transient status refresh failure", async () => {
    const authority = authorityFixture();
    const identityFetch = vi
      .fn()
      .mockResolvedValueOnce(sessionResponse())
      .mockRejectedValueOnce(new Error("temporary network failure"));
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore([
          sessionCookie("an_session_dispatch", authority.origin),
        ]),
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === authority.id ? authority : null),
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
      statusRevalidationIntervalMs: 0,
    });

    await broker.refreshStatus(authority);
    expect(broker.getStatus()).toBe("signed-in");

    await broker.refreshStatus(authority);
    expect(broker.getStatus()).toBe("signed-in");
    expect(identityFetch).toHaveBeenCalledTimes(2);
  });

  it("bounds retries after a transient status refresh failure", async () => {
    const now = vi.spyOn(Date, "now");
    let currentTime = 1_000_000;
    now.mockImplementation(() => currentTime);
    try {
      const authority = authorityFixture();
      const identityFetch = vi
        .fn()
        .mockResolvedValueOnce(sessionResponse())
        .mockRejectedValueOnce(new Error("temporary network failure"));
      const broker = new DesktopIdentityBroker({
        identitySession: {
          cookies: cookieStore([
            sessionCookie("an_session_dispatch", authority.origin),
          ]),
          fetch: identityFetch,
          clearStorageData: vi.fn(async () => {}),
        } as unknown as Electron.Session,
        resolveApp: (id) => (id === authority.id ? authority : null),
        createWindow: vi.fn() as never,
        reloadApp: vi.fn(),
        clearLocalBroker: vi.fn(),
        statusRevalidationIntervalMs: 1_000,
      });

      await broker.refreshStatus(authority);
      currentTime += 1_001;
      await broker.refreshStatus(authority);
      currentTime += 500;
      await broker.refreshStatus(authority);

      expect(broker.getStatus()).toBe("signed-in");
      expect(identityFetch).toHaveBeenCalledTimes(2);
    } finally {
      now.mockRestore();
    }
  });

  it("preserves a verified session through server and malformed responses", async () => {
    const authority = authorityFixture();
    for (const response of [
      new Response(null, { status: 500 }),
      new Response("{", {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    ]) {
      const identityFetch = vi
        .fn()
        .mockResolvedValueOnce(sessionResponse())
        .mockResolvedValueOnce(response);
      const broker = new DesktopIdentityBroker({
        identitySession: {
          cookies: cookieStore([
            sessionCookie("an_session_dispatch", authority.origin),
          ]),
          fetch: identityFetch,
          clearStorageData: vi.fn(async () => {}),
        } as unknown as Electron.Session,
        resolveApp: (id) => (id === authority.id ? authority : null),
        createWindow: vi.fn() as never,
        reloadApp: vi.fn(),
        clearLocalBroker: vi.fn(),
        statusRevalidationIntervalMs: 0,
      });

      await broker.refreshStatus(authority);
      await broker.refreshStatus(authority);
      expect(broker.getStatus()).toBe("signed-in");
    }
  });

  it("bounds a stalled identity session status request", async () => {
    vi.useFakeTimers();
    try {
      const authority = authorityFixture();
      const broker = new DesktopIdentityBroker({
        identitySession: {
          cookies: cookieStore([
            sessionCookie("an_session_dispatch", authority.origin),
          ]),
          fetch: vi.fn(() => new Promise<Response>(() => {})),
          clearStorageData: vi.fn(async () => {}),
        } as unknown as Electron.Session,
        resolveApp: (id) => (id === authority.id ? authority : null),
        createWindow: vi.fn() as never,
        reloadApp: vi.fn(),
        clearLocalBroker: vi.fn(),
        statusTimeoutMs: 100,
      });

      const refresh = broker.refreshStatus(authority);
      await vi.advanceTimersByTimeAsync(100);
      await refresh;
      expect(broker.getStatus()).toBe("sign-in-required");
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaves ordinary per-app sign-out alone after rollout availability turns off", async () => {
    const app = appFixture();
    const authority = authorityFixture();
    const isAvailable = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const appFetch = vi.fn(async () => new Response(null, { status: 200 }));
    app.session = {
      cookies: cookieStore([
        sessionCookie("an_session_mail", app.origin, "mail-session"),
      ]),
      fetch: appFetch,
    } as unknown as Electron.Session;
    const clearStorageData = vi.fn(async () => {});
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore([
          sessionCookie("an_session_dispatch", authority.origin),
        ]),
        fetch: vi.fn(async () => sessionResponse()),
        clearStorageData,
      } as unknown as Electron.Session,
      isAvailable,
      resolveApp: (id) =>
        id === app.id ? app : id === authority.id ? authority : null,
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await broker.refreshStatus(authority);
    expect(broker.getStatus()).toBe("signed-in");

    await expect(
      broker.prepareExternalSignOut([app, authority], {
        logoutPath: "/_agent-native/auth/logout",
        alreadyRevokedAppId: app.id,
      }),
    ).resolves.toBe(false);

    expect(broker.getStatus()).toBe("idle");
    expect(clearStorageData).not.toHaveBeenCalled();
    expect(appFetch).not.toHaveBeenCalled();
  });

  it.each([
    { pane: excludedAccount, prepared: false },
    { pane: rolloutAccount, prepared: true },
  ])(
    "spreads a pane sign-out to the workspace only when $pane.email is in the rollout",
    async ({ pane, prepared }) => {
      const server = dispatchServer({
        "isolated-session": rolloutAccount,
        "pane-session": pane,
      });
      const authority = authorityFixture();
      authority.session = {
        cookies: cookieStore([
          sessionCookie(
            "an_session_dispatch",
            authority.origin,
            "pane-session",
          ),
        ]),
        fetch: server,
      } as unknown as Electron.Session;
      const clearStorageData = vi.fn(async () => {});
      const broker = new DesktopIdentityBroker({
        identitySession: {
          cookies: cookieStore([
            sessionCookie(
              "an_session_dispatch",
              authority.origin,
              "isolated-session",
            ),
          ]),
          fetch: server,
          clearStorageData,
        } as unknown as Electron.Session,
        isAvailable: fetchDesktopIdentityAvailability,
        resolveApp: (id) => (id === authority.id ? authority : null),
        createWindow: vi.fn() as never,
        reloadApp: vi.fn(),
        clearLocalBroker: vi.fn(),
      });
      await broker.refreshStatus(authority);
      expect(broker.getStatus()).toBe("signed-in");

      await expect(
        broker.prepareExternalSignOut([authority], {
          logoutPath: "/_agent-native/auth/logout",
          alreadyRevokedAppId: authority.id,
        }),
      ).resolves.toBe(prepared);

      expect(clearStorageData).not.toHaveBeenCalled();
    },
  );

  it("bounds a stalled rollout availability request", async () => {
    vi.useFakeTimers();
    const authority = authorityFixture();
    let observedSignal: AbortSignal | undefined;
    const identitySession = {
      fetch: vi.fn(
        (_url: string, options: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            observedSignal = options.signal as AbortSignal;
            observedSignal.addEventListener("abort", () =>
              reject(new Error("aborted")),
            );
          }),
      ),
    } as unknown as Electron.Session;

    const availability = fetchDesktopIdentityAvailability(
      authority,
      identitySession,
      100,
    );
    const settled = availability.catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(100);
    vi.useRealTimers();

    await expect(settled).resolves.toBeInstanceOf(Error);
    expect(observedSignal?.aborted).toBe(true);
  });

  it("tells a rollout answer apart from an unreadable availability response", async () => {
    const authority = authorityFixture();
    const probe = (respond: () => Promise<Response>) =>
      fetchDesktopIdentityAvailability(authority, {
        fetch: vi.fn(respond),
      } as unknown as Electron.Session);
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), { status });

    await expect(probe(async () => json({ available: true }))).resolves.toBe(
      true,
    );
    await expect(probe(async () => json({ available: false }))).resolves.toBe(
      false,
    );
    await expect(
      probe(async () => json({ error: "identity_unavailable" }, 503)),
    ).rejects.toThrow("503");
    await expect(
      probe(async () => json({ available: true }, 202)),
    ).rejects.toThrow("202");
    await expect(probe(async () => json({}))).rejects.toThrow("malformed");
    await expect(
      probe(async () => new Response("<html></html>", { status: 200 })),
    ).rejects.toThrow();
    await expect(
      probe(async () => {
        throw new Error("network down");
      }),
    ).rejects.toThrow("network down");
  });

  it("passes the isolated authority cookie to the authenticated availability probe", async () => {
    const authority = authorityFixture();
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "parent-session"),
    ]);
    let cookieHeader: string | null = null;
    const identitySession = {
      cookies: identityCookies,
      fetch: vi.fn(async (_url: string, init?: RequestInit) => {
        cookieHeader = new Headers(init?.headers).get("Cookie");
        return new Response(JSON.stringify({ available: true }), {
          status: 200,
        });
      }),
    } as unknown as Electron.Session;

    await expect(
      fetchDesktopIdentityAvailability(authority, identitySession),
    ).resolves.toBe(true);
    expect(cookieHeader).toBe("an_session_dispatch=parent-session");
  });

  it("does not replace an active app-led ceremony with a stale cookie status", async () => {
    const app = appFixture();
    const authority = authorityFixture();
    const statusCookies = deferred<Electron.Cookie[]>();
    const preflight = deferred<string | null>();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: {
          ...cookieStore(),
          get: vi.fn(() => statusCookies.promise),
        },
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveLoginRedirect: vi.fn(() => preflight.promise),
      resolveApp: (id) =>
        id === app.id ? app : id === authority.id ? authority : null,
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const refresh = broker.refreshStatus(authority);
    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() => expect(broker.getStatus()).toBe("signing-in"));
    statusCookies.resolve([
      sessionCookie("an_session_dispatch", authority.origin),
    ]);
    await refresh;
    expect(broker.getStatus()).toBe("signing-in");

    preflight.resolve(null);
    await expect(ceremony).resolves.toBe(false);
  });

  it("reconciles a completed parent session after a stale sign-in status", async () => {
    const authority = authorityFixture();
    const identityFetch = vi.fn(async () => sessionResponse());
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore([
          sessionCookie("an_session_dispatch", authority.origin),
        ]),
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === authority.id ? authority : null),
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    broker.setStatusForSetting("signing-in");
    await broker.refreshStatus(authority);

    expect(broker.getStatus()).toBe("signed-in");
    expect(identityFetch).toHaveBeenCalledOnce();
  });

  it("does not inspect or replace status during workspace sign-out", async () => {
    const authority = authorityFixture();
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin),
    ]);
    const centralCleanup = deferred<void>();
    const clearStorageData = vi.fn(() => centralCleanup.promise);
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData,
        fetch: vi.fn(async () => new Response(null, { status: 200 })),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === authority.id ? authority : null),
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const signOut = broker.signOut([authority]);
    await vi.waitFor(() => expect(clearStorageData).toHaveBeenCalledOnce());
    const cookieReadsBeforeRefresh = identityCookies.get.mock.calls.length;
    await broker.refreshStatus(authority);

    expect(identityCookies.get).toHaveBeenCalledTimes(cookieReadsBeforeRefresh);
    centralCleanup.resolve();
    await signOut;
    expect(broker.getStatus()).toBe("sign-in-required");
  });

  it("loads the validated identity authority redirect", async () => {
    const app = appFixture();
    const authority = authorityFixture();
    const resolvedUrl = authorizeUrl(authority, app);
    const resolveLoginRedirect = vi.fn(
      async (_loginUrl: string) => resolvedUrl,
    );
    let closedListener: (() => void) | undefined;
    const identityWindow = {
      webContents: {
        on: vi.fn(),
        setWindowOpenHandler: vi.fn(),
      },
      loadURL: vi.fn(async () => {}),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn((event: string, listener: () => void) => {
        if (event === "closed") closedListener = listener;
      }),
    };
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveLoginRedirect,
      resolveApp: (id) =>
        id === app.id ? app : id === authority.id ? authority : null,
      createWindow: () => identityWindow as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() =>
      expect(identityWindow.loadURL).toHaveBeenCalledWith(resolvedUrl),
    );
    expect(resolveLoginRedirect).toHaveBeenCalledWith(
      expect.stringContaining("/_agent-native/identity/login"),
      expect.objectContaining({ cookies: expect.anything() }),
    );
    closedListener?.();
    await expect(ceremony).resolves.toBe(false);
  });

  it("restores ordinary sign-in when targeted authorization denies the user", async () => {
    const app = appFixture();
    const authority = authorityFixture();
    const reloadApp = vi.fn();
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    let closedListener: (() => void) | undefined;
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async () => {}),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn((event: string, listener: () => void) => {
        if (event === "closed") closedListener = listener;
      }),
    };
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveLoginRedirect: vi.fn(async () => authorizeUrl(authority, app)),
      resolveApp: (id) =>
        id === app.id ? app : id === authority.id ? authority : null,
      createWindow: () => identityWindow as never,
      reloadApp,
      clearLocalBroker: vi.fn(),
    });

    await broker.refreshStatus(authority);
    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() => expect(identityWindow.loadURL).toHaveBeenCalled());
    const didNavigate = webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1];
    didNavigate({}, authorizeUrl(authority, app), 404);

    await expect(ceremony).resolves.toBe(false);
    expect(reloadApp).toHaveBeenCalledWith(app);
    expect(identityWindow.close).toHaveBeenCalledOnce();
    expect(broker.getStatus()).toBe("idle");
  });

  it("sanitizes identity preflight failures before logging", async () => {
    const app = appFixture();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveLoginRedirect: vi.fn(async () => {
        throw new Error("redirect failed?state=secret&token=secret");
      }),
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow: vi.fn() as never,
      reloadApp,
      clearLocalBroker: vi.fn(),
    });

    await expect(broker.signIn(app.id)).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(
      "[desktop-identity] identity preflight failed",
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("state=secret");
    expect(JSON.stringify(warn.mock.calls)).not.toContain("token=secret");
    expect(reloadApp).toHaveBeenCalledWith(app);
    warn.mockRestore();
  });

  it("rejects a redirect outside the identity authority", async () => {
    const app = appFixture();
    const authority = authorityFixture();
    const createWindow = vi.fn();
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveLoginRedirect: vi.fn(
        async () => "https://evil.example/_agent-native/identity/authorize",
      ),
      resolveApp: (id) =>
        id === app.id ? app : id === authority.id ? authority : null,
      createWindow,
      reloadApp,
      clearLocalBroker: vi.fn(),
    });

    await expect(broker.signIn(app.id)).resolves.toBe(false);
    expect(createWindow).not.toHaveBeenCalled();
    expect(reloadApp).toHaveBeenCalledWith(app);
    expect(broker.getStatus()).toBe("failed");
  });

  it("closes the identity window on unhandled cross-origin navigation", async () => {
    const app = appFixture();
    const authority = authorityFixture();
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async () => {}),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn(),
    };
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveLoginRedirect: vi.fn(async () => authorizeUrl(authority, app)),
      resolveApp: (id) =>
        id === app.id ? app : id === authority.id ? authority : null,
      createWindow: () => identityWindow as never,
      handleOAuthNavigation: vi.fn(() => false),
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await broker.refreshStatus(authority);
    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() => expect(identityWindow.loadURL).toHaveBeenCalled());
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "will-navigate",
    )?.[1];
    const allowedPreventDefault = vi.fn();
    navigationHandler(
      { preventDefault: allowedPreventDefault },
      authority.origin,
    );
    navigationHandler(
      { preventDefault: allowedPreventDefault },
      `${app.origin}/_agent-native/identity/callback`,
    );
    expect(allowedPreventDefault).not.toHaveBeenCalled();

    const preventDefault = vi.fn();
    navigationHandler(
      { preventDefault },
      "https://evil.example/looks-like-sign-in",
    );

    await expect(ceremony).resolves.toBe(false);
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(identityWindow.close).toHaveBeenCalledOnce();
    expect(broker.getStatus()).toBe("failed");
  });

  it("lets the OAuth handler claim Google navigation before the allowlist", async () => {
    const app = appFixture();
    const authority = authorityFixture();
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async () => {}),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn(),
    };
    const handleOAuthNavigation = vi.fn(() => true);
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveLoginRedirect: vi.fn(async () => authorizeUrl(authority, app)),
      resolveApp: (id) =>
        id === app.id ? app : id === authority.id ? authority : null,
      createWindow: () => identityWindow as never,
      handleOAuthNavigation,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await broker.refreshStatus(authority);
    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() => expect(identityWindow.loadURL).toHaveBeenCalled());
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "will-navigate",
    )?.[1];
    const preventDefault = vi.fn();
    const googleUrl =
      "https://accounts.google.com/o/oauth2/v2/auth?flow_id=desktop-flow";

    navigationHandler({ preventDefault }, googleUrl);

    expect(handleOAuthNavigation).toHaveBeenCalledWith(googleUrl, webContents);
    expect(preventDefault).toHaveBeenCalledOnce();
    const closedHandler = identityWindow.on.mock.calls.find(
      ([event]) => event === "closed",
    )?.[1];
    closedHandler();
    await expect(ceremony).resolves.toBe(false);
  });

  async function beginDesktopOAuthExchange(...responses: Response[]) {
    const authority = authorityFixture();
    const identityCookies = cookieStore();
    const identityFetch = vi.fn<() => Promise<Response>>();
    for (const response of responses)
      identityFetch.mockResolvedValueOnce(response);
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    let closedListener: (() => void) | undefined;
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async () => {}),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn((event: string, listener: () => void) => {
        if (event === "closed") closedListener = listener;
      }),
    };
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveApp: (id) => (id === authority.id ? authority : null),
      listApps: () => [authority],
      createWindow: () => identityWindow as never,
      handleOAuthNavigation: vi.fn(() => true),
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const signIn = broker.signIn(authority.id);
    await vi.waitFor(() => expect(identityWindow.loadURL).toHaveBeenCalled());
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "will-navigate",
    )?.[1] as (event: { preventDefault: () => void }, url: string) => void;
    const state = `${Buffer.from(JSON.stringify({ f: "desktop-flow" })).toString("base64url")}.signature`;
    navigationHandler(
      { preventDefault: vi.fn() },
      `https://accounts.google.com/o/oauth2/v2/auth?state=${state}&verifier=magic-link-verifier`,
    );

    return {
      authority,
      identityCookies,
      identityFetch,
      signIn,
      closedListener,
    };
  }

  it("polls the system-browser OAuth exchange before completing the parent session", async () => {
    const expiresAt = Date.now() + 60_000;
    const {
      authority,
      identityCookies,
      identityFetch,
      signIn,
      closedListener,
    } = await beginDesktopOAuthExchange(
      Response.json({ pending: true }),
      Response.json({
        token: "desktop-session",
        email: "steve@example.com",
        expiresAt,
      }),
    );
    await vi.waitFor(() => expect(identityFetch).toHaveBeenCalledTimes(1));
    closedListener?.();

    await expect(signIn).resolves.toBe(true);
    expect(identityFetch).toHaveBeenCalledWith(
      expect.stringContaining(
        "/_agent-native/auth/desktop-exchange?flow_id=desktop-flow",
      ),
      expect.objectContaining({
        credentials: "include",
        headers: expect.objectContaining({
          "X-Agent-Native-Desktop-Verifier": "magic-link-verifier",
        }),
      }),
    );
    expect(identityFetch).toHaveBeenCalledTimes(2);
    expect(identityCookies.set.mock.calls.map(([cookie]) => cookie)).toEqual(
      authority.cookieNames.map((name) =>
        expect.objectContaining({
          name,
          value: "desktop-session",
          expirationDate: expiresAt / 1000,
        }),
      ),
    );
  });

  it("completes a legacy Desktop exchange with session-only cookies", async () => {
    const { authority, identityCookies, signIn } =
      await beginDesktopOAuthExchange(
        Response.json({ token: "desktop-session", email: "steve@example.com" }),
      );

    await expect(signIn).resolves.toBe(true);
    expect(identityCookies.set.mock.calls.map(([cookie]) => cookie)).toEqual(
      authority.cookieNames.map((name) => ({
        url: authority.origin,
        name,
        value: "desktop-session",
        path: "/",
        httpOnly: true,
        secure: true,
      })),
    );
  });

  it.each([
    { label: "zero", expiry: () => 0 },
    { label: "NaN", expiry: () => NaN },
    { label: "a past date", expiry: () => Date.now() - 60_000 },
    { label: "null", expiry: () => null },
  ])(
    "rejects a Desktop exchange with an expiry of $label",
    async ({ expiry }) => {
      const response = new Response();
      vi.spyOn(response, "json").mockResolvedValue({
        token: "desktop-session",
        email: "steve@example.com",
        expiresAt: expiry(),
      });
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        const { identityCookies, signIn } =
          await beginDesktopOAuthExchange(response);

        await expect(signIn).resolves.toBe(false);
        expect(identityCookies.set).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(
          "[desktop-identity] desktop OAuth exchange failed",
          expect.objectContaining({
            reason:
              "The desktop sign-in exchange returned an invalid session expiry.",
          }),
        );
      } finally {
        warn.mockRestore();
      }
    },
  );

  it("retries a transient 502 from the exchange gateway instead of failing the ceremony", async () => {
    const authority = authorityFixture();
    const identityCookies = cookieStore();
    const identityFetch = vi
      .fn<() => Promise<Response>>()
      // The gateway/runtime in front of the exchange route, not the route
      // itself, returns this — a bare gateway error page, not JSON.
      .mockResolvedValueOnce(new Response("Bad Gateway", { status: 502 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            token: "desktop-session",
            email: "steve@example.com",
            expiresAt: Date.now() + 60_000,
          }),
          { status: 200 },
        ),
      );
    const webContents = { on: vi.fn(), setWindowOpenHandler: vi.fn() };
    let closedListener: (() => void) | undefined;
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async () => {}),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn((event: string, listener: () => void) => {
        if (event === "closed") closedListener = listener;
      }),
    };
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveApp: (id) => (id === authority.id ? authority : null),
      listApps: () => [authority],
      createWindow: () => identityWindow as never,
      handleOAuthNavigation: vi.fn(() => true),
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const signIn = broker.signIn(authority.id);
    await vi.waitFor(() => expect(identityWindow.loadURL).toHaveBeenCalled());
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "will-navigate",
    )?.[1] as (event: { preventDefault: () => void }, url: string) => void;
    const state = `${Buffer.from(JSON.stringify({ f: "desktop-flow" })).toString("base64url")}.signature`;
    navigationHandler(
      { preventDefault: vi.fn() },
      `https://accounts.google.com/o/oauth2/v2/auth?state=${state}&verifier=magic-link-verifier`,
    );

    await vi.waitFor(() => expect(identityFetch).toHaveBeenCalledTimes(2));
    closedListener?.();

    await expect(signIn).resolves.toBe(true);
    expect(identityCookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_dispatch",
        value: "desktop-session",
      }),
    );
  });

  it("still fails the ceremony on a real application error from the exchange route", async () => {
    const authority = authorityFixture();
    const identityCookies = cookieStore();
    const identityFetch = vi
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ error: "Invalid desktop exchange verifier." }),
          { status: 403 },
        ),
      );
    const webContents = { on: vi.fn(), setWindowOpenHandler: vi.fn() };
    let closedListener: (() => void) | undefined;
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async () => {}),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn((event: string, listener: () => void) => {
        if (event === "closed") closedListener = listener;
      }),
    };
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveApp: (id) => (id === authority.id ? authority : null),
      listApps: () => [authority],
      createWindow: () => identityWindow as never,
      handleOAuthNavigation: vi.fn(() => true),
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const signIn = broker.signIn(authority.id);
    await vi.waitFor(() => expect(identityWindow.loadURL).toHaveBeenCalled());
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "will-navigate",
    )?.[1] as (event: { preventDefault: () => void }, url: string) => void;
    const state = `${Buffer.from(JSON.stringify({ f: "desktop-flow" })).toString("base64url")}.signature`;
    navigationHandler(
      { preventDefault: vi.fn() },
      `https://accounts.google.com/o/oauth2/v2/auth?state=${state}&verifier=magic-link-verifier`,
    );

    await vi.waitFor(() => expect(identityFetch).toHaveBeenCalledTimes(1));
    closedListener?.();

    await expect(signIn).resolves.toBe(false);
    expect(identityFetch).toHaveBeenCalledTimes(1);
  });

  it("uses an isolated identity window and one-time embed sessions for modern fan-out", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    const calendar = {
      ...appFixture(),
      id: "calendar",
      origin: "https://calendar.agent-native.com",
      cookieNames: ["an_session_calendar", "an_session"],
      cookieNamesToClear: [
        "an_session_calendar",
        "an_session",
        "an_calendar.session_token",
        "__Secure-an_calendar.session_token",
      ],
    };
    mail.alternateOrigins = ["https://beta.mail.agent-native.com"];
    mail.alternateCookieNameMap = {
      "https://beta.mail.agent-native.com": {
        an_session_mail: "an_session_beta_mail",
      },
    };
    const identityCookies = cookieStore();
    const authorityCookies = cookieStore();
    const mailCookies = cookieStore();
    const calendarCookies = cookieStore();
    const calendarStartReached = deferred<void>();
    const releaseCalendarStart = deferred<void>();
    const calendarStartGates = [
      { started: calendarStartReached, release: releaseCalendarStart },
    ];
    const clearIdentityStorage = vi.fn(async () => {});
    const openedUrls: string[] = [];
    const identityFetch = vi.fn(
      async (input: string, init?: RequestInit): Promise<Response> => {
        const url = new URL(input);
        if (url.pathname === "/_agent-native/google/auth-url") {
          expect(init?.headers).toEqual(
            expect.objectContaining({
              Accept: "application/json",
              "X-Agent-Native-Desktop-Verifier": expect.any(String),
            }),
          );
          return new Response(
            JSON.stringify({
              url: "https://accounts.google.com/o/oauth2/v2/auth?state=oauth-state",
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        if (url.pathname === "/_agent-native/auth/desktop-exchange") {
          return new Response(
            JSON.stringify({
              token: "desktop-session",
              email: "owner@example.com",
              expiresAt: Date.now() + 60_000,
            }),
            { status: 200 },
          );
        }
        if (url.pathname === "/_agent-native/auth/session") {
          return sessionResponse("owner@example.com");
        }
        if (url.pathname === "/_agent-native/auth/logout") {
          return new Response(null, { status: 200 });
        }
        if (
          url.pathname ===
          "/_agent-native/actions/create-workspace-app-embed-session"
        ) {
          expect(init?.headers).toEqual(
            expect.objectContaining({
              Cookie: expect.stringContaining(
                "an_session_dispatch=desktop-session",
              ),
              "X-Agent-Native-CSRF": "1",
            }),
          );
          const body = JSON.parse(String(init?.body));
          expect(body).toEqual({
            app: expect.stringMatching(/^(mail|calendar)$/),
            path: "/",
            chrome: "minimal",
          });
          return new Response(
            JSON.stringify({
              startUrl: `https://${body.app}.agent-native.com/_agent-native/embed/start?ticket=${body.app}-ticket`,
            }),
            { status: 200 },
          );
        }
        return new Response(null, { status: 404 });
      },
    );
    authority.session = {
      cookies: authorityCookies,
      fetch: vi.fn(async (input: string) => {
        const pathname = new URL(input).pathname;
        if (pathname === "/_agent-native/auth/session") {
          return sessionResponse("owner@example.com");
        }
        return pathname === "/_agent-native/auth/logout"
          ? new Response(null, { status: 200 })
          : new Response(null, { status: 404 });
      }),
    } as unknown as Electron.Session;
    mail.session = {
      cookies: mailCookies,
      fetch: vi.fn(async (input: string) => {
        const url = new URL(input);
        if (url.pathname === "/_agent-native/embed/start") {
          await mailCookies.set({
            url: mail.origin,
            name: "an_session_mail",
            value: "mail-session",
          });
          return new Response("<html></html>", { status: 200 });
        }
        if (url.pathname === "/_agent-native/auth/session") {
          return sessionResponse("owner@example.com");
        }
        return url.pathname === "/_agent-native/auth/logout"
          ? new Response(null, { status: 200 })
          : new Response(null, { status: 404 });
      }),
    } as unknown as Electron.Session;
    calendar.session = {
      cookies: calendarCookies,
      fetch: vi.fn(async (input: string) => {
        const url = new URL(input);
        if (url.pathname === "/_agent-native/embed/start") {
          const gate = calendarStartGates.shift();
          if (gate) {
            gate.started.resolve();
            await gate.release.promise;
          }
          await calendarCookies.set({
            url: calendar.origin,
            name: "an_session_calendar",
            value: "calendar-session",
          });
          return new Response("<html></html>", { status: 200 });
        }
        if (url.pathname === "/_agent-native/auth/session") {
          return sessionResponse("owner@example.com");
        }
        return url.pathname === "/_agent-native/auth/logout"
          ? new Response(null, { status: 200 })
          : new Response(null, { status: 404 });
      }),
    } as unknown as Electron.Session;
    const identityWindow = {
      webContents: {
        on: vi.fn(),
        setWindowOpenHandler: vi.fn(),
      },
      loadURL: vi.fn(async () => {}),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn(),
    };
    const createWindow = vi.fn(() => identityWindow as never);
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: clearIdentityStorage,
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveApp: (id) =>
        id === authority.id
          ? authority
          : id === mail.id
            ? mail
            : id === calendar.id
              ? calendar
              : null,
      listApps: () => [authority, mail, calendar],
      createWindow,
      userAgent: "Mozilla/5.0 Electron/43.4.0 AgentNativeDesktop/0.1.150",
      openExternal: vi.fn(async (url: string) => {
        openedUrls.push(url);
      }),
      reloadApp,
      clearLocalBroker: vi.fn(),
    });

    let signInSettled = false;
    const signIn = broker.signIn(authority.id).finally(() => {
      signInSettled = true;
    });
    await calendarStartReached.promise;
    expect(signInSettled).toBe(false);
    expect(broker.getStatus()).not.toBe("signed-in");
    releaseCalendarStart.resolve();
    await expect(signIn).resolves.toBe(true);

    expect(createWindow).toHaveBeenCalledOnce();
    expect(createWindow).toHaveBeenCalledWith(
      expect.objectContaining({
        webPreferences: expect.objectContaining({
          userAgent: expect.stringContaining("AgentNativeDesktop/"),
        }),
      }),
    );
    expect(openedUrls).toHaveLength(0);
    expect(identityWindow.loadURL).toHaveBeenCalledWith(
      expect.stringContaining("accounts.google.com"),
    );
    expect(authorityCookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_dispatch",
        value: "desktop-session",
      }),
    );
    expect(mailCookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_mail",
        value: "mail-session",
      }),
    );
    expect(calendarCookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_calendar",
        value: "calendar-session",
      }),
    );
    expect(mailCookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://beta.mail.agent-native.com",
        name: "an_session_beta_mail",
        value: "mail-session",
      }),
    );
    expect(reloadApp).toHaveBeenCalledWith(authority);
    expect(reloadApp).toHaveBeenCalledWith(mail);
    expect(reloadApp).toHaveBeenCalledWith(calendar);
    expect(broker.getStatus()).toBe("signed-in");

    const embedSessionRequests = identityFetch.mock.calls.filter(
      ([input]) =>
        new URL(String(input)).pathname ===
        "/_agent-native/actions/create-workspace-app-embed-session",
    );
    const reloadCount = reloadApp.mock.calls.length;
    const cookieSetCount = mailCookies.set.mock.calls.length;
    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(true);
    expect(
      identityFetch.mock.calls.filter(
        ([input]) =>
          new URL(String(input)).pathname ===
          "/_agent-native/actions/create-workspace-app-embed-session",
      ),
    ).toHaveLength(embedSessionRequests.length);
    expect(reloadApp).toHaveBeenCalledTimes(reloadCount);
    expect(mailCookies.set).toHaveBeenCalledTimes(cookieSetCount);

    // A broker-owned child cookie change must not feed back into adoption and
    // start another fan-out cycle once the parent and child identities match.
    await expect(
      broker.adoptAppSession(mail.id, { fromCookieChange: true }),
    ).resolves.toBe(true);
    expect(
      identityFetch.mock.calls.filter(
        ([input]) =>
          new URL(String(input)).pathname ===
          "/_agent-native/actions/create-workspace-app-embed-session",
      ),
    ).toHaveLength(embedSessionRequests.length);
    expect(reloadApp).toHaveBeenCalledTimes(reloadCount);
    expect(mailCookies.set).toHaveBeenCalledTimes(cookieSetCount);

    await expect(broker.signOut([authority, mail, calendar])).resolves.toBe(
      true,
    );
    clearIdentityStorage.mockClear();

    const lateCalendarStartReached = deferred<void>();
    const releaseLateCalendarStart = deferred<void>();
    calendarStartGates.push({
      started: lateCalendarStartReached,
      release: releaseLateCalendarStart,
    });
    const lateSignIn = broker.signIn(authority.id);
    await lateCalendarStartReached.promise;

    let signOutSettled = false;
    const lateSignOut = broker
      .signOut([authority, mail, calendar])
      .finally(() => {
        signOutSettled = true;
      });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(signOutSettled).toBe(false);
    expect(clearIdentityStorage).not.toHaveBeenCalled();

    releaseLateCalendarStart.resolve();
    await expect(lateSignIn).resolves.toBe(false);
    await expect(lateSignOut).resolves.toBe(true);
    expect(await calendarCookies.get({ url: calendar.origin })).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "an_session_calendar",
          value: "calendar-session",
        }),
      ]),
    );
  });

  it("maps a beta-primary app session back to its production cookie name", async () => {
    const authority = authorityFixture();
    const betaMail = appFixture();
    betaMail.origin = "https://beta.mail.agent-native.com";
    betaMail.alternateOrigins = ["https://mail.agent-native.com"];
    betaMail.cookieNames = ["an_session_beta_mail", "an_session"];
    betaMail.cookieNamesToClear = [
      "an_session_beta_mail",
      "an_session_mail",
      "an_session",
      "an_beta_mail.session_token",
      "an_mail.session_token",
    ];
    betaMail.alternateCookieNameMap = {
      "https://mail.agent-native.com": {
        an_session_beta_mail: "an_session_mail",
        "an_beta_mail.session_token": "an_mail.session_token",
      },
    };
    const betaCookies = cookieStore([
      sessionCookie(
        "an_session_beta_mail",
        betaMail.origin,
        "beta-mail-session",
      ),
    ]);
    betaMail.session = {
      cookies: betaCookies,
      fetch: vi.fn(async () => sessionResponse()),
    } as unknown as Electron.Session;
    authority.session = {
      cookies: cookieStore(),
      fetch: vi.fn(async () => sessionResponse()),
    } as unknown as Electron.Session;
    const identitySession = {
      cookies: cookieStore(),
      fetch: vi.fn(async () => sessionResponse()),
      clearStorageData: vi.fn(async () => {}),
    } as unknown as Electron.Session;
    const broker = new DesktopIdentityBroker({
      identitySession,
      resolveApp: (id) =>
        id === authority.id ? authority : id === betaMail.id ? betaMail : null,
      listApps: () => [authority, betaMail],
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });
    broker.setStatusForSetting("signed-in");

    await expect(broker.ensureAppSession(betaMail.id)).resolves.toBe(true);

    expect(betaCookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "https://mail.agent-native.com",
        name: "an_session_mail",
        value: "beta-mail-session",
      }),
    );
  });

  it("returns to sign-in-required when Google sign-in closes before completion", async () => {
    vi.useFakeTimers();
    try {
      const authority = authorityFixture();
      const identityCookies = cookieStore();
      const identityFetch = vi.fn(async (input: string) => {
        const path = new URL(input).pathname;
        if (path === "/_agent-native/google/auth-url") {
          return new Response(
            JSON.stringify({
              url: "https://accounts.google.com/o/oauth2/v2/auth?state=oauth-state",
            }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({ pending: true }), {
          status: 200,
        });
      });
      let closedListener: (() => void) | undefined;
      const identityWindow = {
        webContents: {
          on: vi.fn(),
          setWindowOpenHandler: vi.fn(),
        },
        loadURL: vi.fn(async () => {}),
        isDestroyed: vi.fn(() => false),
        close: vi.fn(),
        on: vi.fn((event: string, listener: () => void) => {
          if (event === "closed") closedListener = listener;
        }),
      };
      const broker = new DesktopIdentityBroker({
        identitySession: {
          cookies: identityCookies,
          fetch: identityFetch,
          clearStorageData: vi.fn(async () => {}),
        } as unknown as Electron.Session,
        resolveApp: (id) => (id === authority.id ? authority : null),
        listApps: () => [authority],
        createWindow: () => identityWindow as never,
        openExternal: vi.fn(async () => {}),
        reloadApp: vi.fn(),
        clearLocalBroker: vi.fn(),
      });
      broker.setStatusForSetting("sign-in-required");

      const signIn = broker.signIn(authority.id);
      for (let attempt = 0; attempt < 8 && !closedListener; attempt += 1) {
        await Promise.resolve();
      }
      expect(identityWindow.loadURL).toHaveBeenCalledOnce();
      expect(broker.getStatus()).toBe("signing-in");

      closedListener?.();
      await vi.advanceTimersByTimeAsync(5_000);

      await expect(signIn).resolves.toBe(false);
      expect(broker.getStatus()).toBe("sign-in-required");
      expect(identityCookies.set).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps Google sign-in alive when its hosted callback closes the window", async () => {
    const authority = authorityFixture();
    const identityCookies = cookieStore();
    const authorityCookies = cookieStore();
    const identityFetch = vi.fn(async (input: string) => {
      const path = new URL(input).pathname;
      if (path === "/_agent-native/google/auth-url") {
        return new Response(
          JSON.stringify({
            url: "https://accounts.google.com/o/oauth2/v2/auth?state=oauth-state",
          }),
          { status: 200 },
        );
      }
      if (path === "/_agent-native/auth/desktop-exchange") {
        const exchangeCalls = identityFetch.mock.calls.filter(
          ([request]) =>
            new URL(String(request)).pathname ===
            "/_agent-native/auth/desktop-exchange",
        ).length;
        return exchangeCalls === 1
          ? new Response(JSON.stringify({ pending: true }), { status: 200 })
          : new Response(
              JSON.stringify({
                token: "desktop-session",
                email: "owner@example.com",
                expiresAt: Date.now() + 60_000,
              }),
              { status: 200 },
            );
      }
      if (path === "/_agent-native/auth/session") {
        return sessionResponse("owner@example.com");
      }
      return new Response(null, { status: 404 });
    });
    authority.session = {
      cookies: authorityCookies,
      fetch: vi.fn(async (input: string) =>
        new URL(input).pathname === "/_agent-native/auth/session"
          ? sessionResponse("owner@example.com")
          : new Response(null, { status: 404 }),
      ),
    } as unknown as Electron.Session;
    let closedListener: (() => void) | undefined;
    const identityWindow = {
      webContents: {
        on: vi.fn(),
        setWindowOpenHandler: vi.fn(),
      },
      loadURL: vi.fn(async () => {}),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn((event: string, listener: () => void) => {
        if (event === "closed") closedListener = listener;
      }),
    };
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === authority.id ? authority : null),
      listApps: () => [authority],
      openExternal: vi.fn(async () => {}),
      createWindow: () => identityWindow as never,
      reloadApp,
      clearLocalBroker: vi.fn(),
      timeoutMs: 3_000,
    });
    const fanoutStarted = deferred<void>();
    const releaseFanout = deferred<boolean>();
    type SignInFanout = (
      appId: string,
      generation: number,
      options?: { interactive?: boolean },
    ) => Promise<boolean>;
    const brokerWithFanout = broker as unknown as {
      runSignInFanout: SignInFanout;
    };
    const runSignInFanout = brokerWithFanout.runSignInFanout.bind(broker);
    vi.spyOn(brokerWithFanout, "runSignInFanout").mockImplementation(
      async (...args) => {
        fanoutStarted.resolve();
        await releaseFanout.promise;
        return runSignInFanout(...args);
      },
    );

    const signIn = broker.signIn(authority.id);
    await vi.waitFor(() => expect(identityWindow.loadURL).toHaveBeenCalled());
    await vi.waitFor(() =>
      expect(
        identityFetch.mock.calls.some(
          ([request]) =>
            new URL(String(request)).pathname ===
            "/_agent-native/auth/desktop-exchange",
        ),
      ).toBe(true),
    );
    closedListener?.();

    await fanoutStarted.promise;
    await new Promise((resolve) => setTimeout(resolve, 5_100));
    releaseFanout.resolve(true);
    await expect(signIn).resolves.toBe(true);
    expect(reloadApp).toHaveBeenCalledWith(authority);
    expect(broker.getStatus()).toBe("signed-in");
  }, 15_000);

  it("retries an unauthorized embed request through the main-process transport", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "desktop-session"),
    ]);
    const mailCookies = cookieStore();
    const identityFetch = vi.fn(async (input: string) => {
      const url = new URL(input);
      if (url.pathname === "/_agent-native/auth/session") {
        return sessionResponse("owner@example.com");
      }
      if (
        url.pathname ===
        "/_agent-native/actions/create-workspace-app-embed-session"
      ) {
        return new Response(JSON.stringify({ error: "Not authenticated" }), {
          status: 401,
        });
      }
      return new Response(null, { status: 404 });
    });
    const mainFetch = vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input);
      if (
        url.pathname ===
        "/_agent-native/actions/create-workspace-app-embed-session"
      ) {
        expect(init?.headers).toEqual(
          expect.objectContaining({
            Cookie: "an_session_dispatch=desktop-session",
          }),
        );
        return new Response(
          JSON.stringify({
            startUrl:
              "https://mail.agent-native.com/_agent-native/embed/start?ticket=mail-ticket",
          }),
          { status: 200 },
        );
      }
      return new Response(null, { status: 404 });
    });
    const previousFetch = globalThis.fetch;
    vi.stubGlobal("fetch", mainFetch);
    try {
      mail.session = {
        cookies: mailCookies,
        fetch: vi.fn(async (input: string) => {
          const url = new URL(input);
          if (url.pathname === "/_agent-native/embed/start") {
            await mailCookies.set({
              url: mail.origin,
              name: "an_session_mail",
              value: "mail-session",
            });
            return new Response("<html></html>", { status: 200 });
          }
          return url.pathname === "/_agent-native/auth/session"
            ? sessionResponse("owner@example.com")
            : new Response(null, { status: 404 });
        }),
      } as unknown as Electron.Session;
      const broker = new DesktopIdentityBroker({
        identitySession: {
          cookies: identityCookies,
          fetch: identityFetch,
          clearStorageData: vi.fn(async () => {}),
        } as unknown as Electron.Session,
        resolveApp: (id) =>
          id === authority.id ? authority : id === mail.id ? mail : null,
        listApps: () => [authority, mail],
        openExternal: vi.fn(async () => {}),
        reloadApp: vi.fn(),
        clearLocalBroker: vi.fn(),
        createWindow: vi.fn() as never,
      });
      broker.setStatusForSetting("signed-in");

      await expect(broker.ensureAppSession(mail.id)).resolves.toBe(true);
      expect(identityFetch).toHaveBeenCalledWith(
        expect.stringContaining(
          "/_agent-native/actions/create-workspace-app-embed-session",
        ),
        expect.any(Object),
      );
      expect(mainFetch).toHaveBeenCalledOnce();
      expect(mailCookies.set).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "an_session_mail",
          value: "mail-session",
        }),
      );
    } finally {
      vi.stubGlobal("fetch", previousFetch);
    }
  });

  it("retries child sessions while the parent identity remains signed in", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) =>
        id === authority.id ? authority : id === mail.id ? mail : null,
      listApps: () => [authority, mail],
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });
    broker.setStatusForSetting("signed-in");
    const ensureAppSession = vi
      .spyOn(broker, "ensureAppSession")
      .mockResolvedValue(true);

    await expect(broker.retryAppSessionFanout()).resolves.toBe(true);

    expect(ensureAppSession).toHaveBeenNthCalledWith(1, authority.id);
    expect(ensureAppSession).toHaveBeenNthCalledWith(2, mail.id);
  });

  it("does not remint a verified modern child on repeated status notifications", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "desktop-session"),
    ]);
    const mailCookies = cookieStore();
    let appSessionVerificationCount = 0;
    const identityFetch = vi.fn(async (input: string) => {
      const url = new URL(input);
      if (url.pathname === "/_agent-native/auth/session") {
        return sessionResponse("owner@example.com");
      }
      if (
        url.pathname ===
        "/_agent-native/actions/create-workspace-app-embed-session"
      ) {
        return new Response(
          JSON.stringify({
            startUrl:
              "https://mail.agent-native.com/_agent-native/embed/start?ticket=mail-ticket",
          }),
          { status: 200 },
        );
      }
      return new Response(null, { status: 404 });
    });
    mail.session = {
      cookies: mailCookies,
      fetch: vi.fn(async (input: string) => {
        const url = new URL(input);
        if (url.pathname === "/_agent-native/embed/start") {
          await mailCookies.set({
            url: mail.origin,
            name: "an_session_mail",
            value: "mail-session",
          });
          return new Response("<html></html>", { status: 200 });
        }
        if (url.pathname === "/_agent-native/auth/session") {
          appSessionVerificationCount += 1;
          return appSessionVerificationCount === 1
            ? sessionResponse("owner@example.com")
            : new Response(null, { status: 503 });
        }
        return new Response(null, { status: 404 });
      }),
    } as unknown as Electron.Session;
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) =>
        id === authority.id ? authority : id === mail.id ? mail : null,
      listApps: () => [authority, mail],
      openExternal: vi.fn(async () => {}),
      reloadApp,
      clearLocalBroker: vi.fn(),
      createWindow: vi.fn() as never,
    });
    broker.setStatusForSetting("signed-in");

    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(true);
    const embedSessionRequestCount = identityFetch.mock.calls.filter(
      ([input]) =>
        new URL(String(input)).pathname ===
        "/_agent-native/actions/create-workspace-app-embed-session",
    ).length;

    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(false);

    expect(
      identityFetch.mock.calls.filter(
        ([input]) =>
          new URL(String(input)).pathname ===
          "/_agent-native/actions/create-workspace-app-embed-session",
      ),
    ).toHaveLength(embedSessionRequestCount);
    expect(reloadApp).toHaveBeenCalledTimes(1);

    mailCookies.get.mockRejectedValueOnce(
      new Error("cookie store unavailable"),
    );
    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(false);
    expect(
      identityFetch.mock.calls.filter(
        ([input]) =>
          new URL(String(input)).pathname ===
          "/_agent-native/actions/create-workspace-app-embed-session",
      ),
    ).toHaveLength(embedSessionRequestCount);
  });

  it("dedupes a completed workspace embed session", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    mail.cookieNames = [
      ...mail.cookieNames,
      "an_session_workspace",
      "an_embed_session",
    ];
    mail.cookieNamesToClear = [
      ...mail.cookieNamesToClear,
      "an_session_workspace",
      "an_embed_session",
    ];
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "desktop-session"),
    ]);
    const mailCookies = cookieStore();
    const identityFetch = vi.fn(async (input: string) => {
      const url = new URL(input);
      if (url.pathname === "/_agent-native/auth/session") {
        return sessionResponse("owner@example.com");
      }
      if (
        url.pathname ===
        "/_agent-native/actions/create-workspace-app-embed-session"
      ) {
        return new Response(
          JSON.stringify({
            startUrl:
              "https://mail.agent-native.com/_agent-native/embed/start?ticket=mail-ticket",
          }),
          { status: 200 },
        );
      }
      return new Response(null, { status: 404 });
    });
    mail.session = {
      cookies: mailCookies,
      fetch: vi.fn(async (input: string) =>
        (() => {
          const url = new URL(input);
          if (url.pathname === "/_agent-native/auth/session") {
            return sessionResponse("owner@example.com");
          }
          if (url.pathname === "/_agent-native/embed/start") {
            void mailCookies.set({
              url: mail.origin,
              name: "an_embed_session",
              value: "workspace-embed-session",
              partitionKey: "https://dispatch.agent-native.com",
            } as Electron.CookiesSetDetails & { partitionKey: string });
            return new Response("<html></html>", { status: 200 });
          }
          return new Response(null, { status: 404 });
        })(),
      ),
    } as unknown as Electron.Session;
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) =>
        id === authority.id ? authority : id === mail.id ? mail : null,
      listApps: () => [authority, mail],
      openExternal: vi.fn(async () => {}),
      reloadApp,
      clearLocalBroker: vi.fn(),
      createWindow: vi.fn() as never,
    });
    broker.setStatusForSetting("signed-in");

    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(true);
    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(true);

    const embedCookieWrites = mailCookies.set.mock.calls.filter(
      ([cookie]) => cookie.name === "an_embed_session",
    );
    expect(embedCookieWrites).toHaveLength(2);
    expect(embedCookieWrites.at(-1)?.[0]).not.toHaveProperty("partitionKey");

    expect(
      identityFetch.mock.calls.filter(
        ([input]) =>
          new URL(String(input)).pathname ===
          "/_agent-native/actions/create-workspace-app-embed-session",
      ),
    ).toHaveLength(1);
    expect(reloadApp).toHaveBeenCalledTimes(1);
  });

  it("reloads a matching child session adopted before its WebView mounts", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    mail.cookieNames = [...mail.cookieNames, "an_embed_session"];
    mail.cookieNamesToClear = [...mail.cookieNamesToClear, "an_embed_session"];
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "desktop-session"),
    ]);
    const mailCookies = cookieStore([
      sessionCookie("an_embed_session", mail.origin, "workspace-embed-session"),
    ]);
    const identityFetch = vi.fn(async (input: string) => {
      const url = new URL(input);
      if (url.pathname === "/_agent-native/auth/session") {
        return sessionResponse("owner@example.com");
      }
      return new Response(null, { status: 404 });
    });
    mail.session = {
      cookies: mailCookies,
      fetch: vi.fn(async (input: string) =>
        new URL(input).pathname === "/_agent-native/auth/session"
          ? sessionResponse("owner@example.com")
          : new Response(null, { status: 404 }),
      ),
    } as unknown as Electron.Session;
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) =>
        id === authority.id ? authority : id === mail.id ? mail : null,
      listApps: () => [authority, mail],
      openExternal: vi.fn(async () => {}),
      reloadApp,
      clearLocalBroker: vi.fn(),
      createWindow: vi.fn() as never,
    });
    broker.setStatusForSetting("signed-in");

    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(true);
    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(true);

    expect(
      identityFetch.mock.calls.filter(
        ([input]) =>
          new URL(String(input)).pathname ===
          "/_agent-native/actions/create-workspace-app-embed-session",
      ),
    ).toHaveLength(0);
    expect(reloadApp).toHaveBeenCalledTimes(1);
  });

  it("verifies the authority once when a child session already matches", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    mail.cookieNames = [...mail.cookieNames, "an_embed_session"];
    mail.cookieNamesToClear = [...mail.cookieNamesToClear, "an_embed_session"];
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "desktop-session"),
    ]);
    const mailCookies = cookieStore([
      sessionCookie("an_embed_session", mail.origin, "workspace-embed-session"),
    ]);
    const identityFetch = vi.fn(async (input: string) =>
      new URL(input).pathname === "/_agent-native/auth/session"
        ? sessionResponse("owner@example.com")
        : new Response(null, { status: 404 }),
    );
    mail.session = {
      cookies: mailCookies,
      fetch: vi.fn(async (input: string) =>
        new URL(input).pathname === "/_agent-native/auth/session"
          ? sessionResponse("owner@example.com")
          : new Response(null, { status: 404 }),
      ),
    } as unknown as Electron.Session;
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) =>
        id === authority.id ? authority : id === mail.id ? mail : null,
      listApps: () => [authority, mail],
      openExternal: vi.fn(async () => {}),
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
      createWindow: vi.fn() as never,
    });
    broker.setStatusForSetting("signed-in");

    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(true);

    const authorityVerifies = identityFetch.mock.calls.filter(
      ([input]) =>
        new URL(String(input)).pathname === "/_agent-native/auth/session",
    );
    expect(authorityVerifies).toHaveLength(1);
  });

  it("remints a completed modern child if its session cookie disappears", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "desktop-session"),
    ]);
    const mailCookies = cookieStore();
    const identityFetch = vi.fn(async (input: string) => {
      const url = new URL(input);
      if (url.pathname === "/_agent-native/auth/session") {
        return sessionResponse("owner@example.com");
      }
      if (
        url.pathname ===
        "/_agent-native/actions/create-workspace-app-embed-session"
      ) {
        return new Response(
          JSON.stringify({
            startUrl:
              "https://mail.agent-native.com/_agent-native/embed/start?ticket=mail-ticket",
          }),
          { status: 200 },
        );
      }
      return new Response(null, { status: 404 });
    });
    mail.session = {
      cookies: mailCookies,
      fetch: vi.fn(async (input: string) => {
        const url = new URL(input);
        if (url.pathname === "/_agent-native/embed/start") {
          await mailCookies.set({
            url: mail.origin,
            name: "an_session_mail",
            value: "mail-session",
          });
          return new Response("<html></html>", { status: 200 });
        }
        return url.pathname === "/_agent-native/auth/session"
          ? sessionResponse("owner@example.com")
          : new Response(null, { status: 404 });
      }),
    } as unknown as Electron.Session;
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) =>
        id === authority.id ? authority : id === mail.id ? mail : null,
      listApps: () => [authority, mail],
      openExternal: vi.fn(async () => {}),
      reloadApp,
      clearLocalBroker: vi.fn(),
      createWindow: vi.fn() as never,
    });
    broker.setStatusForSetting("signed-in");

    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(true);
    await mailCookies.remove(mail.origin, "an_session_mail");
    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(true);

    expect(
      identityFetch.mock.calls.filter(
        ([input]) =>
          new URL(String(input)).pathname ===
          "/_agent-native/actions/create-workspace-app-embed-session",
      ),
    ).toHaveLength(2);
    expect(reloadApp).toHaveBeenCalledTimes(2);
  });

  it("surfaces a stored desktop exchange error before session adoption", async () => {
    const authority = authorityFixture();
    const identityFetch = vi.fn<() => Promise<Response>>().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: "The sign-in link could not be verified.",
          code: "callback_error",
        }),
        { status: 400 },
      ),
    );
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async () => {}),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn(),
    };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable: vi.fn(async () => true),
      resolveApp: (id) => (id === authority.id ? authority : null),
      listApps: () => [authority],
      createWindow: () => identityWindow as never,
      handleOAuthNavigation: vi.fn(() => true),
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const signIn = broker.signIn(authority.id);
    await vi.waitFor(() => expect(identityWindow.loadURL).toHaveBeenCalled());
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "will-navigate",
    )?.[1] as (event: { preventDefault: () => void }, url: string) => void;
    const state = `${Buffer.from(JSON.stringify({ f: "desktop-flow" })).toString("base64url")}.signature`;
    navigationHandler(
      { preventDefault: vi.fn() },
      `https://dispatch.agent-native.com/_agent-native/auth/magic-link/desktop-callback?flow_id=desktop-flow&verifier=magic-link-verifier&state=${state}`,
    );

    await expect(signIn).resolves.toBe(false);
    expect(warn).toHaveBeenCalledWith(
      "[desktop-identity] desktop OAuth exchange failed",
      expect.objectContaining({
        reason: expect.stringContaining("callback_error"),
      }),
    );
    expect(identityFetch).toHaveBeenCalledWith(
      expect.stringContaining(
        "/_agent-native/auth/desktop-exchange?flow_id=desktop-flow",
      ),
      expect.objectContaining({
        credentials: "include",
        headers: expect.objectContaining({
          "X-Agent-Native-Desktop-Verifier": "magic-link-verifier",
        }),
      }),
    );
  });

  it("coalesces duplicate requests and copies only the target cookie", async () => {
    const app = appFixture();
    const identityCookies = cookieStore([
      sessionCookie(
        "an_session",
        "https://calendar.agent-native.com",
        "wrong-generic-session",
      ),
      sessionCookie(
        "an_session_mail",
        "https://calendar.agent-native.com",
        "wrong-mail-session",
      ),
      {
        name: "an_session_mail",
        value: "example-session-value",
        domain: "mail.agent-native.com",
        hostOnly: true,
        path: "/",
        secure: true,
        httpOnly: true,
        session: false,
        sameSite: "lax",
        expirationDate: Date.now() / 1000 + 3600,
      },
      {
        name: "unrelated_cookie",
        value: "do-not-copy",
        domain: "mail.agent-native.com",
        hostOnly: true,
        path: "/",
        secure: true,
        httpOnly: true,
        session: true,
        sameSite: "lax",
      },
    ]);
    identityCookies.get.mockImplementationOnce(async () => []);
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    let loadedUrl = "";
    let closedListener: (() => void) | undefined;
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async (url: string) => {
        loadedUrl = url;
      }),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn((event: string, listener: () => void) => {
        if (event === "closed") closedListener = listener;
      }),
    };
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow: () => identityWindow as never,
      reloadApp,
      clearLocalBroker: vi.fn(),
      timeoutMs: 10_000,
    });

    const first = broker.signIn("mail");
    const second = broker.signIn("mail");
    expect(second).toBe(first);
    await vi.waitFor(() => expect(loadedUrl).not.toBe(""));

    const nonce = new URL(loadedUrl).searchParams.get("return")!;
    const completion = new URL(nonce, app.origin).toString();
    const redirectHandler = webContents.on.mock.calls.find(
      ([event]) => event === "will-redirect",
    )?.[1];
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1];
    const preventDefault = vi.fn();
    redirectHandler({ preventDefault }, completion);
    expect(identityCookies.get).not.toHaveBeenCalled();
    expect(preventDefault).not.toHaveBeenCalled();
    navigationHandler({}, completion, 200, "OK");

    await expect(first).resolves.toBe(true);
    expect(identityCookies.get).toHaveBeenCalledTimes(2);
    expect(app.session.cookies.set).toHaveBeenCalledTimes(1);
    expect(app.session.cookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_mail",
        value: "example-session-value",
      }),
    );
    expect(reloadApp).toHaveBeenCalledWith(app);
    expect(identityCookies.remove).toHaveBeenCalledWith(
      app.origin,
      "an_session_mail",
    );
    expect(closedListener).toBeDefined();
  });

  it("fans one explicit sign-in out to eligible apps and syncs a later app lazily", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    const calendar = {
      ...appFixture(),
      id: "calendar",
      origin: "https://calendar.agent-native.com",
      cookieNames: ["an_session_calendar", "an_session"],
      cookieNamesToClear: [
        "an_session_calendar",
        "an_session",
        "an_calendar.session_token",
        "__Secure-an_calendar.session_token",
      ],
    };
    const custom = {
      ...appFixture(),
      id: "custom-workspace-app",
      origin: "https://custom-workspace.example",
      cookieNames: ["an_session_custom_workspace_app", "an_session"],
      cookieNamesToClear: [
        "an_session_custom_workspace_app",
        "an_session",
        "an_custom_workspace_app.session_token",
        "__Secure-an_custom_workspace_app.session_token",
      ],
    };
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "dispatch"),
      sessionCookie("an_session_mail", mail.origin, "mail"),
      sessionCookie("an_session_calendar", calendar.origin, "calendar"),
      sessionCookie("an_session_custom_workspace_app", custom.origin, "custom"),
    ]);
    const apps = new Map(
      [authority, mail, calendar].map((app) => [app.id, app]),
    );
    const windows: Array<{
      loadedUrl: string;
      webContents: {
        on: ReturnType<typeof vi.fn>;
        setWindowOpenHandler: ReturnType<typeof vi.fn>;
      };
      options: Electron.BrowserWindowConstructorOptions;
    }> = [];
    const createWindow = vi.fn(
      (options: Electron.BrowserWindowConstructorOptions) => {
        const record = {
          loadedUrl: "",
          webContents: {
            on: vi.fn(),
            setWindowOpenHandler: vi.fn(),
          },
          options,
        };
        const identityWindow = {
          webContents: record.webContents,
          loadURL: vi.fn(async (url: string) => {
            record.loadedUrl = url;
          }),
          isDestroyed: vi.fn(() => false),
          close: vi.fn(),
          on: vi.fn(),
        };
        windows.push(record);
        return identityWindow as never;
      },
    );
    const resolveLoginRedirect = vi.fn(async (loginUrl: string) => {
      const target = new URL(loginUrl);
      const returnPath = target.searchParams.get("return")!;
      return new URL(returnPath, target.origin).toString();
    });
    const isAvailable = vi.fn(async () => true);
    const reloadApp = vi.fn((target: DesktopIdentityApp) => {
      if (target.id === "calendar") throw new Error("webview destroyed");
    });
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable,
      resolveLoginRedirect,
      resolveApp: (id) => apps.get(id) ?? null,
      listApps: () => [...apps.values()],
      createWindow,
      reloadApp,
      clearLocalBroker: vi.fn(),
    });

    const completeWindow = (index: number) => {
      const record = windows[index]!;
      const loaded = new URL(record.loadedUrl);
      const returnPath = loaded.searchParams.get("return");
      const completion = returnPath
        ? new URL(returnPath, loaded.origin).toString()
        : loaded.toString();
      const navigationHandler = record.webContents.on.mock.calls.find(
        ([event]) => event === "did-navigate",
      )?.[1] as (event: unknown, url: string, statusCode: number) => void;
      navigationHandler({}, completion, 200);
    };

    const signIn = broker.signIn(mail.id);
    await vi.waitFor(() => expect(windows).toHaveLength(1));
    expect(windows[0]!.options.show).toBe(true);
    completeWindow(0);
    await vi.waitFor(() => expect(windows).toHaveLength(2));
    expect(windows[1]!.options.show).toBe(false);
    completeWindow(1);
    await vi.waitFor(() => expect(windows).toHaveLength(3));
    expect(windows[2]!.options.show).toBe(false);
    completeWindow(2);

    await expect(signIn).resolves.toBe(true);
    expect(broker.getStatus()).toBe("signed-in");
    expect(isAvailable).toHaveBeenCalledTimes(2);
    expect(authority.session.cookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_dispatch",
        value: "dispatch",
      }),
    );
    expect(mail.session.cookies.set).toHaveBeenCalledWith(
      expect.objectContaining({ name: "an_session_mail", value: "mail" }),
    );
    expect(calendar.session.cookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_calendar",
        value: "calendar",
      }),
    );

    apps.set(custom.id, custom);
    const customSync = broker.ensureAppSession(custom.id);
    await vi.waitFor(() => expect(windows).toHaveLength(4));
    expect(windows[3]!.options.show).toBe(false);
    completeWindow(3);
    await expect(customSync).resolves.toBe(true);
    expect(isAvailable).toHaveBeenCalledTimes(3);
    expect(custom.session.cookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_custom_workspace_app",
        value: "custom",
      }),
    );
    expect(reloadApp).toHaveBeenCalledTimes(4);
  });

  it("does not report workspace sign-in complete when an eligible app fails", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "dispatch"),
    ]);
    let windowRecord: {
      loadedUrl: string;
      webContents: {
        on: ReturnType<typeof vi.fn>;
        setWindowOpenHandler: ReturnType<typeof vi.fn>;
      };
    } | null = null;
    const createWindow = vi.fn(
      (_options: Electron.BrowserWindowConstructorOptions) => {
        const record = {
          loadedUrl: "",
          webContents: {
            on: vi.fn(),
            setWindowOpenHandler: vi.fn(),
          },
        };
        windowRecord = record;
        return {
          webContents: record.webContents,
          loadURL: vi.fn(async (url: string) => {
            record.loadedUrl = url;
          }),
          isDestroyed: vi.fn(() => false),
          close: vi.fn(),
          on: vi.fn(),
        } as never;
      },
    );
    const resolveLoginRedirect = vi.fn(async (loginUrl: string) => {
      const target = new URL(loginUrl);
      if (target.origin === mail.origin) return null;
      return new URL(
        target.searchParams.get("return")!,
        target.origin,
      ).toString();
    });
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveLoginRedirect,
      resolveApp: (id) =>
        id === authority.id ? authority : id === mail.id ? mail : null,
      listApps: () => [authority, mail],
      createWindow,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const signIn = broker.signIn(mail.id);
    await vi.waitFor(() => expect(windowRecord).not.toBeNull());
    const loaded = new URL(windowRecord!.loadedUrl);
    const returnPath = loaded.searchParams.get("return");
    const completion = returnPath ? new URL(returnPath, loaded.origin) : loaded;
    const navigationHandler = windowRecord!.webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1] as (event: unknown, url: string, statusCode: number) => void;
    navigationHandler({}, completion.toString(), 200);

    await expect(signIn).resolves.toBe(false);
    expect(broker.getStatus()).toBe("failed");
  });

  it.each([
    {
      name: "settles to no workspace sign-in when the authenticated parent is outside the rollout",
      secondProbe: false as const,
      signedIn: true,
      status: "idle",
    },
    {
      name: "fails when the authenticated rollout probe cannot be read",
      secondProbe: new Error("availability unreachable"),
      signedIn: false,
      status: "failed",
    },
  ])("$name", async ({ secondProbe, signedIn, status }) => {
    const authority = authorityFixture();
    const mail = appFixture();
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "dispatch"),
    ]);
    let windowRecord: {
      loadedUrl: string;
      webContents: {
        on: ReturnType<typeof vi.fn>;
        setWindowOpenHandler: ReturnType<typeof vi.fn>;
      };
    } | null = null;
    const createWindow = vi.fn(
      (_options: Electron.BrowserWindowConstructorOptions) => {
        const record = {
          loadedUrl: "",
          webContents: {
            on: vi.fn(),
            setWindowOpenHandler: vi.fn(),
          },
        };
        windowRecord = record;
        return {
          webContents: record.webContents,
          loadURL: vi.fn(async (url: string) => {
            record.loadedUrl = url;
          }),
          isDestroyed: vi.fn(() => false),
          close: vi.fn(),
          on: vi.fn(),
        } as never;
      },
    );
    const resolveLoginRedirect = vi.fn(async (loginUrl: string) => {
      const target = new URL(loginUrl);
      return new URL(
        target.searchParams.get("return")!,
        target.origin,
      ).toString();
    });
    const isAvailable = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(false);
    if (secondProbe instanceof Error) {
      isAvailable.mockRejectedValueOnce(secondProbe);
    } else isAvailable.mockResolvedValueOnce(secondProbe);
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable,
      resolveLoginRedirect,
      resolveApp: (id) =>
        id === authority.id ? authority : id === mail.id ? mail : null,
      listApps: () => [authority, mail],
      createWindow,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const signIn = broker.signIn(mail.id);
    await vi.waitFor(() => expect(windowRecord).not.toBeNull());
    const loaded = new URL(windowRecord!.loadedUrl);
    const returnPath = loaded.searchParams.get("return");
    const completion = returnPath
      ? new URL(returnPath, loaded.origin).toString()
      : loaded.toString();
    const navigationHandler = windowRecord!.webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1] as (event: unknown, url: string, statusCode: number) => void;
    navigationHandler({}, completion, 200);

    await expect(signIn).resolves.toBe(signedIn);
    expect(isAvailable).toHaveBeenCalledTimes(2);
    expect(mail.session.cookies.set).not.toHaveBeenCalled();
    expect(broker.getStatus()).toBe(status);
  });

  it.each([
    {
      name: "finishes a password sign-in without fan-out when the account is outside the rollout",
      secondProbe: false as const,
      result: { ok: true, email: "steve@example.com" },
      status: "idle",
    },
    {
      name: "fails a password sign-in when the authenticated rollout probe cannot be read",
      secondProbe: new Error("availability unreachable"),
      result: {
        ok: false,
        error:
          "You are signed in, but one or more workspace apps could not be opened yet. Try again.",
      },
      status: "failed",
    },
  ])("$name", async ({ secondProbe, result, status }) => {
    const authority = authorityFixture();
    authority.session = {
      cookies: cookieStore(),
      fetch: vi.fn(async () => sessionResponse()),
    } as unknown as Electron.Session;
    const mail = appFixture();
    const identityCookies = cookieStore();
    const identityFetch = vi.fn(async (url: string) => {
      if (url.endsWith("/_agent-native/auth/login")) {
        await identityCookies.set({
          url: authority.origin,
          name: "an_session_dispatch",
          value: "new-session",
        });
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return sessionResponse();
    });
    const isAvailable = vi
      .fn<() => Promise<boolean>>()
      .mockResolvedValueOnce(true);
    if (secondProbe instanceof Error) {
      isAvailable.mockRejectedValueOnce(secondProbe);
    } else isAvailable.mockResolvedValueOnce(secondProbe);
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      isAvailable,
      resolveApp: (id) =>
        id === authority.id ? authority : id === mail.id ? mail : null,
      listApps: () => [authority, mail],
      openExternal: vi.fn(async () => {}),
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await expect(
      broker.authenticateWithPassword({
        mode: "sign-in",
        email: "steve@example.com",
        password: "not-logged-or-stored",
      }),
    ).resolves.toEqual(result);

    expect(isAvailable).toHaveBeenCalledTimes(2);
    expect(mail.session.cookies.set).not.toHaveBeenCalled();
    expect(
      identityFetch.mock.calls.some(
        ([input]) =>
          new URL(String(input)).pathname ===
          "/_agent-native/actions/create-workspace-app-embed-session",
      ),
    ).toBe(false);
    expect(broker.getStatus()).toBe(status);
  });

  it("keeps the requested app signed in when another app is unavailable", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    const calendar = {
      ...appFixture(),
      id: "calendar",
      origin: "https://calendar.agent-native.com",
      cookieNames: ["an_session_calendar", "an_session"],
    };
    const apps = new Map(
      [authority, mail, calendar].map((app) => [app.id, app]),
    );
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "dispatch"),
      sessionCookie("an_session_mail", mail.origin, "mail"),
    ]);
    const windows: Array<{
      loadedUrl: string;
      webContents: {
        on: ReturnType<typeof vi.fn>;
        setWindowOpenHandler: ReturnType<typeof vi.fn>;
      };
    }> = [];
    const createWindow = vi.fn(
      (_options: Electron.BrowserWindowConstructorOptions) => {
        const record = {
          loadedUrl: "",
          webContents: {
            on: vi.fn(),
            setWindowOpenHandler: vi.fn(),
          },
        };
        windows.push(record);
        return {
          webContents: record.webContents,
          loadURL: vi.fn(async (url: string) => {
            record.loadedUrl = url;
          }),
          isDestroyed: vi.fn(() => false),
          close: vi.fn(),
          on: vi.fn(),
        } as never;
      },
    );
    const resolveLoginRedirect = vi.fn(async (loginUrl: string) => {
      const target = new URL(loginUrl);
      if (target.origin === calendar.origin) return null;
      return new URL(
        target.searchParams.get("return")!,
        target.origin,
      ).toString();
    });
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveLoginRedirect,
      resolveApp: (id) => apps.get(id) ?? null,
      listApps: () => [...apps.values()],
      createWindow,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const completeWindow = async (index: number) => {
      const record = windows[index]!;
      const loaded = new URL(record.loadedUrl);
      const returnPath = loaded.searchParams.get("return");
      const completion = returnPath
        ? new URL(returnPath, loaded.origin).toString()
        : loaded.toString();
      const navigationHandler = record.webContents.on.mock.calls.find(
        ([event]) => event === "did-navigate",
      )?.[1] as (event: unknown, url: string, statusCode: number) => void;
      navigationHandler({}, completion, 200);
      await Promise.resolve();
    };

    const signIn = broker.signIn(mail.id);
    await vi.waitFor(() => expect(windows).toHaveLength(1));
    await completeWindow(0);
    await vi.waitFor(() => expect(windows).toHaveLength(2));
    await completeWindow(1);

    await expect(signIn).resolves.toBe(true);
    expect(broker.getStatus()).toBe("signed-in");
    expect(mail.session.cookies.set).toHaveBeenCalledWith(
      expect.objectContaining({ name: "an_session_mail", value: "mail" }),
    );
    expect(resolveLoginRedirect).toHaveBeenCalledWith(
      expect.stringContaining("calendar.agent-native.com"),
      expect.anything(),
    );
  });

  it("reuses a lazy app session only when its account matches the authority", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    mail.session = {
      cookies: cookieStore([
        sessionCookie("an_session_mail", mail.origin, "mail-session"),
      ]),
      fetch: vi.fn(async () => sessionResponse("steve@example.com")),
    } as unknown as Electron.Session;
    const identityCookies = cookieStore([
      sessionCookie(
        "an_session_dispatch",
        authority.origin,
        "dispatch-session",
      ),
    ]);
    const createWindow = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: vi.fn(async () => sessionResponse("steve@example.com")),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) =>
        id === authority.id ? authority : id === mail.id ? mail : null,
      listApps: () => [authority, mail],
      createWindow: createWindow as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });
    broker.setStatusForSetting("signed-in");

    await expect(broker.ensureAppSession(mail.id)).resolves.toBe(true);
    expect(createWindow).not.toHaveBeenCalled();
    expect(mail.session.fetch).toHaveBeenCalledWith(
      `${mail.origin}/_agent-native/auth/session`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("does not replace an existing child session during activation reconciliation", async () => {
    const authority = authorityFixture();
    const mail = appFixture();
    const mailCookies = cookieStore([
      sessionCookie("an_session_mail", mail.origin, "mail-session"),
    ]);
    mail.session = {
      cookies: mailCookies,
      fetch: vi.fn(async () => new Response(null, { status: 401 })),
    } as unknown as Electron.Session;
    const identityCookies = cookieStore([
      sessionCookie(
        "an_session_dispatch",
        authority.origin,
        "dispatch-session",
      ),
    ]);
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        fetch: vi.fn(async () => sessionResponse("steve@example.com")),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      openExternal: vi.fn(),
      resolveApp: (id) =>
        id === authority.id ? authority : id === mail.id ? mail : null,
      listApps: () => [authority, mail],
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });
    broker.setStatusForSetting("signed-in");

    await expect(
      broker.ensureAppSession(mail.id, { preserveExistingSession: true }),
    ).resolves.toBe(false);
    expect(mailCookies.remove).not.toHaveBeenCalled();
  });

  it("keeps a failed lazy app synchronization scoped to the child", async () => {
    const authority = authorityFixture();
    const custom = {
      ...appFixture(),
      id: "custom-workspace-app",
      origin: "https://custom-workspace.example.com",
    };
    const apps = new Map<string, DesktopIdentityApp>([
      [authority.id, authority],
      [custom.id, custom],
    ]);
    let includeCustom = false;
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", authority.origin, "dispatch"),
    ]);
    let windowRecord: {
      loadedUrl: string;
      webContents: {
        on: ReturnType<typeof vi.fn>;
        setWindowOpenHandler: ReturnType<typeof vi.fn>;
      };
    } | null = null;
    const createWindow = vi.fn(
      (_options: Electron.BrowserWindowConstructorOptions) => {
        const record = {
          loadedUrl: "",
          webContents: {
            on: vi.fn(),
            setWindowOpenHandler: vi.fn(),
          },
        };
        windowRecord = record;
        return {
          webContents: record.webContents,
          loadURL: vi.fn(async (url: string) => {
            record.loadedUrl = url;
          }),
          isDestroyed: vi.fn(() => false),
          close: vi.fn(),
          on: vi.fn(),
        } as never;
      },
    );
    const resolveLoginRedirect = vi.fn(async (loginUrl: string) => {
      const target = new URL(loginUrl);
      if (target.origin !== custom.origin) {
        const returnPath = target.searchParams.get("return")!;
        return new URL(returnPath, target.origin).toString();
      }
      return "https://evil.example/identity/callback";
    });
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveLoginRedirect,
      resolveApp: (id) => apps.get(id) ?? null,
      listApps: () => (includeCustom ? [authority, custom] : [authority]),
      createWindow,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const signIn = broker.signIn(authority.id);
    await vi.waitFor(() => expect(windowRecord).not.toBeNull());
    const loaded = new URL(windowRecord!.loadedUrl);
    const returnPath = loaded.searchParams.get("return");
    const completion = returnPath
      ? new URL(returnPath, loaded.origin).toString()
      : loaded.toString();
    const navigationHandler = windowRecord!.webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1] as (event: unknown, url: string, statusCode: number) => void;
    navigationHandler({}, completion, 200);
    await expect(signIn).resolves.toBe(true);

    includeCustom = true;
    await expect(broker.ensureAppSession(custom.id)).resolves.toBe(false);
    expect(broker.getStatus()).toBe("signed-in");
  });

  it("requires an authenticated committed completion before copying", async () => {
    const app = appFixture();
    const identityCookies = cookieStore([
      sessionCookie("an_session_mail", app.origin),
    ]);
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    let loadedUrl = "";
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async (url: string) => {
        loadedUrl = url;
      }),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn(),
    };
    const reloadApp = vi.fn();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow: () => identityWindow as never,
      reloadApp,
      clearLocalBroker: vi.fn(),
    });

    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() => expect(loadedUrl).not.toBe(""));
    const returnPath = new URL(loadedUrl).searchParams.get("return")!;
    const completion = new URL(returnPath, app.origin).toString();
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1];
    navigationHandler({}, completion, 401, "Unauthorized");

    await expect(ceremony).resolves.toBe(false);
    expect(identityCookies.get).not.toHaveBeenCalled();
    expect(app.session.cookies.set).not.toHaveBeenCalled();
    expect(reloadApp).toHaveBeenCalledWith(app);
    expect(broker.getStatus()).toBe("failed");
    expect(warn).toHaveBeenCalledWith(
      "[desktop-identity] authenticated completion failed",
      { appId: "mail", statusCode: 401 },
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("session-value");
    warn.mockRestore();
  });

  it("ignores a committed completion with the wrong nonce", async () => {
    const app = appFixture();
    const identityCookies = cookieStore([
      sessionCookie("an_session_mail", app.origin),
    ]);
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    let loadedUrl = "";
    let closedListener: (() => void) | undefined;
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async (url: string) => {
        loadedUrl = url;
      }),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn((event: string, listener: () => void) => {
        if (event === "closed") closedListener = listener;
      }),
    };
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow: () => identityWindow as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() => expect(loadedUrl).not.toBe(""));
    const wrongCompletion = new URL(
      `${DESKTOP_IDENTITY_COMPLETE_PATH}?nonce=wrong`,
      app.origin,
    ).toString();
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1];
    navigationHandler({}, wrongCompletion, 200, "OK");
    expect(identityCookies.get).not.toHaveBeenCalled();
    closedListener?.();

    await expect(ceremony).resolves.toBe(false);
    expect(app.session.cookies.set).not.toHaveBeenCalled();
  });

  it("recovers from a missing target cookie without logging session details", async () => {
    const app = appFixture();
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    let loadedUrl = "";
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async (url: string) => {
        loadedUrl = url;
      }),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn(),
    };
    const reloadApp = vi.fn();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow: () => identityWindow as never,
      reloadApp,
      clearLocalBroker: vi.fn(),
      sessionCookieWaitMs: 50,
    });

    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() => expect(loadedUrl).not.toBe(""));
    const returnPath = new URL(loadedUrl).searchParams.get("return")!;
    const completion = new URL(returnPath, app.origin).toString();
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1];
    navigationHandler({}, completion, 200, "OK");

    await expect(ceremony).resolves.toBe(false);
    expect(reloadApp).toHaveBeenCalledWith(app);
    expect(broker.getStatus()).toBe("failed");
    expect(warn).toHaveBeenCalledWith(
      "[desktop-identity] target session transfer failed",
      { appId: "mail", reason: "Missing app session cookie" },
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("session-value");
    warn.mockRestore();
  });

  it("does not copy a cookie that appears after the identity window closes", async () => {
    const app = appFixture();
    const identityCookies = cookieStore();
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    let loadedUrl = "";
    let closedListener: (() => void) | undefined;
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async (url: string) => {
        loadedUrl = url;
      }),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn((event: string, listener: () => void) => {
        if (event === "closed") closedListener = listener;
      }),
    };
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow: () => identityWindow as never,
      reloadApp,
      clearLocalBroker: vi.fn(),
      sessionCookieWaitMs: 500,
    });

    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() => expect(loadedUrl).not.toBe(""));
    const returnPath = new URL(loadedUrl).searchParams.get("return")!;
    const completion = new URL(returnPath, app.origin).toString();
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1];
    navigationHandler({}, completion, 200, "OK");
    await vi.waitFor(() => expect(identityCookies.get).toHaveBeenCalled());

    closedListener?.();
    await identityCookies.set({
      url: app.origin,
      name: "an_session_mail",
      value: "late-session",
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "lax",
    });

    await expect(ceremony).resolves.toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(app.session.cookies.set).not.toHaveBeenCalled();
    expect(reloadApp).not.toHaveBeenCalled();
    expect(broker.getStatus()).toBe("sign-in-required");
  });

  it("does not copy a cookie after the identity ceremony times out", async () => {
    const app = appFixture();
    const identityCookies = cookieStore();
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    let loadedUrl = "";
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async (url: string) => {
        loadedUrl = url;
      }),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn(),
    };
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow: () => identityWindow as never,
      reloadApp,
      clearLocalBroker: vi.fn(),
      timeoutMs: 50,
      sessionCookieWaitMs: 500,
    });

    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() => expect(loadedUrl).not.toBe(""));
    const returnPath = new URL(loadedUrl).searchParams.get("return")!;
    const completion = new URL(returnPath, app.origin).toString();
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1];
    navigationHandler({}, completion, 200, "OK");

    await expect(ceremony).resolves.toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 40));
    expect(app.session.cookies.set).not.toHaveBeenCalled();
    expect(reloadApp).not.toHaveBeenCalled();
    expect(broker.getStatus()).toBe("sign-in-required");
  });

  it("bounds a cookie-store read that never resolves", async () => {
    const app = appFixture();
    const identityCookies = cookieStore();
    identityCookies.get.mockImplementation(
      () => new Promise<Electron.Cookie[]>(() => {}),
    );
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    let loadedUrl = "";
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async (url: string) => {
        loadedUrl = url;
      }),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn(),
    };
    const reloadApp = vi.fn();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow: () => identityWindow as never,
      reloadApp,
      clearLocalBroker: vi.fn(),
      sessionCookieWaitMs: 25,
    });

    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() => expect(loadedUrl).not.toBe(""));
    const returnPath = new URL(loadedUrl).searchParams.get("return")!;
    const completion = new URL(returnPath, app.origin).toString();
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1];
    navigationHandler({}, completion, 200, "OK");

    await expect(ceremony).resolves.toBe(false);
    expect(reloadApp).toHaveBeenCalledWith(app);
    expect(broker.getStatus()).toBe("failed");
    warn.mockRestore();
  });

  it("opens Dispatch's ordinary sign-in entry without consuming its authority session", async () => {
    const dispatch = authorityFixture();
    const identityCookies = cookieStore([
      sessionCookie("an_session_dispatch", dispatch.origin, "dispatch-session"),
      sessionCookie("unrelated_cookie", dispatch.origin, "do-not-copy"),
    ]);
    const resolveLoginRedirect = vi.fn(async (loginUrl: string) => {
      const returnPath = new URL(loginUrl).searchParams.get("return")!;
      return new URL(returnPath, dispatch.origin).toString();
    });
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    let loadedUrl = "";
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async (url: string) => {
        loadedUrl = url;
      }),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn(),
    };
    const createWindow = vi.fn(() => identityWindow as never);
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveLoginRedirect,
      resolveApp: (id) => (id === dispatch.id ? dispatch : null),
      createWindow,
      reloadApp,
      clearLocalBroker: vi.fn(),
    });

    const ceremony = broker.signIn(dispatch.id);
    await vi.waitFor(() => expect(loadedUrl).not.toBe(""));
    const loginUrl = String(resolveLoginRedirect.mock.calls[0]?.[0]);
    const returnPath = new URL(loginUrl).searchParams.get("return")!;
    const completion = new URL(returnPath, dispatch.origin).toString();
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1];
    expect(identityCookies.get).not.toHaveBeenCalled();
    navigationHandler({}, completion, 200, "OK");

    await expect(ceremony).resolves.toBe(true);

    expect(new URL(loginUrl).pathname).toBe("/login");
    expect(new URL(completion).pathname).toBe(DESKTOP_IDENTITY_COMPLETE_PATH);
    expect(createWindow).toHaveBeenCalledOnce();
    expect(identityWindow.loadURL).toHaveBeenCalledWith(completion);
    expect(dispatch.session.cookies.set).toHaveBeenCalledTimes(1);
    expect(dispatch.session.cookies.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "an_session_dispatch",
        value: "dispatch-session",
      }),
    );
    expect(dispatch.session.cookies.set).not.toHaveBeenCalledWith(
      expect.objectContaining({ name: "unrelated_cookie" }),
    );
    expect(identityCookies.remove).not.toHaveBeenCalled();
    expect(reloadApp).toHaveBeenCalledWith(dispatch);
    expect(broker.getStatus()).toBe("signed-in");
  });

  it("revokes and clears canonical app sessions plus the central identity session", async () => {
    const app = appFixture();
    app.identityAuthority = true;
    const identitySession = {
      cookies: cookieStore(),
      clearStorageData: vi.fn(async () => {}),
      fetch: vi.fn(async () => new Response(null, { status: 200 })),
    } as unknown as Electron.Session;
    const clearLocalBroker = vi.fn();
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession,
      resolveApp: () => app,
      createWindow: vi.fn() as never,
      reloadApp,
      clearLocalBroker,
    });

    await broker.signOut([app]);

    expect(app.session.fetch).toHaveBeenCalledWith(
      expect.stringMatching(
        /^https:\/\/mail\.agent-native\.com\/_agent-native\/auth\/logout\?_an_desktop_logout=/,
      ),
      { method: "POST", redirect: "manual", credentials: "include" },
    );
    expect(identitySession.fetch).toHaveBeenCalledWith(
      expect.stringMatching(
        /^https:\/\/mail\.agent-native\.com\/_agent-native\/auth\/logout\?_an_desktop_logout=/,
      ),
      { method: "POST", redirect: "manual", credentials: "include" },
    );
    expect(identitySession.clearStorageData).toHaveBeenCalledWith({
      storages: ["cookies"],
    });
    expect(app.session.cookies.remove).toHaveBeenCalledTimes(4);
    expect(clearLocalBroker).toHaveBeenCalledOnce();
    expect(reloadApp).toHaveBeenCalledWith(app);
    expect(broker.getStatus()).toBe("sign-in-required");
  });

  it("clears alternate-lane cookies during workspace sign-out", async () => {
    const app = appFixture();
    app.alternateOrigins = ["https://beta.mail.agent-native.com"];
    app.identityAuthority = true;
    const identitySession = {
      cookies: cookieStore(),
      clearStorageData: vi.fn(async () => {}),
      fetch: vi.fn(async () => new Response(null, { status: 200 })),
    } as unknown as Electron.Session;
    const broker = new DesktopIdentityBroker({
      identitySession,
      resolveApp: () => app,
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await broker.signOut([app]);

    for (const cookieName of app.cookieNamesToClear) {
      expect(app.session.cookies.remove).toHaveBeenCalledWith(
        "https://beta.mail.agent-native.com",
        cookieName,
      );
    }
  });

  it("attempts every local cleanup and reports failure when central cleanup fails", async () => {
    const app = appFixture();
    const identitySession = {
      cookies: cookieStore(),
      clearStorageData: vi.fn(async () => {
        throw new Error("central cleanup failed");
      }),
      fetch: vi.fn(async () => new Response(null, { status: 200 })),
    } as unknown as Electron.Session;
    const clearLocalBroker = vi.fn();
    const reloadApp = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const broker = new DesktopIdentityBroker({
      identitySession,
      resolveApp: () => app,
      createWindow: vi.fn() as never,
      reloadApp,
      clearLocalBroker,
    });

    await broker.signOut([app]);

    expect(app.session.cookies.remove).toHaveBeenCalledTimes(4);
    expect(clearLocalBroker).toHaveBeenCalledOnce();
    expect(reloadApp).toHaveBeenCalledWith(app);
    expect(broker.getStatus()).toBe("failed");
    expect(consoleError).toHaveBeenCalledOnce();
    consoleError.mockRestore();
  });

  it("preserves logout-all while avoiding a duplicate request to the triggering app", async () => {
    const app = appFixture();
    app.identityAuthority = true;
    const identitySession = {
      cookies: cookieStore(),
      clearStorageData: vi.fn(async () => {}),
      fetch: vi.fn(async () => new Response(null, { status: 200 })),
    } as unknown as Electron.Session;
    const broker = new DesktopIdentityBroker({
      identitySession,
      resolveApp: () => app,
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    await broker.signOut([app], {
      logoutPath: "/_agent-native/auth/logout-all",
      alreadyRevokedAppId: app.id,
    });

    expect(app.session.fetch).not.toHaveBeenCalled();
    expect(identitySession.fetch).toHaveBeenCalledWith(
      expect.stringMatching(
        /^https:\/\/mail\.agent-native\.com\/_agent-native\/auth\/logout-all\?_an_desktop_logout=/,
      ),
      { method: "POST", redirect: "manual", credentials: "include" },
    );
    expect(broker.getStatus()).toBe("sign-in-required");
  });

  it("upgrades an in-progress logout when logout-all arrives", async () => {
    const mail = appFixture();
    mail.identityAuthority = true;
    const calendar = appFixture();
    calendar.id = "calendar";
    calendar.origin = "https://calendar.agent-native.com";
    const plainLogout = deferred<Response>();
    const sessionFetch = () =>
      vi.fn((url: string) =>
        new URL(url).pathname === "/_agent-native/auth/logout"
          ? plainLogout.promise
          : Promise.resolve(new Response(null, { status: 200 })),
      );
    mail.session.fetch = sessionFetch();
    calendar.session.fetch = sessionFetch();
    const identityFetch = sessionFetch();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
        fetch: identityFetch,
      } as unknown as Electron.Session,
      resolveApp: (id) => [mail, calendar].find((app) => app.id === id) ?? null,
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const first = broker.signOut([mail, calendar], {
      alreadyRevokedAppId: mail.id,
    });
    await vi.waitFor(() => expect(calendar.session.fetch).toHaveBeenCalled());
    const second = broker.signOut([mail, calendar], {
      logoutPath: "/_agent-native/auth/logout-all",
      alreadyRevokedAppId: calendar.id,
    });
    expect(second).toBe(first);
    plainLogout.resolve(new Response(null, { status: 200 }));

    await first;

    expect(mail.session.fetch).toHaveBeenCalledWith(
      expect.stringMatching(
        /^https:\/\/mail\.agent-native\.com\/_agent-native\/auth\/logout-all\?_an_desktop_logout=/,
      ),
      { method: "POST", redirect: "manual", credentials: "include" },
    );
    expect(
      vi
        .mocked(calendar.session.fetch)
        .mock.calls.some(
          ([url]) =>
            new URL(String(url)).pathname === "/_agent-native/auth/logout-all",
        ),
    ).toBe(false);
    expect(identityFetch).toHaveBeenCalledWith(
      expect.stringMatching(
        /^https:\/\/mail\.agent-native\.com\/_agent-native\/auth\/logout-all\?_an_desktop_logout=/,
      ),
      { method: "POST", redirect: "manual", credentials: "include" },
    );
  });

  it("uses request-start credentials when logout-all arrives during cleanup", async () => {
    const mail = appFixture();
    mail.identityAuthority = true;
    const calendar = appFixture();
    calendar.id = "calendar";
    calendar.origin = "https://calendar.agent-native.com";
    const mailFetch = vi.fn(
      async (_url: string, _init?: RequestInit) =>
        new Response(null, { status: 200 }),
    );
    const calendarFetch = vi.fn(
      async (_url: string, _init?: RequestInit) =>
        new Response(null, { status: 200 }),
    );
    mail.session = {
      cookies: cookieStore([
        sessionCookie("an_session_mail", mail.origin, "mail-session"),
      ]),
      fetch: mailFetch,
    } as unknown as Electron.Session;
    calendar.session = {
      cookies: cookieStore([
        sessionCookie("an_session", calendar.origin, "calendar-session"),
      ]),
      fetch: calendarFetch,
    } as unknown as Electron.Session;
    const centralCleanup = deferred<void>();
    const identityFetch = vi.fn(
      async (_url: string, _init?: RequestInit) =>
        new Response(null, { status: 200 }),
    );
    const clearStorageData = vi.fn(() => centralCleanup.promise);
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore([
          sessionCookie("an_session", mail.origin, "dispatch-session"),
        ]),
        clearStorageData,
        fetch: identityFetch,
      } as unknown as Electron.Session,
      resolveApp: (id) => [mail, calendar].find((app) => app.id === id) ?? null,
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });
    const apps = [mail, calendar];
    const plainOptions = {
      logoutPath: "/_agent-native/auth/logout" as const,
      alreadyRevokedAppId: mail.id,
    };
    await broker.prepareExternalSignOut(apps, plainOptions);
    const signOut = broker.completeExternalSignOut(apps, plainOptions, true);
    await vi.waitFor(() => expect(clearStorageData).toHaveBeenCalled());

    const allOptions = {
      logoutPath: "/_agent-native/auth/logout-all" as const,
      alreadyRevokedAppId: calendar.id,
    };
    await broker.prepareExternalSignOut(apps, allOptions);
    void broker.completeExternalSignOut(apps, allOptions, true);
    centralCleanup.resolve();
    await signOut;

    expect(
      mailFetch.mock.calls.some(
        ([url, init]) =>
          new URL(String(url)).pathname === "/_agent-native/auth/logout-all" &&
          new Headers(init?.headers).get("Cookie") ===
            "an_session_mail=mail-session",
      ),
    ).toBe(true);
    expect(
      identityFetch.mock.calls.some(
        ([url, init]) =>
          new URL(String(url)).pathname === "/_agent-native/auth/logout-all" &&
          new Headers(init?.headers).get("Cookie") ===
            "an_session=dispatch-session",
      ),
    ).toBe(true);
  });

  it("opens a ceremony only after explicit sign-in", async () => {
    const app = appFixture();
    let closedListener: (() => void) | undefined;
    const identityWindow = {
      webContents: {
        on: vi.fn(),
        setWindowOpenHandler: vi.fn(),
      },
      loadURL: vi.fn(async () => {}),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn((event: string, listener: () => void) => {
        if (event === "closed") closedListener = listener;
      }),
    };
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow: () => identityWindow as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });
    expect(identityWindow.loadURL).not.toHaveBeenCalled();

    const explicitSignIn = broker.signIn(app.id);
    await vi.waitFor(() => expect(closedListener).toBeDefined());
    expect(identityWindow.loadURL).toHaveBeenCalledTimes(1);
    closedListener?.();
    await expect(explicitSignIn).resolves.toBe(false);
  });

  it("invalidates a queued ceremony before it can open a window", async () => {
    const app = appFixture();
    const redirectResponse = deferred<string | null>();
    const resolveLoginRedirect = vi.fn(() => redirectResponse.promise);
    const createWindow = vi.fn();
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore(),
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveLoginRedirect,
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow,
      reloadApp,
      clearLocalBroker: vi.fn(),
    });

    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() => expect(resolveLoginRedirect).toHaveBeenCalled());
    await broker.signOut([app]);
    redirectResponse.resolve("https://dispatch.agent-native.com/sign-in");

    await expect(ceremony).resolves.toBe(false);
    expect(createWindow).not.toHaveBeenCalled();
    expect(reloadApp).toHaveBeenCalledTimes(1);
  });

  it("removes a cookie written by a ceremony cancelled during sign-out", async () => {
    const app = appFixture();
    const identityCookies = cookieStore([
      {
        name: "an_session_mail",
        value: "example-session-value",
        domain: "mail.agent-native.com",
        hostOnly: true,
        path: "/",
        secure: true,
        httpOnly: true,
        session: true,
        sameSite: "lax",
      },
    ]);
    const cookieWrite = deferred<void>();
    const targetCookies = cookieStore();
    targetCookies.set.mockImplementation(async () => cookieWrite.promise);
    app.session = {
      cookies: targetCookies,
      fetch: vi.fn(async () => new Response(null, { status: 200 })),
    } as unknown as Electron.Session;
    const webContents = {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    };
    let loadedUrl = "";
    const closedListeners: Array<() => void> = [];
    const identityWindow = {
      webContents,
      loadURL: vi.fn(async (url: string) => {
        loadedUrl = url;
      }),
      isDestroyed: vi.fn(() => false),
      close: vi.fn(),
      on: vi.fn((event: string, listener: () => void) => {
        if (event === "closed") closedListeners.push(listener);
      }),
    };
    const createWindow = vi.fn(() => identityWindow as never);
    const reloadApp = vi.fn();
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow,
      reloadApp,
      clearLocalBroker: vi.fn(),
    });

    const ceremony = broker.signIn(app.id);
    await vi.waitFor(() => expect(loadedUrl).not.toBe(""));
    const returnPath = new URL(loadedUrl).searchParams.get("return")!;
    const completion = new URL(returnPath, app.origin).toString();
    const navigationHandler = webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1];
    navigationHandler({}, completion, 200, "OK");
    await vi.waitFor(() => expect(targetCookies.set).toHaveBeenCalledOnce());

    let signOutResolved = false;
    const signOutOperation = broker.signOut([app]);
    const signOut = signOutOperation.then(() => {
      signOutResolved = true;
    });
    const nextSignIn = broker.signIn(app.id);
    expect(broker.signOut([app])).toBe(signOutOperation);
    await Promise.resolve();
    expect(signOutResolved).toBe(false);
    expect(createWindow).toHaveBeenCalledOnce();
    cookieWrite.resolve();

    await signOut;
    expect(signOutResolved).toBe(true);
    await expect(ceremony).resolves.toBe(false);
    await expect(nextSignIn).resolves.toBe(false);
    expect(targetCookies.remove).toHaveBeenCalledWith(
      app.origin,
      "an_session_mail",
    );
    expect(closedListeners).toHaveLength(1);
    expect(createWindow).toHaveBeenCalledOnce();
    expect(reloadApp).toHaveBeenCalledTimes(1);
  });

  it("drains cancelled cookie cleanup before starting an immediate reauthentication", async () => {
    const app = appFixture();
    const identityCookies = cookieStore([
      {
        name: "an_session_mail",
        value: "example-session-value",
        domain: "mail.agent-native.com",
        hostOnly: true,
        path: "/",
        secure: true,
        httpOnly: true,
        session: true,
        sameSite: "lax",
      },
    ]);
    const firstCookieWrite = deferred<void>();
    const targetCookies = cookieStore();
    targetCookies.set
      .mockImplementationOnce(async () => firstCookieWrite.promise)
      .mockImplementation(async () => {});
    app.session = {
      cookies: targetCookies,
      fetch: vi.fn(async () => new Response(null, { status: 200 })),
    } as unknown as Electron.Session;
    const windows: Array<{
      loadedUrl: string;
      webContents: {
        on: ReturnType<typeof vi.fn>;
        setWindowOpenHandler: ReturnType<typeof vi.fn>;
      };
      closed: () => void;
    }> = [];
    const createWindow = vi.fn(() => {
      const webContents = {
        on: vi.fn(),
        setWindowOpenHandler: vi.fn(),
      };
      let loadedUrl = "";
      let closed = () => {};
      const identityWindow = {
        webContents,
        loadURL: vi.fn(async (url: string) => {
          loadedUrl = url;
          windows[windows.length - 1]!.loadedUrl = url;
        }),
        isDestroyed: vi.fn(() => false),
        close: vi.fn(),
        on: vi.fn((event: string, listener: () => void) => {
          if (event === "closed") closed = listener;
          windows[windows.length - 1]!.closed = listener;
        }),
      };
      windows.push({
        loadedUrl,
        webContents,
        closed: () => closed(),
      });
      return identityWindow as never;
    });
    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: identityCookies,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      resolveApp: (id) => (id === app.id ? app : null),
      createWindow,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });

    const firstCeremony = broker.signIn(app.id);
    await vi.waitFor(() => {
      expect(windows).toHaveLength(1);
      expect(windows[0]!.loadedUrl).not.toBe("");
    });
    const firstReturnPath = new URL(windows[0]!.loadedUrl).searchParams.get(
      "return",
    )!;
    const firstCompletion = new URL(firstReturnPath, app.origin).toString();
    const firstNavigation = windows[0]!.webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1];
    firstNavigation({}, firstCompletion, 200, "OK");
    await vi.waitFor(() => expect(targetCookies.set).toHaveBeenCalledOnce());

    windows[0]!.closed();
    await expect(firstCeremony).resolves.toBe(false);
    const secondCeremony = broker.signIn(app.id);
    await Promise.resolve();
    expect(createWindow).toHaveBeenCalledOnce();

    firstCookieWrite.resolve();
    await vi.waitFor(() => expect(createWindow).toHaveBeenCalledTimes(2));
    expect(targetCookies.remove).toHaveBeenCalledWith(
      app.origin,
      "an_session_mail",
    );
    const secondReturnPath = new URL(windows[1]!.loadedUrl).searchParams.get(
      "return",
    )!;
    const secondCompletion = new URL(secondReturnPath, app.origin).toString();
    const secondNavigation = windows[1]!.webContents.on.mock.calls.find(
      ([event]) => event === "did-navigate",
    )?.[1];
    secondNavigation({}, secondCompletion, 200, "OK");

    await expect(secondCeremony).resolves.toBe(true);
    expect(targetCookies.set).toHaveBeenCalledTimes(2);
  });

  it("bounds concurrent workspace app session mints across distinct apps", async () => {
    const authority = authorityFixture();
    const appIds = ["mail", "design", "assets", "dispatch-child"];
    const apps = appIds.map((id) => ({
      ...appFixture(),
      id,
      origin: `https://${id}.agent-native.com`,
      cookieNames: [`an_session_${id}`, "an_session"],
      session: {
        cookies: cookieStore(),
        fetch: vi.fn(),
      } as unknown as Electron.Session,
    }));

    let concurrent = 0;
    let maxConcurrent = 0;
    for (const app of apps) {
      (app.session.fetch as ReturnType<typeof vi.fn>).mockImplementation(
        async (input: string) => {
          const url = new URL(input);
          if (url.pathname === "/_agent-native/embed/start") {
            concurrent += 1;
            maxConcurrent = Math.max(maxConcurrent, concurrent);
            await new Promise((resolve) => setTimeout(resolve, 10));
            concurrent -= 1;
            return new Response("<html></html>", { status: 200 });
          }
          return url.pathname === "/_agent-native/auth/session"
            ? sessionResponse("steve@example.com")
            : new Response(null, { status: 404 });
        },
      );
    }

    const identityFetch = vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input);
      if (url.pathname === "/_agent-native/auth/session") {
        return sessionResponse("steve@example.com");
      }
      if (
        url.pathname ===
        "/_agent-native/actions/create-workspace-app-embed-session"
      ) {
        const body = JSON.parse(String(init?.body)) as { app: string };
        return new Response(
          JSON.stringify({
            startUrl: `https://${body.app}.agent-native.com/_agent-native/embed/start?ticket=${body.app}-ticket`,
          }),
          { status: 200 },
        );
      }
      return new Response(null, { status: 404 });
    });

    const broker = new DesktopIdentityBroker({
      identitySession: {
        cookies: cookieStore([
          sessionCookie(
            "an_session_dispatch",
            authority.origin,
            "dispatch-session",
          ),
        ]),
        fetch: identityFetch,
        clearStorageData: vi.fn(async () => {}),
      } as unknown as Electron.Session,
      openExternal: vi.fn(),
      resolveApp: (id) =>
        id === authority.id
          ? authority
          : (apps.find((app) => app.id === id) ?? null),
      listApps: () => [authority, ...apps],
      createWindow: vi.fn() as never,
      reloadApp: vi.fn(),
      clearLocalBroker: vi.fn(),
    });
    broker.setStatusForSetting("signed-in");

    await expect(
      Promise.all(apps.map((app) => broker.ensureAppSession(app.id))),
    ).resolves.toEqual([true, true, true, true]);

    expect(maxConcurrent).toBeGreaterThan(0);
    expect(maxConcurrent).toBeLessThanOrEqual(3);
  });

  it("retries a 429 mint response honoring Retry-After, then gives up distinctly from a hard failure", async () => {
    vi.useFakeTimers();
    const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
    try {
      const authority = authorityFixture();
      const mail = appFixture();
      mail.session = {
        cookies: cookieStore(),
        fetch: vi.fn(async () => new Response(null, { status: 429 })),
      } as unknown as Electron.Session;
      (mail.session.fetch as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce(
          new Response(null, {
            status: 429,
            headers: { "retry-after": "60" },
          }),
        )
        .mockResolvedValueOnce(new Response(null, { status: 429 }))
        .mockResolvedValueOnce(new Response(null, { status: 429 }));

      const identityFetch = vi.fn(async (input: string) => {
        const url = new URL(input);
        if (url.pathname === "/_agent-native/auth/session") {
          return sessionResponse("steve@example.com");
        }
        if (
          url.pathname ===
          "/_agent-native/actions/create-workspace-app-embed-session"
        ) {
          return new Response(
            JSON.stringify({
              startUrl: `${mail.origin}/_agent-native/embed/start?ticket=mail-ticket`,
            }),
            { status: 200 },
          );
        }
        return new Response(null, { status: 404 });
      });

      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

      const broker = new DesktopIdentityBroker({
        identitySession: {
          cookies: cookieStore([
            sessionCookie(
              "an_session_dispatch",
              authority.origin,
              "dispatch-session",
            ),
          ]),
          fetch: identityFetch,
          clearStorageData: vi.fn(async () => {}),
        } as unknown as Electron.Session,
        openExternal: vi.fn(),
        resolveApp: (id) =>
          id === authority.id ? authority : id === mail.id ? mail : null,
        listApps: () => [authority, mail],
        createWindow: vi.fn() as never,
        reloadApp: vi.fn(),
        clearLocalBroker: vi.fn(),
      });
      broker.setStatusForSetting("signed-in");

      const result = broker.ensureAppSession(mail.id);
      await vi.runAllTimersAsync();

      await expect(result).resolves.toBe(false);
      expect(mail.session.fetch).toHaveBeenCalledTimes(3);
      expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 5000);
      expect(warn).toHaveBeenCalledWith(
        "[desktop identity] workspace app session mint rate limited",
        expect.objectContaining({ appId: "mail", attempts: 3 }),
      );
      expect(warn).not.toHaveBeenCalledWith(
        "[desktop identity] workspace app session mint failed",
        expect.anything(),
      );
      warn.mockRestore();
      setTimeoutSpy.mockRestore();
    } finally {
      vi.useRealTimers();
    }
  });
});
