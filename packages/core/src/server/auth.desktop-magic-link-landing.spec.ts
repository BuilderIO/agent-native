import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { resetAppConfigForTests } from "../app-config/index.js";

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExistsConcurrently: vi.fn().mockResolvedValue(undefined),
  ensureTableExists: vi.fn().mockResolvedValue(undefined),
}));

const AUTH_PUBLIC_PATHS_REGISTRY_KEY = Symbol.for(
  "@agent-native/core/auth.publicPaths",
);
const DESKTOP_CALLBACK_PATH = "/_agent-native/auth/magic-link/desktop-callback";

function clearAuthPublicPathRegistry(): void {
  const globalState = globalThis as unknown as {
    [key: symbol]: unknown;
  };
  delete globalState[AUTH_PUBLIC_PATHS_REGISTRY_KEY];
}

type Handler = (event: unknown) => Promise<unknown>;

function createMockEvent(opts: {
  path: string;
  query?: Record<string, string>;
  headers?: Record<string, string>;
  request?: Request;
}) {
  const headers = { host: "localhost", ...opts.headers };
  const qs = new URLSearchParams(opts.query ?? {}).toString();
  const url = qs ? `${opts.path}?${qs}` : opts.path;
  const method = opts.request?.method ?? "GET";
  const requestHeaders = opts.request?.headers ?? new Headers(headers);
  return {
    req: opts.request ?? {
      method,
      url: `http://localhost${url}`,
      headers: requestHeaders,
    },
    url: new URL(`http://localhost${url}`),
    res: { headers: new Headers(), status: 200 },
    node: {
      req: { headers, url, method },
      res: { setHeader: vi.fn(), getHeader: vi.fn(), appendHeader: vi.fn() },
    },
    headers: requestHeaders,
    context: {},
    path: url,
    _cookies: {},
  };
}

function createJsonPostEvent(path: string, body: unknown) {
  return createMockEvent({
    path,
    headers: { "content-type": "application/json" },
    request: new Request(`http://localhost${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
}

const showBuilderDisclosure = vi.hoisted(() => ({ value: false }));
vi.mock("./builder-signup-experiment.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./builder-signup-experiment.js")>()),
  prepareMagicLinkLandingBuilderSignup: vi.fn(
    async () => showBuilderDisclosure.value,
  ),
}));

describe("desktop magic-link landing page", () => {
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    originalEnv = { ...process.env };
    clearAuthPublicPathRegistry();
  });

  afterEach(() => {
    clearAuthPublicPathRegistry();
    resetAppConfigForTests();
    process.env = originalEnv;
    showBuilderDisclosure.value = false;
    vi.doUnmock("./better-auth-instance.js");
    vi.doUnmock("../db/client.js");
    vi.doUnmock("../org/context.js");
    vi.resetModules();
  });

  async function mount(auth?: unknown) {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("RESEND_API_KEY", "resend-example-key");
    const getSession = vi.fn(async () => null);
    vi.doMock("./better-auth-instance.js", () => ({
      getBetterAuth: vi.fn(
        async () =>
          auth ?? {
            handler: vi.fn(),
            api: {
              getSession,
              signInEmail: vi.fn(),
              signInMagicLink: vi.fn(async () => ({ status: true })),
              signUpEmail: vi.fn(),
              signOut: vi.fn(),
            },
          },
      ),
      getBetterAuthSync: vi.fn(() => ({ api: { getSession } })),
    }));
    vi.doMock("../db/client.js", () => ({
      getEnclosingTransactionDbExec: () => undefined,
      getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
      getRefusedLocalDatabaseSource: () => null,
      isLocalDatabase: () => true,
      retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
    }));
    vi.doMock("../org/context.js", () => ({
      resolveOrgIdForEmailViaEvent: vi.fn(async () => null),
    }));
    const { autoMountAuth } = await import("./auth.js");
    const use = vi.fn<(path: string, handler: Handler) => void>();
    await autoMountAuth({ use } as unknown as Parameters<
      typeof autoMountAuth
    >[0]);
    const handlerFor = (path: string): Handler => {
      const handler = use.mock.calls.find((call) => call[0] === path)?.[1];
      if (!handler) throw new Error(`No handler mounted at ${path}`);
      return handler;
    };
    return handlerFor;
  }

  async function landingPage(acceptLanguage?: string) {
    const handlerFor = await mount();
    const flow = (await handlerFor("/_agent-native/auth/magic-link")(
      createJsonPostEvent("/_agent-native/auth/magic-link", {
        email: "person@example.com",
        callbackURL: DESKTOP_CALLBACK_PATH,
      }),
    )) as { flowId: string; verifier: string };
    const response = (await handlerFor(
      "/_agent-native/auth/magic-link/desktop-landing",
    )(
      createMockEvent({
        path: "/_agent-native/auth/magic-link/desktop-landing",
        query: {
          token: "link-token",
          callbackURL:
            `${DESKTOP_CALLBACK_PATH}?flow_id=${flow.flowId}` +
            `&verifier=${flow.verifier}`,
        },
        ...(acceptLanguage
          ? { headers: { "accept-language": acceptLanguage } }
          : {}),
      }),
    )) as Response;
    return { response, html: await response.text() };
  }

  it("keeps the desktop exchange intact through Better Auth's first sign-in redirect", async () => {
    const { betterAuth } = await import("better-auth");
    const { memoryAdapter } = await import("better-auth/adapters/memory");
    const { magicLink } = await import("better-auth/plugins");
    let fields = new URLSearchParams();
    const auth = betterAuth({
      baseURL: "http://localhost",
      advanced: { disableOriginCheck: false },
      basePath: "/_agent-native/auth/ba",
      secret: "synthetic in-memory magic link fixture secret",
      database: memoryAdapter({
        user: [],
        session: [],
        account: [],
        verification: [],
      }),
      plugins: [
        magicLink({
          sendMagicLink: async ({ url }) => {
            fields = new URL(url).searchParams;
          },
        }),
      ],
    });
    const handlerFor = await mount(auth);
    const path = "/_agent-native/auth/magic-link";
    const flow = (await handlerFor(path)(
      createJsonPostEvent(path, {
        email: "first@example.com",
        callbackURL: DESKTOP_CALLBACK_PATH,
      }),
    )) as { flowId: string; verifier: string };
    const landing = path + "/desktop-landing";
    const response = (await handlerFor(landing)(
      createMockEvent({
        path: landing,
        request: new Request("http://localhost" + landing, {
          method: "POST",
          body: fields,
        }),
      }),
    )) as Response;
    expect(response.status).toBe(302);
    const signupLocation = response.headers.get("location");
    assert.isString(signupLocation);
    const signup = new URL(signupLocation);
    expect(signup.pathname).toBe(path + "/new-user");
    const next = (await handlerFor(signup.pathname)(
      createMockEvent({
        path: signup.pathname,
        query: Object.fromEntries(signup.searchParams),
      }),
    )) as Response;
    const nextLocation = next.headers.get("location");
    assert.isString(nextLocation);
    const callback = new URL(nextLocation, signup);
    expect(callback.pathname).toBe(DESKTOP_CALLBACK_PATH);
    expect(callback.searchParams.get("flow_id") === flow.flowId).toBe(true);
    expect(callback.searchParams.get("verifier") === flow.verifier).toBe(true);
  });

  it("renders the styled, localized confirmation page instead of raw HTML", async () => {
    const { response, html } = await landingPage();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toContain(
      "style-src 'nonce-",
    );
    const nonce = html.match(/<style nonce="([^"]+)">/)?.[1];
    expect(nonce).toBeTruthy();
    expect(response.headers.get("content-security-policy")).toContain(
      `style-src 'nonce-${nonce}'`,
    );
    expect(html).toContain('<main class="auth-card">');
    expect(html).toContain("<h1>Confirm this email link</h1>");
    expect(html).toContain(
      "Some email security checks open links automatically.",
    );
    expect(html).toContain('<button type="submit">Continue</button>');
    expect(html).toContain('name="token" value="link-token"');
    expect(html).not.toContain('class="legal-note"');

    const { html: spanish } = await landingPage("es");
    expect(spanish).toContain('<html lang="es-ES" dir="ltr">');

    const { html: arabic } = await landingPage("ar");
    expect(arabic).toMatch(/<html lang="ar[^"]*" dir="rtl">/);
    expect(spanish).toContain("Confirma este enlace de correo");
  });

  it("shows the Builder sign-up terms when the link creates a Builder account", async () => {
    showBuilderDisclosure.value = true;
    const { html } = await landingPage();
    expect(html).toContain('class="legal-note"');
    expect(html).toContain("You also create a Builder.io account");
    expect(html).toContain("Privacy Policy");
  });
});
