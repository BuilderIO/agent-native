import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import {
  createAnthropicEngine,
  ANTHROPIC_CAPABILITIES,
  ANTHROPIC_DEFAULT_MODEL,
} from "./anthropic-engine.js";
import { SYSTEM_PROMPT_CACHE_SPLIT } from "./prompt-cache.js";
import {
  createProviderToolNameMap,
  PROVIDER_TOOL_NAME_MAX_LENGTH,
} from "./tool-name.js";
import type { EngineStreamOptions } from "./types.js";

async function collectEvents(iterable: AsyncIterable<any>) {
  const events: any[] = [];
  for await (const e of iterable) {
    events.push(e);
  }
  return events;
}

async function captureRequestParams(opts: EngineStreamOptions): Promise<any> {
  const finalMsg = {
    content: [{ type: "text", text: "ok" }],
    stop_reason: "end_turn",
    usage: { input_tokens: 1, output_tokens: 1 },
  };
  const mockStream = {
    [Symbol.asyncIterator]: async function* () {},
    finalMessage: vi.fn().mockResolvedValue(finalMsg),
  };
  const streamSpy = vi.fn().mockReturnValue(mockStream);
  vi.doMock("@anthropic-ai/sdk", () => ({
    default: class MockAnthropic {
      messages = { stream: streamSpy };
    },
  }));
  vi.resetModules();
  const { createAnthropicEngine: freshCreate } =
    await import("./anthropic-engine.js");
  const engine = freshCreate({ apiKey: "test" });
  await collectEvents(engine.stream(opts));
  vi.doUnmock("@anthropic-ai/sdk");
  expect(streamSpy).toHaveBeenCalledTimes(1);
  return streamSpy.mock.calls[0][0];
}

describe("createAnthropicEngine", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock("@anthropic-ai/sdk");
    vi.stubEnv("AGENT_PROMPT_CACHE_TTL", "1h");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("creates engine with correct metadata", () => {
    const engine = createAnthropicEngine({ apiKey: "test-key" });
    expect(engine.name).toBe("anthropic");
    expect(engine.defaultModel).toBe(ANTHROPIC_DEFAULT_MODEL);
    expect(engine.capabilities).toMatchObject(ANTHROPIC_CAPABILITIES);
  });

  it("sends owned tool-result images as bytes to Anthropic", async () => {
    const imageData =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
    const imageUrl =
      "https://cdn.builder.io/api/v1/image/assets%2Fspace-test%2Fanthropic-shot";
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(Buffer.from(imageData, "base64"), {
            status: 200,
            headers: { "content-type": "image/png" },
          }),
      ),
    );

    const params = await captureRequestParams({
      model: "claude-sonnet-5",
      systemPrompt: "",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "tool-result",
              toolCallId: "call_1",
              toolName: "take-design-screenshot",
              toolInput: "{}",
              content: "Captured the page.",
              images: [{ url: imageUrl }],
            },
          ],
        },
      ],
      tools: [],
      abortSignal: new AbortController().signal,
    });

    expect(JSON.stringify(params.messages)).toContain(imageData);
    expect(JSON.stringify(params.messages)).not.toContain(imageUrl);
  });

  async function captureClientOptions(
    config: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const clientOptions: Record<string, unknown>[] = [];
    const mockStream = {
      [Symbol.asyncIterator]: async function* () {},
      finalMessage: vi.fn().mockResolvedValue({
        content: [{ type: "text", text: "ok" }],
        stop_reason: "end_turn",
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
    };
    vi.doMock("@anthropic-ai/sdk", () => ({
      default: class MockAnthropic {
        messages = { stream: vi.fn().mockReturnValue(mockStream) };
        constructor(options: Record<string, unknown>) {
          clientOptions.push(options);
        }
      },
    }));
    vi.resetModules();
    const { createAnthropicEngine: freshCreate } =
      await import("./anthropic-engine.js");
    await collectEvents(
      freshCreate(config).stream({
        model: ANTHROPIC_DEFAULT_MODEL,
        systemPrompt: "",
        messages: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
        tools: [],
        abortSignal: new AbortController().signal,
      }),
    );
    vi.doUnmock("@anthropic-ai/sdk");
    expect(clientOptions).toHaveLength(1);
    return clientOptions[0];
  }

  it("sends a non-deployment key to Anthropic, not a host-injected ANTHROPIC_BASE_URL", async () => {
    vi.stubEnv("ANTHROPIC_BASE_URL", "https://gateway.example.invalid");
    const options = await captureClientOptions({ apiKey: "user-key" });
    expect(options.baseURL).toBe("https://api.anthropic.com");
  });

  it("lets the deployment's own key follow the deployment ANTHROPIC_BASE_URL", async () => {
    vi.stubEnv("ANTHROPIC_BASE_URL", "https://proxy.example.invalid");
    // Deployment credential eligibility depends on the runtime (production
    // flags, database), so pin it rather than inherit the test machine's.
    vi.doMock(
      "../../server/credential-provider.js",
      async (importOriginal) => ({
        ...(await importOriginal<
          typeof import("../../server/credential-provider.js")
        >()),
        readDeployCredentialEnv: (key: string) =>
          key === "ANTHROPIC_API_KEY" ? "deployment-key" : undefined,
      }),
    );
    try {
      const options = await captureClientOptions({});
      expect(options.apiKey).toBe("deployment-key");
      expect(options.baseURL).toBeUndefined();
    } finally {
      vi.doUnmock("../../server/credential-provider.js");
    }
  });

  it.each(["end_turn", "refusal"] as const)(
    "streams SDK chunks and preserves stop reason %s",
    async (reason) => {
      const finalMsg = {
        content: [{ type: "text", text: "Hello, world!" }],
        stop_reason: reason,
        usage: { input_tokens: 20, output_tokens: 10 },
      };

      const chunks = [
        {
          type: "content_block_start",
          index: 0,
          content_block: { type: "text", text: "" },
        },
        {
          type: "content_block_delta",
          index: 0,
          delta: { type: "text_delta", text: "Hello, " },
        },
        {
          type: "content_block_delta",
          index: 0,
          delta: { type: "text_delta", text: "world!" },
        },
        {
          type: "message_delta",
          delta: { stop_reason: reason },
          usage: { output_tokens: 10 },
        },
        { type: "message_stop" },
      ];

      const mockStream = {
        [Symbol.asyncIterator]: async function* () {
          for (const chunk of chunks) yield chunk;
        },
        finalMessage: vi.fn().mockResolvedValue(finalMsg),
      };

      vi.doMock("@anthropic-ai/sdk", () => ({
        default: class MockAnthropic {
          messages = { stream: vi.fn().mockReturnValue(mockStream) };
        },
      }));

      vi.resetModules();
      const { createAnthropicEngine: freshCreate } =
        await import("./anthropic-engine.js");
      const engine = freshCreate({ apiKey: "test" });

      const opts: EngineStreamOptions = {
        model: "claude-haiku-4-5-20251001",
        systemPrompt: "You are helpful.",
        messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
        tools: [],
        abortSignal: new AbortController().signal,
      };

      const events = await collectEvents(engine.stream(opts));
      const textDeltas = events.filter((e) => e.type === "text-delta");
      const texts = textDeltas.map((event) => event.text).join("");
      expect(texts).toBe("Hello, world!");

      const stopEvent = events.find((e) => e.type === "stop");
      expect(stopEvent).toBeDefined();
      expect(stopEvent?.reason).toBe(reason);

      vi.doUnmock("@anthropic-ai/sdk");
    },
  );

  it("reports the whole prompt in inputTokens, cache included", async () => {
    const finalMsg = {
      content: [{ type: "text", text: "ok" }],
      stop_reason: "end_turn",
      usage: {
        input_tokens: 3,
        output_tokens: 285,
        cache_read_input_tokens: 36_734,
        cache_creation_input_tokens: 5_701,
      },
    };
    const mockStream = {
      [Symbol.asyncIterator]: async function* () {},
      finalMessage: vi.fn().mockResolvedValue(finalMsg),
    };
    vi.doMock("@anthropic-ai/sdk", () => ({
      default: class MockAnthropic {
        messages = { stream: vi.fn().mockReturnValue(mockStream) };
      },
    }));
    vi.resetModules();
    const { createAnthropicEngine: freshCreate } =
      await import("./anthropic-engine.js");

    const events = await collectEvents(
      freshCreate({ apiKey: "test" }).stream({
        model: "claude-haiku-4-5-20251001",
        systemPrompt: "You are helpful.",
        messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
        tools: [],
        abortSignal: new AbortController().signal,
      }),
    );

    const usage = events.find((e) => e.type === "usage");
    expect(usage?.inputTokens).toBe(42_438);
    expect(usage?.cacheReadTokens).toBe(36_734);
    expect(usage?.cacheWriteTokens).toBe(5_701);
    expect(
      usage.inputTokens - usage.cacheReadTokens - usage.cacheWriteTokens,
    ).toBe(3);

    vi.doUnmock("@anthropic-ai/sdk");
  });

  async function usageEventFor(usage: Record<string, unknown>) {
    const mockStream = {
      [Symbol.asyncIterator]: async function* () {},
      finalMessage: vi.fn().mockResolvedValue({
        content: [{ type: "text", text: "ok" }],
        stop_reason: "end_turn",
        usage,
      }),
    };
    vi.doMock("@anthropic-ai/sdk", () => ({
      default: class MockAnthropic {
        messages = { stream: vi.fn().mockReturnValue(mockStream) };
      },
    }));
    vi.resetModules();
    const { createAnthropicEngine: freshCreate } =
      await import("./anthropic-engine.js");
    const events = await collectEvents(
      freshCreate({ apiKey: "test" }).stream({
        model: "claude-haiku-4-5-20251001",
        systemPrompt: "You are helpful.",
        messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
        tools: [],
        abortSignal: new AbortController().signal,
      }),
    );
    vi.doUnmock("@anthropic-ai/sdk");
    return events.find((e) => e.type === "usage");
  }

  it("reports how much of the cache write used the 1h TTL", async () => {
    const usage = await usageEventFor({
      input_tokens: 3,
      output_tokens: 285,
      cache_read_input_tokens: 36_734,
      cache_creation_input_tokens: 5_701,
      cache_creation: {
        ephemeral_5m_input_tokens: 1_201,
        ephemeral_1h_input_tokens: 4_500,
      },
    });
    expect(usage).toMatchObject({
      inputTokens: 42_438,
      cacheWriteTokens: 5_701,
      cacheWrite1hTokens: 4_500,
    });
  });

  it("derives the write total from the per-TTL counts when the aggregate is missing", async () => {
    const usage = await usageEventFor({
      input_tokens: 3,
      output_tokens: 1,
      cache_creation_input_tokens: null,
      cache_creation: {
        ephemeral_5m_input_tokens: 10,
        ephemeral_1h_input_tokens: 20,
      },
    });
    expect(usage).toMatchObject({
      inputTokens: 33,
      cacheWriteTokens: 30,
      cacheWrite1hTokens: 20,
    });
  });

  it("omits the 1h count when the API reports no 1h writes", async () => {
    const withBreakdown = await usageEventFor({
      input_tokens: 3,
      output_tokens: 1,
      cache_creation_input_tokens: 10,
      cache_creation: {
        ephemeral_5m_input_tokens: 10,
        ephemeral_1h_input_tokens: 0,
      },
    });
    const withoutBreakdown = await usageEventFor({
      input_tokens: 3,
      output_tokens: 1,
      cache_creation_input_tokens: 10,
    });
    expect(withBreakdown).not.toHaveProperty("cacheWrite1hTokens");
    expect(withoutBreakdown).not.toHaveProperty("cacheWrite1hTokens");
    expect(withoutBreakdown.cacheWriteTokens).toBe(10);
  });

  it("adds a moving cache breakpoint on the last user message's last content block", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "You are helpful.",
      messages: [
        { role: "user", content: [{ type: "text", text: "First" }] },
        { role: "assistant", content: [{ type: "text", text: "Reply" }] },
        {
          role: "user",
          content: [
            { type: "text", text: "Part one" },
            { type: "text", text: "Part two" },
          ],
        },
      ],
      tools: [],
      abortSignal: new AbortController().signal,
    });

    const messages = requestParams.messages;
    expect(messages[0].content[0].cache_control).toBeUndefined();
    expect(messages[1].content[0].cache_control).toBeUndefined();
    expect(messages[2].content[0].cache_control).toBeUndefined();
    expect(messages[2].content[1].cache_control).toEqual({
      type: "ephemeral",
    });
    expect(requestParams.system[0].cache_control).toEqual({
      type: "ephemeral",
      ttl: "1h",
    });
  });

  it("caches the stable prefix for 1h and leaves the moving breakpoint at the default TTL", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [
        {
          name: "a",
          description: "a",
          inputSchema: { type: "object", properties: {} },
        },
        {
          name: "b",
          description: "b",
          inputSchema: { type: "object", properties: {} },
        },
      ],
      abortSignal: new AbortController().signal,
    });

    expect(requestParams.system[0].cache_control).toEqual({
      type: "ephemeral",
      ttl: "1h",
    });
    expect(requestParams.tools[0].cache_control).toBeUndefined();
    expect(requestParams.tools[1].cache_control).toEqual({
      type: "ephemeral",
      ttl: "1h",
    });
    expect(requestParams.messages[0].content[0].cache_control).toEqual({
      type: "ephemeral",
    });
  });

  it("puts the tools breakpoint on the last non-deferred tool and never on a deferred one", async () => {
    const inputSchema = { type: "object" as const, properties: {} };
    const requestParams = await captureRequestParams({
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [
        { name: "a", description: "a", inputSchema },
        { name: "b", description: "b", inputSchema },
        { name: "c", description: "c", inputSchema, deferLoading: true },
      ],
      abortSignal: new AbortController().signal,
    });

    expect(requestParams.tools[0].cache_control).toBeUndefined();
    expect(requestParams.tools[1].cache_control).toEqual({
      type: "ephemeral",
      ttl: "1h",
    });
    expect(requestParams.tools[2]).toMatchObject({
      name: "c",
      defer_loading: true,
    });
    expect(requestParams.tools[2].cache_control).toBeUndefined();
  });

  it("sends tool references under the same provider names as the tools, even when long names collide", async () => {
    const inputSchema = { type: "object" as const, properties: {} };
    const longName = `${"x".repeat(PROVIDER_TOOL_NAME_MAX_LENGTH)}-tool`;
    const alias = createProviderToolNameMap([
      { name: longName, description: "d", inputSchema },
    ]).toProvider.get(longName);
    if (alias === undefined) throw new Error("expected a long-name alias");
    const requestParams = await captureRequestParams({
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "You are helpful.",
      messages: [
        { role: "user", content: [{ type: "text", text: "Hi" }] },
        {
          role: "assistant",
          content: [
            { type: "tool-call", id: "tc-1", name: "tool-search", input: {} },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "tool-result",
              toolCallId: "tc-1",
              toolName: "tool-search",
              toolInput: "{}",
              content: "Loaded matching tool schemas",
              toolReferences: [longName],
            },
          ],
        },
      ],
      tools: [
        { name: alias, description: "short", inputSchema },
        {
          name: longName,
          description: "long",
          inputSchema,
          deferLoading: true,
        },
      ],
      abortSignal: new AbortController().signal,
    });

    const sentLong = requestParams.tools[1].name;
    expect(sentLong).not.toBe(alias);
    expect(requestParams.messages[2].content[0].content[1]).toEqual({
      type: "tool_reference",
      tool_name: sentLong,
    });
  });

  it("sends every deferred tool even when they outnumber the eager tool cap", async () => {
    const inputSchema = { type: "object" as const, properties: {} };
    const requestParams = await captureRequestParams({
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [
        { name: "a", description: "a", inputSchema },
        ...Array.from({ length: 300 }, (_, index) => ({
          name: `deferred-${index}`,
          description: "d",
          inputSchema,
          deferLoading: true,
        })),
      ],
      abortSignal: new AbortController().signal,
    });

    expect(requestParams.tools).toHaveLength(301);
    expect(requestParams.tools[0].cache_control).toBeDefined();
    expect(requestParams.tools[300].defer_loading).toBe(true);
  });

  it("adds no tools breakpoint when every tool is deferred", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [
        {
          name: "a",
          description: "a",
          inputSchema: { type: "object", properties: {} },
          deferLoading: true,
        },
      ],
      abortSignal: new AbortController().signal,
    });

    expect(requestParams.tools[0].defer_loading).toBe(true);
    expect(requestParams.tools[0].cache_control).toBeUndefined();
  });

  it("splits the system prompt at the cache sentinel so only the stable prefix carries the breakpoint", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-haiku-4-5-20251001",
      systemPrompt: `stable${SYSTEM_PROMPT_CACHE_SPLIT}volatile`,
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
    });

    expect(requestParams.system).toEqual([
      {
        type: "text",
        text: "stable",
        cache_control: { type: "ephemeral", ttl: "1h" },
      },
      { type: "text", text: "volatile" },
    ]);
    expect(
      requestParams.system
        .map((b: any) => b.text)
        .join("")
        .includes(SYSTEM_PROMPT_CACHE_SPLIT),
    ).toBe(false);
  });

  it("places the message breakpoint on the last user message even when the thread ends with an assistant turn", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "You are helpful.",
      messages: [
        { role: "user", content: [{ type: "text", text: "Hi" }] },
        { role: "assistant", content: [{ type: "text", text: "Draft" }] },
      ],
      tools: [],
      abortSignal: new AbortController().signal,
    });

    const messages = requestParams.messages;
    expect(messages[0].content[0].cache_control).toEqual({
      type: "ephemeral",
    });
    expect(messages[1].content[0].cache_control).toBeUndefined();
  });

  it("threads the model id into the max_tokens ceiling (128K-capable models)", async () => {
    const base: EngineStreamOptions = {
      model: "claude-opus-4-8",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
      maxOutputTokens: 128_000,
    };
    const highParams = await captureRequestParams(base);
    expect(highParams.max_tokens).toBe(128_000);
    const lowParams = await captureRequestParams({
      ...base,
      model: "claude-haiku-4-5-20251001",
    });
    expect(lowParams.max_tokens).toBe(64_000);
  });

  it("clamps an explicit large thinking budget so it leaves headroom under max_tokens", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-opus-4-8",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
      maxOutputTokens: 32_000,
      providerOptions: {
        anthropic: {
          thinking: { type: "enabled", budgetTokens: 100_000 },
        },
      },
    });

    expect(requestParams.max_tokens).toBe(32_000);
    expect(requestParams.thinking.budget_tokens).toBeLessThan(32_000);
    expect(
      requestParams.max_tokens - requestParams.thinking.budget_tokens,
    ).toBeGreaterThanOrEqual(8000);
  });

  it("leaves a small, already-safe thinking budget unchanged", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-opus-4-8",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
      maxOutputTokens: 32_000,
      providerOptions: {
        anthropic: {
          thinking: { type: "enabled", budgetTokens: 2_000 },
        },
      },
    });

    expect(requestParams.thinking.budget_tokens).toBe(2_000);
  });

  it("adds no cache_control anywhere when cacheControl is disabled", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
      providerOptions: { anthropic: { cacheControl: false } },
    });

    expect(requestParams.system[0].cache_control).toBeUndefined();
    expect(requestParams.messages[0].content[0].cache_control).toBeUndefined();
  });

  it.each([429, 529])(
    "tags upstream %i backpressure with a structured status so retries kick in",
    async (status) => {
      class MockRateLimitError extends Error {
        status = status;
        constructor() {
          super(`${status} status code (no body)`);
        }
      }
      const mockStream = {
        [Symbol.asyncIterator]: async function* () {
          throw new MockRateLimitError();
        },
        finalMessage: vi.fn(),
      };
      vi.doMock("@anthropic-ai/sdk", () => ({
        default: class MockAnthropic {
          messages = { stream: vi.fn().mockReturnValue(mockStream) };
        },
      }));

      vi.resetModules();
      const { createAnthropicEngine: freshCreate } =
        await import("./anthropic-engine.js");
      const engine = freshCreate({ apiKey: "test" });
      const opts: EngineStreamOptions = {
        model: "claude-haiku-4-5-20251001",
        systemPrompt: "Test",
        messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
        tools: [],
        abortSignal: new AbortController().signal,
      };

      const events: any[] = [];
      await expect(async () => {
        for await (const e of engine.stream(opts)) events.push(e);
      }).rejects.toThrow();

      const stopEvent = events.find((e) => e.type === "stop");
      expect(stopEvent?.reason).toBe("error");
      expect(stopEvent?.error).toBe(`${status} status code (no body)`);
      expect(stopEvent?.errorCode).toBe(`http_${status}`);
      expect(stopEvent?.statusCode).toBe(status);

      vi.doUnmock("@anthropic-ai/sdk");
    },
  );

  it("tags Anthropic APIConnectionError as provider_network_error", async () => {
    class MockConnectionError extends Error {
      constructor() {
        super("Connection error.");
        this.name = "APIConnectionError";
      }
    }
    const mockStream = {
      [Symbol.asyncIterator]: async function* () {
        throw new MockConnectionError();
      },
      finalMessage: vi.fn(),
    };
    vi.doMock("@anthropic-ai/sdk", () => ({
      default: class MockAnthropic {
        messages = { stream: vi.fn().mockReturnValue(mockStream) };
      },
    }));

    vi.resetModules();
    const { createAnthropicEngine: freshCreate } =
      await import("./anthropic-engine.js");
    const engine = freshCreate({ apiKey: "test" });
    const opts: EngineStreamOptions = {
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "Test",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
    };

    const events: any[] = [];
    await expect(async () => {
      for await (const e of engine.stream(opts)) events.push(e);
    }).rejects.toThrow("Connection error.");

    const stopEvent = events.find((e) => e.type === "stop");
    expect(stopEvent?.reason).toBe("error");
    expect(stopEvent?.error).toBe("Connection error.");
    expect(stopEvent?.errorCode).toBe("provider_network_error");
    expect(stopEvent?.providerRetryable).toBe(true);

    vi.doUnmock("@anthropic-ai/sdk");
  });

  it("records the cause chain behind a bare 'Connection error.' without changing its classification", async () => {
    class MockConnectionError extends Error {
      constructor(cause: unknown) {
        super("Connection error.", { cause });
        this.name = "APIConnectionError";
      }
    }
    const socket = Object.assign(new Error("other side closed"), {
      code: "UND_ERR_SOCKET",
    });
    const mockStream = {
      [Symbol.asyncIterator]: async function* () {
        throw new MockConnectionError(
          new Error("fetch failed", { cause: socket }),
        );
      },
      finalMessage: vi.fn(),
    };
    vi.doMock("@anthropic-ai/sdk", () => ({
      default: class MockAnthropic {
        messages = { stream: vi.fn().mockReturnValue(mockStream) };
      },
    }));

    vi.resetModules();
    const { createAnthropicEngine: freshCreate } =
      await import("./anthropic-engine.js");
    const engine = freshCreate({ apiKey: "test" });
    const opts: EngineStreamOptions = {
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "Test",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
    };

    const events: any[] = [];
    await expect(async () => {
      for await (const e of engine.stream(opts)) events.push(e);
    }).rejects.toThrow("Connection error.");

    const stopEvent = events.find((e) => e.type === "stop");
    expect(stopEvent?.error).toBe(
      "Connection error. (cause: fetch failed <- UND_ERR_SOCKET other side closed)",
    );
    expect(stopEvent?.errorCode).toBe("provider_network_error");
    expect(stopEvent?.providerRetryable).toBe(true);

    vi.doUnmock("@anthropic-ai/sdk");
  });

  it("caps the SDK's own retry layer so it does not multiply the loop's retries", async () => {
    const constructorArgs: any[] = [];
    const mockStream = {
      [Symbol.asyncIterator]: async function* () {},
      finalMessage: vi.fn().mockResolvedValue({
        content: [{ type: "text", text: "ok" }],
        stop_reason: "end_turn",
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
    };
    vi.doMock("@anthropic-ai/sdk", () => ({
      default: class MockAnthropic {
        messages = { stream: vi.fn().mockReturnValue(mockStream) };
        constructor(args: any) {
          constructorArgs.push(args);
        }
      },
    }));

    vi.resetModules();
    const { createAnthropicEngine: freshCreate } =
      await import("./anthropic-engine.js");
    const engine = freshCreate({ apiKey: "test" });
    await collectEvents(
      engine.stream({
        model: "claude-haiku-4-5-20251001",
        systemPrompt: "Test",
        messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
        tools: [],
        abortSignal: new AbortController().signal,
      }),
    );

    expect(constructorArgs[0]?.maxRetries).toBe(1);

    vi.doUnmock("@anthropic-ai/sdk");
  });

  it("stream emits stop with error when API key is missing", async () => {
    const engine = createAnthropicEngine({});
    const opts: EngineStreamOptions = {
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "Test",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
    };

    const events = await collectEvents(engine.stream(opts));
    const stopEvent = events.find((e) => e.type === "stop");
    expect(stopEvent?.reason).toBe("error");
    expect(stopEvent?.error).toContain("Settings > Agent > AI providers");
    expect(stopEvent?.error).not.toContain("ANTHROPIC_API_KEY");
    expect(stopEvent?.errorCode).toBe("missing_credentials");
  });

  it("does not use deploy-level Anthropic keys when env fallback is disabled", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-deploy");
    const engine = createAnthropicEngine({ allowEnvFallback: false });
    const opts: EngineStreamOptions = {
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "Test",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
    };

    const events = await collectEvents(engine.stream(opts));
    const stopEvent = events.find((e) => e.type === "stop");
    expect(stopEvent?.reason).toBe("error");
    expect(stopEvent?.errorCode).toBe("missing_credentials");
  });

  it("keeps adaptive thinking and sends no effort when none is chosen", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-sonnet-5",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
    });

    expect(requestParams.thinking).toMatchObject({
      type: "adaptive",
      display: "summarized",
    });
    expect(requestParams).not.toHaveProperty("output_config");
  });

  it("lets the API drop a thinking block bound to a changed tool list", async () => {
    const run = async (model: string) => {
      const finalMsg = {
        content: [{ type: "text", text: "ok" }],
        stop_reason: "end_turn",
        usage: { input_tokens: 1, output_tokens: 1 },
      };
      const streamSpy = vi.fn().mockReturnValue({
        [Symbol.asyncIterator]: async function* () {},
        finalMessage: vi.fn().mockResolvedValue(finalMsg),
      });
      vi.doMock("@anthropic-ai/sdk", () => ({
        default: class MockAnthropic {
          messages = { stream: streamSpy };
        },
      }));
      vi.resetModules();
      const { createAnthropicEngine: freshCreate } =
        await import("./anthropic-engine.js");
      await collectEvents(
        freshCreate({ apiKey: "test" }).stream({
          model,
          systemPrompt: "You are helpful.",
          messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
          tools: [],
          abortSignal: new AbortController().signal,
        }),
      );
      vi.doUnmock("@anthropic-ai/sdk");
      return streamSpy.mock.calls[0];
    };

    const [params, requestOptions] = await run("claude-sonnet-5-5");
    expect(params.thinking.block_binding).toEqual({
      prefix_mismatch_behavior: "drop_block",
    });
    expect(requestOptions.headers["anthropic-beta"]).toBe(
      "thinking-binding-controls-2026-08-01",
    );

    const [oldParams, oldOptions] = await run("claude-sonnet-4-6");
    expect(oldParams.thinking).toEqual({ type: "adaptive" });
    expect(oldOptions.headers).toBeUndefined();
  });

  it("asks for summarized thinking only where the default omits it", async () => {
    const thinkingFor = async (model: string) =>
      (
        await captureRequestParams({
          model,
          systemPrompt: "You are helpful.",
          messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
          tools: [],
          abortSignal: new AbortController().signal,
          reasoningEffort: "high",
        })
      ).thinking;

    for (const model of [
      "claude-sonnet-5-5",
      "claude-opus-5-5",
      "claude-opus-4-7",
      "claude-fable-5-1",
    ]) {
      expect(await thinkingFor(model)).toMatchObject({
        type: "adaptive",
        display: "summarized",
      });
    }
    // These already summarize and reject the field.
    for (const model of ["claude-opus-4-6", "claude-sonnet-4-6"]) {
      expect(await thinkingFor(model)).toEqual({ type: "adaptive" });
    }
  });

  it("leaves a manual-thinking model's provider default alone when no effort is chosen", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
    });

    expect(requestParams.thinking).toBeUndefined();
    expect(requestParams).not.toHaveProperty("output_config");
  });

  it("uses manual thinking for Claude Haiku 4.5 instead of adaptive thinking", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
      maxOutputTokens: 32_000,
      reasoningEffort: "high",
    });

    expect(requestParams.thinking).toEqual({
      type: "enabled",
      budget_tokens: 8_000,
    });
    expect(requestParams.output_config).toBeUndefined();
  });

  it("uses adaptive thinking for Claude Haiku 5.5", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-haiku-5-5",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
      reasoningEffort: "medium",
    });

    expect(requestParams.thinking).toMatchObject({
      type: "adaptive",
      display: "summarized",
    });
    expect(requestParams.output_config).toEqual({ effort: "medium" });
    expect(requestParams.temperature).toBeUndefined();
  });

  it("does not enable thinking by default for a non-reasoning model", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-3-5-haiku-20241022",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
    });

    expect(requestParams.thinking).toBeUndefined();
  });

  it("keeps explicit high effort behavior (adaptive thinking + output_config)", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-sonnet-5",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
      reasoningEffort: "high",
    });

    expect(requestParams.thinking).toMatchObject({
      type: "adaptive",
      display: "summarized",
    });
    expect(requestParams.output_config).toEqual({ effort: "high" });
  });

  it("does not default to thinking when effort is explicitly none", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-sonnet-5",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
      reasoningEffort: "none",
    });

    expect(requestParams.thinking).toBeUndefined();
    expect(requestParams.output_config).toBeUndefined();
  });

  it("respects an explicit providerOptions.anthropic.thinking config instead of defaulting", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-sonnet-5",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
      maxOutputTokens: 32_000,
      providerOptions: {
        anthropic: {
          thinking: { type: "enabled", budgetTokens: 4_000 },
        },
      },
    });

    expect(requestParams.thinking).toEqual({
      type: "enabled",
      budget_tokens: 4_000,
    });
    expect(requestParams.output_config).toBeUndefined();
  });
});

describe("createAnthropicEngine model dispatch guard", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock("@anthropic-ai/sdk");
  });

  it("does not open the provider stream when the dispatch guard denies it", async () => {
    const streamSpy = vi.fn();
    vi.doMock("@anthropic-ai/sdk", () => ({
      default: class MockAnthropic {
        messages = { stream: streamSpy };
      },
    }));
    vi.resetModules();
    const { createAnthropicEngine: freshCreate } =
      await import("./anthropic-engine.js");
    const beforeModelDispatch = vi.fn(async <T>(_dispatch: () => T) => ({
      started: false as const,
    }));
    const onModelDispatchStarted = vi.fn();
    const clearTimeoutSpy = vi.spyOn(globalThis, "clearTimeout");

    try {
      await collectEvents(
        freshCreate({ apiKey: "test-key" }).stream({
          model: ANTHROPIC_DEFAULT_MODEL,
          systemPrompt: "",
          messages: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
          tools: [],
          abortSignal: new AbortController().signal,
          beforeModelDispatch,
          onModelDispatchStarted,
        }),
      );

      expect(beforeModelDispatch).toHaveBeenCalledOnce();
      expect(streamSpy).not.toHaveBeenCalled();
      expect(onModelDispatchStarted).not.toHaveBeenCalled();
      expect(clearTimeoutSpy).toHaveBeenCalledOnce();
    } finally {
      clearTimeoutSpy.mockRestore();
      vi.doUnmock("@anthropic-ai/sdk");
    }
  });
});

describe("createAnthropicEngine first-event deadline", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock("@anthropic-ai/sdk");
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("aborts with a retryable network error when the stream produces no chunks within 120s", async () => {
    let capturedSignal: AbortSignal | undefined;
    const mockStream = {
      [Symbol.asyncIterator]: async function* () {
        await new Promise((_resolve, reject) => {
          if (capturedSignal?.aborted) {
            reject(capturedSignal.reason ?? new Error("aborted"));
            return;
          }
          capturedSignal?.addEventListener(
            "abort",
            () => reject(capturedSignal!.reason ?? new Error("aborted")),
            { once: true },
          );
        });
      },
      finalMessage: vi.fn(),
    };
    const streamSpy = vi.fn((_params: any, opts: any) => {
      capturedSignal = opts?.signal;
      return mockStream;
    });
    vi.doMock("@anthropic-ai/sdk", () => ({
      default: class MockAnthropic {
        messages = { stream: streamSpy };
      },
    }));

    vi.resetModules();
    const { createAnthropicEngine: freshCreate } =
      await import("./anthropic-engine.js");
    const engine = freshCreate({ apiKey: "test" });
    vi.useFakeTimers();

    const opts: EngineStreamOptions = {
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
    };

    const events: any[] = [];
    let settledEarly = false;
    const runPromise = (async () => {
      for await (const e of engine.stream(opts)) events.push(e);
    })();
    void runPromise
      .catch(() => {})
      .then(() => {
        settledEarly = true;
      });

    await vi.advanceTimersByTimeAsync(119_000);
    expect(settledEarly).toBe(false);

    await vi.advanceTimersByTimeAsync(1_000);
    await expect(runPromise).rejects.toThrow();

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("error");
    expect(stop?.errorCode).toBe("provider_network_error");
    expect(stop?.providerRetryable).toBe(true);
    expect(stop?.error).toContain("120s");

    vi.doUnmock("@anthropic-ai/sdk");
  });

  it("does not abort once the stream has produced a chunk", async () => {
    const finalMsg = {
      content: [{ type: "text", text: "Hello" }],
      stop_reason: "end_turn",
      usage: { input_tokens: 5, output_tokens: 2 },
    };
    const mockStream = {
      [Symbol.asyncIterator]: async function* () {
        yield {
          type: "content_block_start",
          index: 0,
          content_block: { type: "text", text: "" },
        };
        yield {
          type: "content_block_delta",
          index: 0,
          delta: { type: "text_delta", text: "Hello" },
        };
      },
      finalMessage: vi.fn().mockResolvedValue(finalMsg),
    };
    vi.doMock("@anthropic-ai/sdk", () => ({
      default: class MockAnthropic {
        messages = { stream: vi.fn().mockReturnValue(mockStream) };
      },
    }));

    vi.resetModules();
    const { createAnthropicEngine: freshCreate } =
      await import("./anthropic-engine.js");
    const engine = freshCreate({ apiKey: "test" });

    const events = await collectEvents(
      engine.stream({
        model: "claude-haiku-4-5-20251001",
        systemPrompt: "You are helpful.",
        messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
        tools: [],
        abortSignal: new AbortController().signal,
      }),
    );

    const stop = events.find((e) => e.type === "stop");
    expect(stop?.reason).toBe("end_turn");
    expect(stop?.errorCode).toBeUndefined();
    expect(mockStream.finalMessage).toHaveBeenCalledTimes(1);

    vi.doUnmock("@anthropic-ai/sdk");
  });
});

describe("createAnthropicEngine streamed tool-input reconciliation", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.doUnmock("@anthropic-ai/sdk");
  });

  afterEach(() => {
    vi.doUnmock("@anthropic-ai/sdk");
  });

  async function runToolInputStream(
    argsDeltas: string[],
    finalContent: unknown[],
  ) {
    const mockStream = {
      [Symbol.asyncIterator]: async function* () {
        yield {
          type: "content_block_start",
          index: 0,
          content_block: {
            type: "tool_use",
            id: "toolu_01",
            name: "create_document",
          },
        };
        for (const partial_json of argsDeltas) {
          yield {
            type: "content_block_delta",
            index: 0,
            delta: { type: "input_json_delta", partial_json },
          };
        }
        yield { type: "message_stop" };
      },
      finalMessage: vi.fn().mockResolvedValue({
        content: finalContent,
        stop_reason: "tool_use",
        usage: { input_tokens: 1, output_tokens: 1 },
      }),
    };
    vi.doMock("@anthropic-ai/sdk", () => ({
      default: class MockAnthropic {
        messages = { stream: vi.fn().mockReturnValue(mockStream) };
      },
    }));
    vi.resetModules();
    const { createAnthropicEngine: freshCreate } =
      await import("./anthropic-engine.js");
    return collectEvents(
      freshCreate({ apiKey: "test" }).stream({
        model: "claude-haiku-4-5-20251001",
        systemPrompt: "You are helpful.",
        messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
        tools: [],
        abortSignal: new AbortController().signal,
      }),
    );
  }

  it("assembles a tool call from multiple argument deltas when the final message omits it", async () => {
    const events = await runToolInputStream(
      ['{"title":"Q', '3 plan"', "}"],
      [],
    );

    expect(events.find((e) => e.type === "tool-call")).toEqual({
      type: "tool-call",
      id: "toolu_01",
      name: "create_document",
      input: { title: "Q3 plan" },
    });
    expect(
      events.find((e) => e.type === "assistant-content")?.parts,
    ).toContainEqual({
      type: "tool-call",
      id: "toolu_01",
      name: "create_document",
      input: { title: "Q3 plan" },
    });
  });

  it("reports a tool call truncated mid-arguments as an in-band tool-call error", async () => {
    const events = await runToolInputStream(['{"title":"Q'], []);

    expect(events.find((e) => e.type === "tool-call-error")).toMatchObject({
      id: "toolu_01",
      name: "create_document",
      input: '{"title":"Q',
    });
    expect(events.some((e) => e.type === "tool-call")).toBe(false);
  });

  it("leaves a tool call the final message already carries alone", async () => {
    const events = await runToolInputStream(
      ['{"title":"Q3 plan"}'],
      [
        {
          type: "tool_use",
          id: "toolu_01",
          name: "create_document",
          input: { title: "Q3 plan" },
        },
      ],
    );

    expect(events.some((e) => e.type === "tool-call")).toBe(false);
    expect(events.some((e) => e.type === "tool-call-error")).toBe(false);
    expect(events.find((e) => e.type === "assistant-content")?.parts).toEqual([
      {
        type: "tool-call",
        id: "toolu_01",
        name: "create_document",
        input: { title: "Q3 plan" },
      },
    ]);
  });

  it("recovers complete streamed arguments when the final message carries an empty input", async () => {
    const input = {
      id: "ext-1",
      operation: "edit",
      payloadJson: "{}",
    };
    const events = await runToolInputStream(
      [JSON.stringify(input)],
      [
        {
          type: "tool_use",
          id: "toolu_01",
          name: "create_document",
          input: {},
        },
      ],
    );

    expect(events.some((e) => e.type === "tool-call")).toBe(false);
    expect(events.find((e) => e.type === "assistant-content")?.parts).toEqual([
      {
        type: "tool-call",
        id: "toolu_01",
        name: "create_document",
        input,
      },
    ]);
  });

  it("omits temperature when the request carries thinking", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-sonnet-5",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
      temperature: 0,
    });

    expect(requestParams.thinking).toMatchObject({
      type: "adaptive",
      display: "summarized",
    });
    expect(requestParams.temperature).toBeUndefined();
    expect("temperature" in requestParams).toBe(false);
  });

  it("keeps temperature when thinking is off and the model still accepts it", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-haiku-4-5-20251001",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
      temperature: 0,
      reasoningEffort: "none",
    });

    expect(requestParams.thinking).toBeUndefined();
    expect(requestParams.temperature).toBe(0);
  });

  it("omits temperature on models that dropped the sampling parameters", async () => {
    const requestParams = await captureRequestParams({
      model: "claude-opus-4-8",
      systemPrompt: "You are helpful.",
      messages: [{ role: "user", content: [{ type: "text", text: "Hi" }] }],
      tools: [],
      abortSignal: new AbortController().signal,
      temperature: 0,
      reasoningEffort: "none",
    });

    expect(requestParams.thinking).toBeUndefined();
    expect("temperature" in requestParams).toBe(false);
  });
});
