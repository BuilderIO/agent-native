import { EventEmitter } from "node:events";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GATEWAY_UNAVAILABLE_VISITOR_MESSAGE } from "../agent/engine/credential-errors.js";
import { scopeAppStateSessionId } from "../application-state/session-id.js";
import { sessionResolutionFailure } from "./session-resolution-errors.js";

const getOrgContext = vi.hoisted(() => vi.fn());
const hasForbiddenOrgScope = vi.hoisted(() => vi.fn(() => false));
const hasOrgScopeResolutionUnavailable = vi.hoisted(() => vi.fn(() => false));
const appStateGet = vi.hoisted(() => vi.fn(async () => null));

const state = vi.hoisted(() => ({
  hasGatewayCredential: false,
  status: 0,
  provider: "builder" as string,
  secrets: {} as Record<string, string>,
  orgVoiceProvider: null as string | null,
  orgVoiceProviderError: null as Error | null,
  transcript: null as string | null,
  parts: null as Array<{ name: string; data: Buffer; type?: string }> | null,
}));
const getSession = vi.hoisted(() =>
  vi.fn(async (..._args: unknown[]) => null as { email: string } | null),
);

vi.mock("h3", () => ({
  defineEventHandler: (handler: any) => handler,
  getMethod: () => "POST",
  getRequestHeader: (event: any, name: string) => event.headers?.[name],
  readMultipartFormData: vi.fn(async (event: any) => {
    // Node's IncomingMessage emits `close` as soon as its body is fully
    // read, while the client is still waiting for the response.
    event?.node?.req?.emit?.("close");
    if (state.parts) return state.parts;
    return [
      { name: "provider", data: Buffer.from(state.provider) },
      state.transcript === null
        ? { name: "audio", data: Buffer.from([1, 2, 3]), type: "audio/webm" }
        : { name: "text", data: Buffer.from(state.transcript) },
    ];
  }),
  setResponseStatus: (_event: unknown, status: number) => {
    state.status = status;
  },
}));

vi.mock("./auth.js", () => ({ getSession }));
vi.mock("../org/context.js", () => ({
  getOrgContext,
  hasForbiddenOrgScope,
  hasOrgScopeResolutionUnavailable,
}));
vi.mock("../application-state/store.js", () => ({ appStateGet }));
vi.mock("../agent/engine/builder-engine.js", () => ({
  createBuilderEngine: () => ({ stream: () => [] }),
}));
vi.mock("./request-context.js", () => ({
  runWithRequestContext: async (_ctx: unknown, fn: () => Promise<unknown>) =>
    fn(),
  getRequestContext: () => undefined,
  getRequestUserEmail: () => undefined,
}));
vi.mock("./credential-provider.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./credential-provider.js")>()),
  resolveSecret: async (key: string) => state.secrets[key] ?? null,
  resolveSecretDetailed: async (key: string) =>
    state.secrets[key]
      ? {
          value: state.secrets[key],
          lookupFailed: false,
          source: "user",
          scopeId: "owner@example.com",
        }
      : { value: null, lookupFailed: false },
  resolveHasBuilderGatewayCredential: async () => state.hasGatewayCredential,
}));

const readServiceProviderChoice = vi.hoisted(() =>
  vi.fn(async (_service: string, _options?: unknown) => {
    if (state.orgVoiceProviderError) throw state.orgVoiceProviderError;
    return state.orgVoiceProvider;
  }),
);
vi.mock("./service-providers.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./service-providers.js")>()),
  readServiceProviderChoice,
}));

const transcribeWithBuilder = vi.hoisted(() => vi.fn());
vi.mock("../transcription/builder-transcription.js", () => ({
  transcribeWithBuilder,
}));

const { createTranscribeVoiceHandler, localTranscribeBaseUrl } =
  await import("./transcribe-voice.js");

async function post(event: unknown = { node: {} }) {
  const handler = createTranscribeVoiceHandler() as unknown as (
    event: unknown,
  ) => Promise<{ text?: string; error?: string }>;
  return handler(event);
}

describe("transcribe-voice Builder provider gate", () => {
  beforeEach(() => {
    getOrgContext.mockReset().mockResolvedValue(null);
    hasForbiddenOrgScope.mockReset().mockReturnValue(false);
    hasOrgScopeResolutionUnavailable.mockReset().mockReturnValue(false);
    appStateGet.mockClear();
    getSession.mockResolvedValue(null);
    state.status = 0;
    state.provider = "builder";
    state.secrets = {};
    delete process.env.BUILDER_GATEWAY_TOKEN;
    delete process.env.FUSION_ENVIRONMENT;
    delete process.env.FUSION_ENV_ORIGIN;
    delete process.env.VITE_FUSION_ENV_ORIGIN;
    transcribeWithBuilder.mockReset();
    transcribeWithBuilder.mockResolvedValue({
      text: "hello",
      language: "en",
      durationSeconds: 1,
      segments: [],
    });
  });

  it.each([
    { code: "57014", status: 503 },
    { code: "42501", status: 500 },
  ])(
    "propagates org failure $code before voice work",
    async ({ code, status }) => {
      const cause = Object.assign(new Error("Fake membership failure"), {
        code,
      });
      const error = sessionResolutionFailure(cause);
      getOrgContext.mockRejectedValue(error);
      getSession.mockResolvedValue({ email: "member@example.test" });
      await expect(post()).rejects.toBe(error);
      expect(error).toMatchObject({ statusCode: status, cause });
      expect(transcribeWithBuilder).not.toHaveBeenCalled();
      expect(readServiceProviderChoice).not.toHaveBeenCalled();
    },
  );

  it("reads voice prefs from the active org's app-state session", async () => {
    state.hasGatewayCredential = true;
    state.parts = [{ name: "text", data: Buffer.from("hello") }];
    getSession.mockResolvedValue({ email: "Member@Example.test" });
    getOrgContext.mockResolvedValue({ orgId: "org-a" });

    try {
      await post();
    } finally {
      state.parts = null;
    }

    expect(appStateGet).toHaveBeenCalledWith(
      scopeAppStateSessionId("member@example.test", "org-a"),
      "voice-transcription-prefs",
    );
  });

  it.each([
    ["forbidden", hasForbiddenOrgScope],
    ["unavailable", hasOrgScopeResolutionUnavailable],
  ])(
    "does not read personal voice prefs when org scope is %s",
    async (_label, predicate) => {
      state.hasGatewayCredential = true;
      state.parts = [{ name: "text", data: Buffer.from("hello") }];
      getSession.mockResolvedValue({ email: "member@example.test" });
      getOrgContext.mockResolvedValue({ orgId: null });
      predicate.mockReturnValue(true);

      try {
        await post();
      } finally {
        state.parts = null;
      }

      expect(appStateGet).not.toHaveBeenCalled();
    },
  );

  it("transcribes through the gateway lane on a credits-only deployment", async () => {
    state.hasGatewayCredential = true;
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";

    await expect(post()).resolves.toEqual({ text: "hello" });
    expect(transcribeWithBuilder).toHaveBeenCalledTimes(1);
  });

  it("accepts a native session bearer without browser origin headers", async () => {
    state.hasGatewayCredential = true;
    getSession.mockResolvedValue({ email: "native@example.com" });
    vi.stubEnv("NODE_ENV", "production");
    const event = {
      headers: { authorization: "Bearer test-native-session" },
      node: {},
    };
    try {
      await expect(post(event)).resolves.toEqual({ text: "hello" });
      expect(getSession).toHaveBeenCalledWith(event);
      expect(transcribeWithBuilder).toHaveBeenCalledOnce();
    } finally {
      getSession.mockResolvedValue(null);
      vi.unstubAllEnvs();
    }
  });

  it("accepts the desktop app's request that WebKit marks cross-site", async () => {
    state.hasGatewayCredential = true;
    getSession.mockResolvedValue({ email: "native@example.com" });
    vi.stubEnv("NODE_ENV", "production");
    const event = {
      headers: {
        host: "clips.example.com",
        origin: "tauri://localhost",
        "sec-fetch-site": "cross-site",
        authorization: "Bearer test-native-session",
      },
      node: {},
    };
    try {
      await expect(post(event)).resolves.toEqual({ text: "hello" });
      expect(transcribeWithBuilder).toHaveBeenCalledOnce();
    } finally {
      getSession.mockResolvedValue(null);
      vi.unstubAllEnvs();
    }
  });

  it("rejects a web page's cross-site request", async () => {
    const event = {
      headers: {
        host: "clips.example.com",
        origin: "https://evil.example",
        "sec-fetch-site": "cross-site",
      },
      node: {},
    };
    await expect(post(event)).resolves.toEqual({
      error: "Cross-origin request rejected",
    });
    expect(state.status).toBe(403);
    expect(transcribeWithBuilder).not.toHaveBeenCalled();
  });

  it("gives a visitor the one line when no lane resolves on a credits site", async () => {
    state.hasGatewayCredential = false;
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";

    await expect(post()).resolves.toEqual({
      error: GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
    });
    expect(state.status).toBe(400);
    expect(transcribeWithBuilder).not.toHaveBeenCalled();
  });

  it("keeps the diagnosable copy for an owner with no credits lane", async () => {
    state.hasGatewayCredential = false;

    const result = await post();
    expect(result.error).toContain("Builder.io is not connected");
    expect(result.error).toContain("Settings");
  });

  it("hides an upstream gateway failure behind the one visitor line", async () => {
    state.hasGatewayCredential = true;
    process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    transcribeWithBuilder.mockRejectedValue(
      new Error("Builder transcription failed (403 Forbidden): revoked token"),
    );

    await expect(post()).resolves.toEqual({
      error: GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
    });
    expect(state.status).toBe(502);
  });

  describe("auto provider chain", () => {
    beforeEach(() => {
      state.provider = "auto";
      state.hasGatewayCredential = true;
      process.env.BUILDER_GATEWAY_TOKEN = "btk-site-token";
    });

    it("hides the gateway's credits sentence behind the one visitor line", async () => {
      transcribeWithBuilder.mockRejectedValue(
        new Error("Builder transcription failed (402): credits exhausted"),
      );

      await expect(post()).resolves.toEqual({
        error: GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
      });
      expect(state.status).toBe(402);
    });

    it("hides the upstream error and the owner's env-var setup behind it too", async () => {
      transcribeWithBuilder.mockRejectedValue(
        new Error(
          "Builder transcription failed (403 Forbidden): revoked token",
        ),
      );

      await expect(post()).resolves.toEqual({
        error: GATEWAY_UNAVAILABLE_VISITOR_MESSAGE,
      });
      expect(state.status).toBe(502);
    });

    it("keeps the owner's diagnosable copy off a credits deployment", async () => {
      delete process.env.BUILDER_GATEWAY_TOKEN;
      transcribeWithBuilder.mockRejectedValue(
        new Error(
          "Builder transcription failed (403 Forbidden): revoked token",
        ),
      );

      const result = await post();
      expect(result.error).toContain("revoked token");
      expect(result.error).toContain("GOOGLE_GENERATIVE_AI_API_KEY");
      expect(state.status).toBe(502);
    });
  });
});

describe("transcribe-voice Gemini key", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    state.status = 0;
    state.provider = "gemini";
    state.hasGatewayCredential = false;
    state.secrets = {};
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "hello there" }] } }],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ["GOOGLE_GENERATIVE_AI_API_KEY", "gemini-chat-key"],
    ["GEMINI_API_KEY", "gemini-legacy-key"],
  ])("transcribes with a Gemini key saved as %s", async (name, value) => {
    state.secrets = { [name]: value };

    await expect(post()).resolves.toEqual({ text: "hello there" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain(
      "/models/gemini-3.1-flash-lite:generateContent",
    );
    expect((init as RequestInit).headers).toMatchObject({
      "x-goog-api-key": value,
    });
  });

  it("names the canonical key when no Gemini key is saved", async () => {
    const result = await post();

    expect(state.status).toBe(400);
    expect(result.error).toContain("GOOGLE_GENERATIVE_AI_API_KEY");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("transcribe-voice text cleanup", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    state.status = 0;
    state.hasGatewayCredential = false;
    state.secrets = { OPENAI_API_KEY: "sk-test", GROQ_API_KEY: "gsk-test" };
    fetchMock.mockReset();
    fetchMock.mockImplementation(
      async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: "Cleaned." } }] }),
          { status: 200 },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    state.parts = null;
    vi.unstubAllGlobals();
  });

  function cleanupRequest(provider: string) {
    state.parts = [
      { name: "provider", data: Buffer.from(provider) },
      { name: "text", data: Buffer.from("uh cleaned") },
    ];
  }

  function sentBody(): Record<string, unknown> {
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    return JSON.parse(String(init?.body));
  }

  it("asks OpenAI without temperature, which its cleanup model refuses", async () => {
    cleanupRequest("openai");

    await expect(post()).resolves.toEqual({ text: "Cleaned." });
    const body = sentBody();
    expect(body).not.toHaveProperty("temperature");
    expect(body.reasoning_effort).toBe("none");
  });

  it("keeps temperature 0 for Groq", async () => {
    cleanupRequest("groq");

    await expect(post()).resolves.toEqual({ text: "Cleaned." });
    const body = sentBody();
    expect(body.temperature).toBe(0);
    expect(body.reasoning_effort).toBe("low");
  });
});

describe("transcribe-voice organization Voice input choice", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    state.status = 0;
    state.provider = "auto";
    state.hasGatewayCredential = true;
    state.secrets = {
      GOOGLE_GENERATIVE_AI_API_KEY: "gemini-test-key",
      GROQ_API_KEY: "gsk-test-key",
      OPENAI_API_KEY: "sk-test-key",
    };
    state.orgVoiceProvider = null;
    state.orgVoiceProviderError = null;
    readServiceProviderChoice.mockClear();
    transcribeWithBuilder.mockReset();
    transcribeWithBuilder.mockResolvedValue({ text: "from builder" });
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url: string | URL | Request) =>
      String(url).includes("generativelanguage.googleapis.com")
        ? new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: "from gemini" }] } }],
            }),
            { status: 200 },
          )
        : new Response(
            JSON.stringify({
              text: String(url).includes("groq") ? "from groq" : "from openai",
            }),
            { status: 200 },
          ),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps Builder.io first when the organization hasn't chosen", async () => {
    await expect(post()).resolves.toEqual({ text: "from builder" });
    expect(readServiceProviderChoice).toHaveBeenCalledWith("voice", {
      orgId: null,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses Groq first when the organization chooses Groq", async () => {
    state.orgVoiceProvider = "groq";

    await expect(post()).resolves.toEqual({ text: "from groq" });
    expect(transcribeWithBuilder).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]![0])).toContain("api.groq.com");
  });

  it("uses OpenAI before Builder.io and Gemini when chosen", async () => {
    state.orgVoiceProvider = "openai";

    await expect(post()).resolves.toEqual({ text: "from openai" });
    expect(transcribeWithBuilder).not.toHaveBeenCalled();
    expect(String(fetchMock.mock.calls[0]![0])).toContain("api.openai.com");
  });

  it("falls back to the default order when the chosen provider has no key", async () => {
    state.orgVoiceProvider = "groq";
    delete state.secrets.GROQ_API_KEY;

    await expect(post()).resolves.toEqual({ text: "from builder" });
  });

  it("falls through a failed Gemini choice to the rest of the chain", async () => {
    state.orgVoiceProvider = "gemini";
    fetchMock.mockImplementationOnce(
      async () => new Response("overloaded", { status: 503 }),
    );

    await expect(post()).resolves.toEqual({ text: "from builder" });
  });

  it("leaves a member's own single-provider choice alone", async () => {
    state.provider = "gemini";
    state.orgVoiceProvider = "groq";

    await expect(post()).resolves.toEqual({ text: "from gemini" });
    expect(readServiceProviderChoice).not.toHaveBeenCalled();
  });

  it("fails loudly when the organization's choice can't be read", async () => {
    state.orgVoiceProviderError = new Error("settings store unavailable");

    const result = await post();
    expect(state.status).toBe(503);
    expect(result.error).toContain("voice input provider");
    expect(transcribeWithBuilder).not.toHaveBeenCalled();
  });
});

describe("transcribe-voice transcript cleanup request", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    state.status = 0;
    state.transcript = "um hello there";
    state.hasGatewayCredential = false;
    state.secrets = {
      GROQ_API_KEY: "gsk-test-key",
      OPENAI_API_KEY: "sk-test-key",
    };
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "Hello there." } }],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    state.transcript = null;
    state.secrets = {};
    vi.unstubAllGlobals();
  });

  function sentRequest() {
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    const body: Record<string, unknown> = JSON.parse(
      String((init as RequestInit).body),
    );
    return { url: String(url), body };
  }

  it("asks Groq's gpt-oss model for low reasoning effort", async () => {
    state.provider = "groq";

    await expect(post()).resolves.toEqual({ text: "Hello there." });
    const { url, body } = sentRequest();
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect(body.model).toBe("openai/gpt-oss-120b");
    expect(body.reasoning_effort).toBe("low");
  });

  it("asks OpenAI's cleanup model for no reasoning effort", async () => {
    state.provider = "openai";

    await expect(post()).resolves.toEqual({ text: "Hello there." });
    const { url, body } = sentRequest();
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect(body.reasoning_effort).toBe("none");
  });
});

describe("transcribe-voice client disconnect signal", () => {
  beforeEach(() => {
    state.status = 0;
    state.provider = "gemini";
    state.secrets = { GOOGLE_GENERATIVE_AI_API_KEY: "test-gemini-key" };
  });

  afterEach(() => {
    state.secrets = {};
    vi.unstubAllGlobals();
  });

  function stubGeminiFetch(onFetch?: () => void) {
    const signals: AbortSignal[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        onFetch?.();
        signals.push(init.signal as AbortSignal);
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "hello" }] } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }),
    );
    return signals;
  }

  it("keeps the provider call alive after the request body has been read", async () => {
    const signals = stubGeminiFetch();
    const client = new AbortController();

    await expect(
      post({
        node: { req: new EventEmitter() },
        req: { signal: client.signal },
      }),
    ).resolves.toEqual({ text: "hello" });

    expect(signals).toHaveLength(1);
    expect(signals[0]!.aborted).toBe(false);
  });

  it("aborts the provider call when the client disconnects", async () => {
    const client = new AbortController();
    const signals = stubGeminiFetch(() => client.abort());

    await post({
      node: { req: new EventEmitter() },
      req: { signal: client.signal },
    });

    expect(signals).toHaveLength(1);
    expect(signals[0]!.aborted).toBe(true);
  });
});

describe("transcribe-voice local loopback engine", () => {
  const ENV = "AGENT_NATIVE_LOCAL_TRANSCRIBE_URL";

  beforeEach(() => {
    state.status = 0;
    state.provider = "auto";
    state.secrets = {};
    state.hasGatewayCredential = false;
    delete process.env[ENV];
  });

  afterEach(() => {
    delete process.env[ENV];
    vi.unstubAllGlobals();
  });

  it("uses the local engine when configured on loopback", async () => {
    process.env[ENV] = "http://127.0.0.1:8787";
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        urls.push(String(url));
        return new Response(JSON.stringify({ text: "local hello" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }),
    );

    await expect(post()).resolves.toEqual({ text: "local hello" });
    expect(urls).toEqual(["http://127.0.0.1:8787/transcribe"]);
  });

  it("ignores a non-loopback URL and never contacts it", async () => {
    process.env[ENV] = "https://engine.example.com";
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        urls.push(String(url));
        throw new Error("unexpected fetch");
      }),
    );

    const result = await post();
    expect(urls.some((url) => url.includes("engine.example.com"))).toBe(false);
    expect(result.error).toBeTruthy();
  });

  it("falls through to the provider chain when the local engine fails", async () => {
    process.env[ENV] = "http://127.0.0.1:8787";
    state.provider = "gemini";
    state.secrets = { GOOGLE_GENERATIVE_AI_API_KEY: "test-gemini-key" };
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        urls.push(String(url));
        if (String(url).startsWith("http://127.0.0.1:8787")) {
          return new Response("engine down", { status: 502 });
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "gemini hello" }] } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }),
    );

    await expect(post()).resolves.toEqual({ text: "gemini hello" });
    expect(urls[0]).toBe("http://127.0.0.1:8787/transcribe");
    expect(urls.some((url) => url.includes("generativelanguage"))).toBe(true);
  });
});

describe("localTranscribeBaseUrl loopback boundary", () => {
  const ENV = "AGENT_NATIVE_LOCAL_TRANSCRIBE_URL";
  afterEach(() => {
    delete process.env[ENV];
  });

  it("accepts loopback hosts and strips the trailing slash", () => {
    for (const value of [
      "http://localhost:8787/",
      "http://127.0.0.1:8787",
      "http://[::1]:8787/engine/",
    ]) {
      process.env[ENV] = value;
      expect(localTranscribeBaseUrl()).toBeTruthy();
    }
    process.env[ENV] = "http://127.0.0.1:8787/";
    expect(localTranscribeBaseUrl()).toBe("http://127.0.0.1:8787");
  });

  it("refuses remote hosts, non-http schemes and invalid values", () => {
    for (const value of [
      "https://engine.example.com",
      "http://192.168.1.5:8787",
      "http://10.0.0.1:8787",
      "file:///tmp/engine",
      "not a url",
      "",
      "   ",
    ]) {
      process.env[ENV] = value;
      expect(localTranscribeBaseUrl()).toBeNull();
    }
    delete process.env[ENV];
    expect(localTranscribeBaseUrl()).toBeNull();
  });
});
