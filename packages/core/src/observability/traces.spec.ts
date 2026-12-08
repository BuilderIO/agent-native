import { afterEach, describe, it, expect, vi } from "vitest";

import { tagEngineLlmConnectionSource } from "../agent/engine/credential-owner.js";
import type { AgentEngine } from "../agent/engine/types.js";
import { IncompleteAgentRunError } from "../agent/run-errors.js";
import type { AgentChatEvent } from "../agent/types.js";
import { observabilityConfig } from "../app-config/observability.js";
import {
  registerTrackingProvider,
  unregisterTrackingProvider,
} from "../tracking/registry.js";
import type { TrackingEvent } from "../tracking/types.js";
import { registerObservabilityProvider } from "./otel-provider.js";
import { MAX_AI_CONTENT_BYTES } from "./posthog-ai.js";
import * as traceStore from "./store.js";
import * as traceRedaction from "./trace-redaction.js";
import { instrumentAgentLoop, redactSensitiveFields } from "./traces.js";
import {
  type AgentSpan,
  SPAN_STATUS_ERROR,
  SPAN_STATUS_OK,
  __resetAgentTracerCache,
  __setAgentTraceRuntimeForTests,
  __setAgentTracerForTests,
} from "./tracing.js";
import type { ObservabilityConfig } from "./types.js";

const DEFAULT_OBSERVABILITY_CONFIG: ObservabilityConfig = {
  ...observabilityConfig.parse({}),
  inferredSentimentEnabled: false,
  inferredSentimentSampleRate: 0,
};
const fakeAwsAccessKeyId = (prefix: "AKIA" | "ASIA") =>
  `${prefix}${"0".repeat(16)}`;

describe("redactSensitiveFields", () => {
  it("redacts top-level sensitive keys", () => {
    const out = redactSensitiveFields({
      authorization: "Bearer xyz",
      cookie: "session=abc",
      apiKey: "sk-123",
      api_key: "sk-456",
      "api-key": "sk-789",
      jwt: "eyJ.fake.jwt",
      providerJwt: "provider.jwt.value",
      client_secret: "client-secret-value",
      clientSecret: "client-secret-camel",
      googleClientSecret: "provider-client-secret",
      google_oauth_client_secret: "namespaced-client-secret",
      gcp_service_account_private_key: "service-account-private-key",
      providerPrivateKey: "provider-private-key",
      secretKey: "secret-key-value",
      workspaceSecretKey: "workspace-secret-key-value",
      signingKey: "signing-key-value",
      encryptionKey: "encryption-key-value",
      publicKey: "public-key-value",
      openaiApiKey: "provider-api-key",
      "request.headers.authorization": "Bearer nested-key",
      "x-goog-api-key": "provider-key",
      "Proxy-Authorization": "Basic proxy-credentials",
      subscriptionKey: "subscription-key",
      oauth_token: "oauth-token",
      oauthToken: "camel-oauth-token",
      googleOAuthToken: "provider-oauth-token",
      session_token: "session-token",
      providerSecret: "provider-secret-field",
      dbPassword: "database-password-field",
      aws_secret_access_key: "aws-secret-access-key-field",
      awsSecretAccessKey: "camel-aws-secret-access-key-field",
      private_key: "private-key-value",
      privateKey: "private-key-camel",
      password: "hunter2",
      secret: "shh",
      token: "tok",
      accessToken: "at",
      access_token: "at2",
      refreshToken: "rt",
      bearer: "br",
      benign: "keep me",
      url: "https://example.com",
    });
    expect(out).toEqual({
      authorization: "[REDACTED]",
      cookie: "[REDACTED]",
      apiKey: "[REDACTED]",
      api_key: "[REDACTED]",
      "api-key": "[REDACTED]",
      jwt: "[REDACTED]",
      providerJwt: "[REDACTED]",
      client_secret: "[REDACTED]",
      clientSecret: "[REDACTED]",
      googleClientSecret: "[REDACTED]",
      google_oauth_client_secret: "[REDACTED]",
      gcp_service_account_private_key: "[REDACTED]",
      providerPrivateKey: "[REDACTED]",
      secretKey: "[REDACTED]",
      workspaceSecretKey: "[REDACTED]",
      signingKey: "[REDACTED]",
      encryptionKey: "[REDACTED]",
      publicKey: "public-key-value",
      openaiApiKey: "[REDACTED]",
      "request.headers.authorization": "[REDACTED]",
      "x-goog-api-key": "[REDACTED]",
      "Proxy-Authorization": "[REDACTED]",
      subscriptionKey: "[REDACTED]",
      oauth_token: "[REDACTED]",
      oauthToken: "[REDACTED]",
      googleOAuthToken: "[REDACTED]",
      session_token: "[REDACTED]",
      providerSecret: "[REDACTED]",
      dbPassword: "[REDACTED]",
      aws_secret_access_key: "[REDACTED]",
      awsSecretAccessKey: "[REDACTED]",
      private_key: "[REDACTED]",
      privateKey: "[REDACTED]",
      password: "[REDACTED]",
      secret: "[REDACTED]",
      token: "[REDACTED]",
      accessToken: "[REDACTED]",
      access_token: "[REDACTED]",
      refreshToken: "[REDACTED]",
      bearer: "[REDACTED]",
      benign: "keep me",
      url: "https://example.com",
    });
  });

  it("matches case-insensitively", () => {
    const out = redactSensitiveFields({
      Authorization: "Bearer xyz",
      AUTHORIZATION: "Bearer abc",
      ApIkEy: "sk-mixed",
    });
    expect(out).toEqual({
      Authorization: "[REDACTED]",
      AUTHORIZATION: "[REDACTED]",
      ApIkEy: "[REDACTED]",
    });
  });

  it("recurses into nested objects and arrays", () => {
    const out = redactSensitiveFields({
      headers: { Authorization: "Bearer xyz", "X-Trace": "abc" },
      items: [
        { token: "t1", name: "alice" },
        { token: "t2", name: "bob" },
      ],
    });
    expect(out).toEqual({
      headers: { Authorization: "[REDACTED]", "X-Trace": "abc" },
      items: [
        { token: "[REDACTED]", name: "alice" },
        { token: "[REDACTED]", name: "bob" },
      ],
    });
  });

  it("does not mutate the original input", () => {
    const original = {
      authorization: "Bearer xyz",
      nested: { token: "tok" },
    };
    const out = redactSensitiveFields(original);
    expect(original.authorization).toBe("Bearer xyz");
    expect(original.nested.token).toBe("tok");
    expect(out).toEqual({
      authorization: "[REDACTED]",
      nested: { token: "[REDACTED]" },
    });
  });

  it("leaves non-matching keys with secret-shaped substrings alone", () => {
    const out = redactSensitiveFields({
      tokenizer: "bert",
      passwordHash: "hashed",
      secretsCount: 3,
    });
    expect(out).toEqual({
      tokenizer: "bert",
      passwordHash: "hashed",
      secretsCount: 3,
    });
  });

  it("passes through primitives and null untouched", () => {
    expect(redactSensitiveFields(null)).toBeNull();
    expect(redactSensitiveFields(42)).toBe(42);
    expect(redactSensitiveFields("plain string")).toBe("plain string");
    expect(redactSensitiveFields(true)).toBe(true);
    expect(redactSensitiveFields(undefined)).toBeUndefined();
  });

  it("redacts credentials inside string content", () => {
    const out = redactSensitiveFields({
      messages: [
        {
          role: "tool",
          content: '{"secretKey":"tool-result-secret"}',
        },
      ],
    });
    expect(out).toEqual({
      messages: [
        {
          role: "tool",
          content: '{"secretKey":"[REDACTED]"}',
        },
      ],
    });
  });

  it("redacts common connection-string fields and URI credentials", () => {
    const out = redactSensitiveFields({
      databaseUrl: "postgresql://alice:db-password@db.example/app",
      connectionString: "mysql://root:mysql-password@db.example/app",
      prompt: "DATABASE_URL=postgresql://alice:prompt-password@db.example/app",
      endpoint: "redis://:redis-password@cache.example",
    });
    expect(out).toEqual({
      databaseUrl: "[REDACTED]",
      connectionString: "[REDACTED]",
      prompt: "DATABASE_URL=[REDACTED]",
      endpoint: "redis://[REDACTED]@cache.example",
    });
  });

  it("tolerates circular references by emitting [Circular]", () => {
    const a: any = { token: "t1", name: "alice" };
    a.self = a;
    const out = redactSensitiveFields(a) as Record<string, unknown>;
    expect(out.token).toBe("[REDACTED]");
    expect(out.name).toBe("alice");
    expect(out.self).toBe("[Circular]");
  });
});

interface RecordedSpan {
  name: string;
  attributes: Record<string, string | number | boolean>;
  parent?: RecordedSpan;
  status?: { code: number; message?: string };
  startTime?: unknown;
  endTime?: unknown;
  ended: boolean;
}

function createRecordingTracer() {
  const spans: RecordedSpan[] = [];
  const spanRecords = new Map<AgentSpan, RecordedSpan>();
  const tracer = {
    startSpan(
      name: string,
      options?: {
        attributes?: Record<string, string | number | boolean>;
        startTime?: unknown;
      },
      context?: unknown,
    ): AgentSpan {
      const recorded: RecordedSpan = {
        name,
        attributes: { ...(options?.attributes ?? {}) },
        startTime: options?.startTime,
        parent: context ? spanRecords.get(context as AgentSpan) : undefined,
        ended: false,
      };
      const span: AgentSpan = {
        setAttribute(key, value) {
          recorded.attributes[key] = value;
        },
        setAttributes(attributes) {
          Object.assign(recorded.attributes, attributes);
        },
        setStatus(status) {
          recorded.status = status;
        },
        recordException() {},
        end(endTime) {
          recorded.endTime = endTime;
          recorded.ended = true;
        },
      };
      spans.push(recorded);
      spanRecords.set(span, recorded);
      return span;
    },
  };
  const runtime = {
    tracer,
    context: {
      active: () => null,
      with<T>(_context: unknown, callback: () => T): T {
        return callback();
      },
    },
    trace: {
      setSpan: (_context: unknown, span: AgentSpan) => span,
    },
  };
  return { tracer, spans, runtime };
}

function manualClock(startMs = 1_700_000_000_000) {
  const realNow = Date.now;
  let now = startMs;
  Date.now = () => now;
  const clock = {
    advance(ms: number) {
      now += ms;
    },
    restore() {
      Date.now = realNow;
    },
  };
  activeClock = clock;
  return clock;
}

let activeClock: { restore: () => void } | null = null;

describe("instrumentAgentLoop OpenTelemetry export", () => {
  afterEach(() => {
    activeClock?.restore();
    activeClock = null;
    __resetAgentTracerCache();
    unregisterTrackingProvider("qa-ai-generation");
    vi.restoreAllMocks();
  });

  it("reports an unplanned cut-off with its reason as a failed terminal state", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_trace" || event.name === "$ai_generation") {
          events.push(event);
        }
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "text", text: "partial" });
        send({ type: "auto_continue", reason: "no_progress" });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-cutoff-1",
      threadId: "thread-cutoff-1",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((r) => setTimeout(r, 0));

    const trace = events.find((event) => event.name === "$ai_trace");
    expect(trace).toBeDefined();
    expect(trace!.properties).toMatchObject({
      terminal_reason: "no_progress",
      $ai_is_error: true,
      $ai_error: expect.objectContaining({
        terminal_state: "failed",
        terminal_code: "no_progress",
        retryable: true,
      }),
    });

    expect(trace!.properties?.["$ai_error_type"]).toBe("no_progress");
    const generation = events.find((event) => event.name === "$ai_generation");
    expect(generation!.properties?.status).toBe("success");
    expect(generation!.properties?.["$ai_is_error"]).toBe(false);
    expect(generation!.properties).not.toHaveProperty("terminal_state");
  });

  it("finalizes run-level trace usage carried by incomplete-run errors", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_trace") events.push(event);
      },
    });
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);

    const usage = {
      inputTokens: 24,
      outputTokens: 8,
      cacheReadTokens: 5,
      cacheWriteTokens: 1,
      model: "claude-test",
      llmCalls: 2,
      usageReported: true,
    };
    const error = new IncompleteAgentRunError(
      {
        code: "run_budget_exhausted",
        message:
          "This run reached its continuation limit before it could finish.",
      },
      usage,
    );

    await expect(
      instrumentAgentLoop({
        runAgentLoop: async () => {
          throw error;
        },
        loopOpts: {
          engine: { name: "anthropic" },
          model: "claude-test",
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        } as any,
        runId: "run-incomplete-usage",
        threadId: "thread-incomplete-usage",
        userId: "user@example.com",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      }),
    ).rejects.toBe(error);

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(
      spans.find((span) => span.name === "invoke_agent")?.attributes,
    ).toMatchObject({
      "agent.llm_calls": 2,
      "gen_ai.usage.input_tokens": 24,
      "gen_ai.usage.output_tokens": 8,
    });
    expect(
      events.find((event) => event.name === "$ai_trace")?.properties,
    ).toMatchObject({
      input_tokens: 24,
      output_tokens: 8,
      llm_calls: 2,
    });
  });

  it.each([
    { turnId: "turn-ai-1", expected: "turn-ai-1" },
    { turnId: undefined, expected: undefined },
  ])(
    "carries the run's turn id on the AI trace and generation events only when known (turnId: $turnId)",
    async ({ turnId, expected }) => {
      const events: TrackingEvent[] = [];
      registerTrackingProvider({
        name: "qa-ai-generation",
        track(event) {
          if (event.name === "$ai_trace" || event.name === "$ai_generation") {
            events.push(event);
          }
        },
      });

      await instrumentAgentLoop({
        runAgentLoop: async ({ send }) => {
          send({ type: "text", text: "answer" });
          send({ type: "done" });
          return {
            inputTokens: 10,
            outputTokens: 5,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            model: "claude-test",
            usageReported: true,
          };
        },
        loopOpts: {
          engine: { name: "anthropic" },
          model: "claude-test",
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        } as any,
        runId: "run-turn-ai-1",
        threadId: "thread-turn-ai-1",
        turnId,
        userId: null,
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      });

      await new Promise((r) => setTimeout(r, 0));

      const traces = events.filter((event) => event.name === "$ai_trace");
      const generations = events.filter(
        (event) => event.name === "$ai_generation",
      );
      expect(traces).toHaveLength(1);
      expect(generations).toHaveLength(1);
      for (const event of [...traces, ...generations]) {
        expect(event.properties.turn_id).toBe(expected);
        expect(event.properties.$ai_trace_id).toBe("run-turn-ai-1");
        if (expected === undefined) {
          expect(event.properties).not.toHaveProperty("turn_id");
        }
      }
    },
  );

  it("carries the caller's span name and run metadata into LLM analytics", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_trace") events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async () => ({
        inputTokens: 1,
        outputTokens: 1,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        model: "claude-test",
        usageReported: true,
      }),
      loopOpts,
      runId: "run-named-1",
      threadId: "thread-named-1",
      userId: "alice@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      spanName: "background_automation_run",
      metadata: {
        automation: "daily-digest",
        trigger: "background_automation",
        nested: { dropped: true },
      },
    });

    await new Promise((r) => setTimeout(r, 0));

    const trace = events.find((event) => event.name === "$ai_trace");
    expect(trace!.properties).toMatchObject({
      $ai_span_name: "background_automation_run",
      run_automation: "daily-digest",
      run_trigger: "background_automation",
    });
    expect(trace!.properties).not.toHaveProperty("run_nested");
    expect(trace!.userId).toBe("alice@example.com");
  });

  it("does not let a trace-assembly failure change the run's own result", async () => {
    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: {
        get length() {
          throw new Error("assembly blew up");
        },
      },
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    const usage = await instrumentAgentLoop({
      runAgentLoop: async () => ({
        inputTokens: 1,
        outputTokens: 1,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        model: "claude-test",
        usageReported: true,
      }),
      loopOpts,
      runId: "run-assembly-throw",
      threadId: "thread-assembly-throw",
      userId: "alice@example.com",
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    expect(usage).toMatchObject({ model: "claude-test", inputTokens: 1 });
  });

  it("does not count a planned run_timeout boundary as an error", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_trace") events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "text", text: "partial" });
        send({ type: "auto_continue", reason: "run_timeout" });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-cutoff-2",
      threadId: "thread-cutoff-2",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((r) => setTimeout(r, 0));

    expect(events[0]!.properties).toMatchObject({
      terminal_reason: "run_timeout",
    });
    expect(events[0]!.properties.$ai_is_error).toBe(false);
    expect(events[0]!.properties.$ai_error).toBeUndefined();
  });

  it("emits a PostHog-compatible AI generation tracking event", async () => {
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);

    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-sonnet-4-5",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", tool: "read", input: { path: "x" } });
        send({ type: "tool_done", tool: "read", result: "ok" });
        return {
          inputTokens: 1_000_000,
          outputTokens: 100_000,
          cacheReadTokens: 1_000,
          cacheWriteTokens: 0,
          model: "claude-sonnet-4-5",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-ai-1",
      threadId: "thread-ai-1",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      experimentAssignments: [
        {
          experimentId: "question-intake-experiment",
          variantId: "no_questions",
        },
        {
          experimentId: "selected-experiment",
          variantId: "treatment",
        },
        {
          experimentId: "hosted-model-test",
          variantId: "gpt-5-6-luna",
        },
      ],
      singularExperimentAssignment: {
        experimentId: "selected-experiment",
        variantId: "treatment",
      },
      modelSelectionSource: "experiment",
    });

    await new Promise((r) => setTimeout(r, 0));

    expect(events).toHaveLength(1);
    const event = events[0]!;
    expect(event.name).toBe("$ai_generation");
    expect(event.userId).toBe("user@example.com");
    expect(event.properties).toMatchObject({
      source: "agent_observability",
      span_type: "llm_call",
      run_id: "run-ai-1",
      thread_id: "thread-ai-1",
      model: "claude-sonnet-4-5",
      provider: "anthropic",
      input_tokens: 1_000_000,
      output_tokens: 100_000,
      cache_read_tokens: 1_000,
      cache_write_tokens: 0,
      total_tokens: 1_100_000,
      status: "success",
      tool_calls: 1,
      successful_tools: 1,
      failed_tools: 0,
      tools: [
        {
          name: "read",
          started_offset_ms: expect.any(Number),
          duration_ms: expect.any(Number),
          status: "success",
          error_class: null,
        },
      ],
      tools_truncated: false,
      model_selection_source: "experiment",
      experiment_id: "selected-experiment",
      experiment_variant: "treatment",
      experiment_ids:
        "question-intake-experiment,selected-experiment,hosted-model-test",
      experiment_variants: "no_questions,treatment,gpt-5-6-luna",
      $ai_trace_id: "run-ai-1",
      $ai_session_id: "thread-ai-1",
      $ai_model: "claude-sonnet-4-5",
      $ai_provider: "anthropic",
      $ai_input_tokens: 1_000_000,
      $ai_output_tokens: 100_000,
      $ai_is_error: false,
      $ai_request_count: 1,
    });
    expect(event.properties?.cost_cents_x100).toEqual(expect.any(Number));
    const runSpan = spans.find((span) => span.name === "invoke_agent");
    expect(runSpan?.attributes).toMatchObject({
      "agent.experiment_id": "selected-experiment",
      "agent.experiment_variant": "treatment",
    });
    expect(event.properties?.cost_usd).toEqual(expect.any(Number));
    expect(event.properties?.["$ai_total_cost_usd"]).toEqual(
      expect.any(Number),
    );
    expect(event.properties?.["$ai_input"]).toBeUndefined();
    const choices = event.properties?.["$ai_output_choices"] as Array<{
      role: string;
      content?: unknown;
      tool_calls?: Array<{ function: { name: string; arguments?: unknown } }>;
    }>;
    expect(choices).toHaveLength(1);
    expect(choices[0].role).toBe("assistant");
    expect(choices[0]).not.toHaveProperty("content");
    expect(choices[0].tool_calls?.map((c) => c.function.name)).toEqual([
      "read",
    ]);
    expect(choices[0].tool_calls?.[0].function).not.toHaveProperty("arguments");
    expect(JSON.stringify(choices)).not.toContain("must-not-be-tracked");
  });

  it("exports messages when capturePrompts is on", async () => {
    const events: TrackingEvent[] = [];
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "Do not persist this system instruction.",
      tools: [
        { name: "search", description: "Search the docs", inputSchema: {} },
      ],
      messages: [{ role: "user", content: "original request" }],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };
    const userPrompt = `how do I deploy? ${fakeAwsAccessKeyId("AKIA")}`;

    await instrumentAgentLoop({
      runAgentLoop: async ({ send, onModelInput }) => {
        onModelInput?.([{ role: "user", content: userPrompt }]);
        send({ type: "text", text: "Run " });
        send({
          type: "text",
          text: `pnpm deploy. ${fakeAwsAccessKeyId("ASIA")}`,
        });
        return {
          inputTokens: 5,
          outputTokens: 3,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-content",
      threadId: "thread-content",
      userId: "user@example.com",
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events).toHaveLength(1);
    expect(events[0]?.properties?.["$ai_input"]).toEqual([
      { role: "user", content: "how do I deploy? [REDACTED]" },
    ]);
    expect(events[0]?.properties?.["$ai_output_choices"]).toEqual([
      { role: "assistant", content: "Run pnpm deploy. [REDACTED]" },
    ]);
    expect(events[0]?.properties).not.toHaveProperty("$ai_tools");
    const llmSpan = persistedSpans.find((span) => span.spanType === "llm_call");
    expect(llmSpan?.metadata).toEqual({
      input: [{ role: "user", content: "how do I deploy? [REDACTED]" }],
      output: [{ role: "assistant", content: "Run pnpm deploy. [REDACTED]" }],
    });
    expect(JSON.stringify(llmSpan?.metadata)).not.toContain(
      "Do not persist this system instruction.",
    );
  });

  it("redacts Slack and labeled webhook URLs from persisted assistant output", async () => {
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });

    const slackWebhook =
      "https://hooks.slack.com/services/T12345678/B12345678/secret-token";
    const labeledWebhook =
      "https://hooks.example.com/workspace/private-signing-token";

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        send({
          type: "text",
          text: `Slack ${slackWebhook}; webhookUrl: ${labeledWebhook}`,
        });
        send({ type: "model_stream", status: "end", reason: "end_turn" });
        return {
          inputTokens: 5,
          outputTokens: 3,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [{ role: "user", content: "send a notification" }],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-redacted-assistant-webhooks",
      threadId: "thread-redacted-assistant-webhooks",
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const llmSpan = persistedSpans.find((span) => span.spanType === "llm_call");
    expect(llmSpan?.metadata?.output).toEqual([
      {
        role: "assistant",
        content: "Slack [REDACTED]; webhookUrl: [REDACTED]",
      },
    ]);
    expect(JSON.stringify(llmSpan?.metadata)).not.toContain("secret-token");
    expect(JSON.stringify(llmSpan?.metadata)).not.toContain(
      "private-signing-token",
    );
  });

  it("redacts provider tokens, signed URLs, and JWTs from persisted prompts and output", async () => {
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });

    const providerTokens = [
      ["x", "oxb-", "FAKE", "-", "0".repeat(8)].join(""),
      ["x", "app-", "1-", "FAKE", "-", "0".repeat(8)].join(""),
      ["S", "G.", "FAKE", ".", "TOKEN"].join(""),
      ["p", "at-", "na1-", "FAKE", "-", "0".repeat(8)].join(""),
      ["github", "_pat_", "FAKE", "_", "0".repeat(8)].join(""),
      ["n", "pm_", "FAKE", "_", "0".repeat(8)].join(""),
    ];
    const sasSignature = ["FAKE", "SAS", "SIGNATURE"].join("-");
    const jwt = [
      ["ey", "J", "A".repeat(8)].join(""),
      "B".repeat(8),
      "C".repeat(8),
    ].join(".");
    const capturedText = `Tokens ${providerTokens.join(" ")} https://blob.example/item?sig=${sasSignature} jwt=${jwt}`;

    await instrumentAgentLoop({
      runAgentLoop: async ({ send, onModelInput }) => {
        onModelInput?.([{ role: "user", content: capturedText }]);
        send({ type: "model_stream", status: "start" });
        send({ type: "text", text: capturedText });
        send({ type: "model_stream", status: "end", reason: "end_turn" });
        return {
          inputTokens: 5,
          outputTokens: 3,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [{ role: "user", content: capturedText }],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-redacted-provider-content",
      threadId: "thread-redacted-provider-content",
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const llmSpan = persistedSpans.find((span) => span.spanType === "llm_call");
    const serializedMetadata = JSON.stringify(llmSpan?.metadata);
    expect(llmSpan?.metadata?.input).toEqual([
      {
        role: "user",
        content: `Tokens ${providerTokens.map(() => "[REDACTED]").join(" ")} https://blob.example/item?sig=[REDACTED] jwt=[REDACTED]`,
      },
    ]);
    expect(llmSpan?.metadata?.output).toEqual([
      {
        role: "assistant",
        content: `Tokens ${providerTokens.map(() => "[REDACTED]").join(" ")} https://blob.example/item?sig=[REDACTED] jwt=[REDACTED]`,
      },
    ]);
    for (const secret of [...providerTokens, sasSignature, jwt]) {
      expect(serializedMetadata).not.toContain(secret);
    }
  });

  it("redacts provider errors before persistence, tracking, and OTel export", async () => {
    const events: TrackingEvent[] = [];
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        events.push(event);
      },
    });

    const providerToken = "synthetic-provider-token";
    const urlPassword = "synthetic-url-password";
    const signedUrlSecret = "synthetic-signed-signature";
    const webhookSecret = "FAKEWEBHOOKSECRET";
    const providerError =
      `Provider rejected api_key=sk-proj-FAKE000000000000 token=${providerToken} ` +
      `https://alice:${urlPassword}@provider.example/v1?sig=${signedUrlSecret} ` +
      `webhookUrl=https://hooks.slack.com/services/T00000000/B00000000/${webhookSecret}`;

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        throw new Error(providerError);
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-redacted-provider-error",
      threadId: "thread-redacted-provider-error",
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    }).catch(() => {});

    await new Promise((resolve) => setTimeout(resolve, 0));

    const llmSpan = persistedSpans.find((span) => span.spanType === "llm_call");
    const parentSpan = persistedSpans.find(
      (span) => span.spanType === "agent_run",
    );
    const event = events.find((entry) => entry.name === "$ai_generation");
    const otelModelSpan = spans.find((span) => span.name.startsWith("chat "));
    const otelRunSpan = spans.find((span) => span.name === "invoke_agent");
    expect(llmSpan?.errorMessage).toContain("[REDACTED]");
    expect(parentSpan?.errorMessage).toContain("[REDACTED]");
    expect(event?.properties).not.toHaveProperty("error_message");
    expect(
      (event?.properties?.["$ai_error"] as { message: string })?.message,
    ).toBe("Agent run failed (unknown)");
    expect(otelModelSpan?.status?.message).toBe("Agent run failed (unknown)");
    expect(otelRunSpan?.status?.message).toBe("Agent run failed (unknown)");
    const serialized = JSON.stringify({ persistedSpans, events, spans });
    for (const secret of [
      "sk-proj-FAKE000000000000",
      providerToken,
      urlPassword,
      signedUrlSecret,
      webhookSecret,
    ]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it("marks streamed assistant output incomplete when its finish reason is missing", async () => {
    const events: TrackingEvent[] = [];
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        send({ type: "text", text: "Partial response" });
        send({ type: "model_stream", status: "end" });
        send({ type: "done" });
        return {
          inputTokens: 5,
          outputTokens: 3,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [{ role: "user", content: "Say something" }],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-incomplete-model-output",
      threadId: "thread-incomplete-model-output",
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const llmSpan = persistedSpans.find((span) => span.spanType === "llm_call");
    const event = events[0];
    expect(llmSpan?.status).toBe("success");
    expect(llmSpan?.metadata).toMatchObject({
      output_truncated: true,
      output: [{ role: "assistant", content: "Partial response\n[truncated]" }],
    });
    expect(event?.properties).toMatchObject({
      status: "success",
      output_truncated: true,
      $ai_is_error: false,
      $ai_output_choices: [
        { role: "assistant", content: "Partial response\n[truncated]" },
      ],
    });
    expect(event?.properties?.$ai_stop_reason).toBeUndefined();
  });

  it("projects inline attachments before redacting captured model input", async () => {
    const events: TrackingEvent[] = [];
    const inlineImageData = "A".repeat(512_000);
    const redactSpy = vi.spyOn(traceRedaction, "redactSensitiveFields");
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ onModelInput }) => {
        onModelInput?.([
          {
            role: "user",
            content: [
              { type: "text", text: "What is in this image?" },
              {
                type: "image",
                mediaType: "image/png",
                data: inlineImageData,
              },
            ],
          },
        ]);
        return {
          inputTokens: 5,
          outputTokens: 3,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-attachment-before-redaction",
      threadId: null,
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(redactSpy).toHaveBeenCalledTimes(1);
    expect(
      redactSpy.mock.calls.some(([value]) =>
        (JSON.stringify(value) ?? "").includes(inlineImageData),
      ),
    ).toBe(false);
    expect(events[0]?.properties?.["$ai_input"]).toEqual([
      {
        role: "user",
        content: [
          { type: "text", text: "What is in this image?" },
          {
            type: "text",
            text: `[image: image/png, ~${Math.floor((inlineImageData.length * 3) / 4)} bytes]`,
          },
        ],
      },
    ]);
  });

  it("installs an attempt observer without capturing prompts when disabled", async () => {
    let modelInputObserver: unknown;
    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [{ role: "user", content: "do not capture this" }],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ onModelInput }) => {
        modelInputObserver = onModelInput;
        return {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-no-prompt-observer",
      threadId: "thread-no-prompt-observer",
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        captureLlmSpans: true,
        capturePrompts: false,
      },
    });

    expect(modelInputObserver).toBeTypeOf("function");
  });

  it("bounds streamed output per model call and marks truncated calls", async () => {
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [{ role: "user", content: "summarize this" }],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };
    const uri = "postgresql://alice:partial-secret-password@db.example/app";
    const uriPrefix = uri.slice(0, uri.indexOf("@"));
    const outputPrefix = '"client_secret": "partial secret value" ';
    const captureLimit = MAX_AI_CONTENT_BYTES - 1024;

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        send({
          type: "text",
          text: `${"a".repeat(captureLimit - outputPrefix.length - uriPrefix.length)}${outputPrefix}${uri}`,
        });
        send({ type: "model_stream", status: "end", reason: "tool_use" });
        send({ type: "model_stream", status: "start" });
        send({ type: "text", text: "second model response" });
        send({ type: "model_stream", status: "end", reason: "end_turn" });
        return {
          inputTokens: 5,
          outputTokens: 3,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
          llmCalls: 2,
        };
      },
      loopOpts,
      runId: "run-per-call-content-limit",
      threadId: "thread-per-call-content-limit",
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const llmSpans = persistedSpans.filter(
      (span) => span.spanType === "llm_call",
    );
    expect(llmSpans).toHaveLength(2);
    const firstOutput = JSON.stringify(llmSpans[0]?.metadata?.output);
    expect(llmSpans[0]?.metadata).toMatchObject({ output_truncated: true });
    expect(
      firstOutput.startsWith(
        `[{"role":"assistant","content":"${"a".repeat(512)}`,
      ),
    ).toBe(true);
    expect(firstOutput).toContain("[REDACTED]");
    expect(firstOutput).toContain("[truncated]");
    expect(firstOutput).not.toContain("partial secret valu");
    expect(firstOutput).toContain("postgresql://[REDACTED]");
    expect(firstOutput).not.toContain("partial-secret-password");
    expect(
      new TextEncoder().encode(firstOutput).byteLength,
    ).toBeLessThanOrEqual(MAX_AI_CONTENT_BYTES);
    expect(llmSpans[1]?.metadata).toMatchObject({
      output: [{ role: "assistant", content: "second model response" }],
    });
    expect(llmSpans[1]?.metadata).not.toHaveProperty("output_truncated");
  });

  it("persists max-token output as incomplete while capturing its continuation", async () => {
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation" || event.name === "$ai_trace") {
          events.push(event);
        }
      },
    });

    const continuationText =
      "Continue from where you left off and finish the user's original request. Internal note: The previous LLM call reached the model output-token cap before the response finished.";

    await instrumentAgentLoop({
      runAgentLoop: async ({ send, onModelInput }) => {
        onModelInput?.([{ role: "user", content: "write a summary" }]);
        send({ type: "model_stream", status: "start" });
        send({ type: "text", text: "First part of the response." });
        send({ type: "model_stream", status: "end", reason: "max_tokens" });

        onModelInput?.([
          { role: "user", content: "write a summary" },
          { role: "assistant", content: "First part of the response." },
          { role: "user", content: continuationText },
        ]);
        send({ type: "model_stream", status: "start" });
        send({ type: "text", text: "Completed response." });
        send({ type: "model_stream", status: "end", reason: "end_turn" });

        return {
          inputTokens: 10,
          outputTokens: 8,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
          llmCalls: 2,
        };
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [{ role: "user", content: "write a summary" }],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-max-token-continuation",
      threadId: "thread-max-token-continuation",
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const llmSpans = persistedSpans.filter(
      (span) => span.spanType === "llm_call",
    );
    const runSpan = persistedSpans.find(
      (span) => span.spanType === "agent_run",
    );
    expect(llmSpans).toHaveLength(2);
    expect(runSpan?.status).toBe("success");
    expect(llmSpans[0]).toMatchObject({
      status: "success",
      metadata: {
        input: [{ role: "user", content: "write a summary" }],
        output: [
          {
            role: "assistant",
            content: "First part of the response.\n[truncated]",
          },
        ],
        output_truncated: true,
      },
    });
    expect(llmSpans[1]).toMatchObject({
      status: "success",
      metadata: {
        input: [
          { role: "user", content: "write a summary" },
          { role: "assistant", content: "First part of the response." },
          { role: "user", content: continuationText },
        ],
        output: [{ role: "assistant", content: "Completed response." }],
      },
    });
    expect(llmSpans[1]?.metadata).not.toHaveProperty("output_truncated");

    const generationEvents = events.filter(
      (event) => event.name === "$ai_generation",
    );
    expect(generationEvents).toHaveLength(2);
    expect(generationEvents[0]?.properties).toMatchObject({
      status: "success",
      stop_reason: "max_tokens",
      output_truncated: true,
    });
    expect(generationEvents[1]?.properties).toMatchObject({
      status: "success",
      stop_reason: "end_turn",
    });
    expect(generationEvents[1]?.properties).not.toHaveProperty(
      "output_truncated",
    );
    expect(
      events.find((event) => event.name === "$ai_trace")?.properties,
    ).toMatchObject({
      $ai_is_error: false,
    });
  });

  it("redacts a standalone API key prefix cut off by the output limit", async () => {
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [{ role: "user", content: "summarize this" }],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };
    const captureLimit = MAX_AI_CONTENT_BYTES - 1024;
    const incompleteKey = " sk-abc";

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        send({
          type: "text",
          text: `${"a".repeat(captureLimit - incompleteKey.length)}${incompleteKey}defghijklmnop`,
        });
        send({ type: "model_stream", status: "end", reason: "end_turn" });
        return {
          inputTokens: 5,
          outputTokens: 3,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-truncated-key-prefix",
      threadId: "thread-truncated-key-prefix",
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const llmSpan = persistedSpans.find((span) => span.spanType === "llm_call");
    const output = JSON.stringify(llmSpan?.metadata?.output);
    expect(llmSpan?.metadata).toMatchObject({ output_truncated: true });
    expect(output).toContain("[REDACTED]");
    expect(output).not.toContain("sk-abc");
  });

  it("captures the request messages, not the transcript the loop appended to", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation" || event.name === "$ai_trace") {
          events.push(event);
        }
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [{ role: "user", content: "hello!" }],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send, messages }) => {
        send({ type: "text", text: "Hi there." });
        messages.push({ role: "assistant", content: "Hi there." });
        return {
          inputTokens: 5,
          outputTokens: 3,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-mutated",
      threadId: "thread-mutated",
      userId: "user@example.com",
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const generation = events.find((e) => e.name === "$ai_generation");
    const trace = events.find((e) => e.name === "$ai_trace");
    expect(generation?.properties?.["$ai_input"]).toEqual([
      { role: "user", content: "hello!" },
    ]);
    expect(generation?.properties?.["$ai_output_choices"]).toEqual([
      { role: "assistant", content: "Hi there." },
    ]);
    expect(trace?.properties).not.toHaveProperty("$ai_input_state");
    expect(trace?.properties).not.toHaveProperty("$ai_output_state");
  });

  it("emits an $ai_trace for the run and an $ai_span per tool call", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        events.push(event);
      },
    });

    const engine = { name: "ai-sdk:anthropic" } as AgentEngine;
    tagEngineLlmConnectionSource(engine, "env");
    const loopOpts: any = {
      engine,
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", id: "a", tool: "search", input: {} });
        send({ type: "tool_done", id: "a", tool: "search", result: "ok" });
        send({ type: "tool_start", id: "b", tool: "write", input: {} });
        send({
          type: "tool_done",
          id: "b",
          tool: "write",
          result: "Error: disk full",
          isError: true,
        });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-tree",
      threadId: "thread-tree",
      userId: "user@example.com",
      browserSessionId: "browser-session-1",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const traces = events.filter((e) => e.name === "$ai_trace");
    const spans = events.filter((e) => e.name === "$ai_span");
    const generations = events.filter((e) => e.name === "$ai_generation");

    expect(traces).toHaveLength(1);
    expect(generations).toHaveLength(1);
    expect(spans).toHaveLength(2);

    expect(traces[0]?.properties).toMatchObject({
      $ai_trace_id: "run-tree",
      $ai_session_id: "thread-tree",
      $ai_span_name: "agent_run",
      $ai_model: "claude-test",
      $ai_provider: "anthropic",
      $ai_is_error: false,
      $session_id: "browser-session-1",
      llm_connection: "anthropic",
      llm_engine: "ai-sdk:anthropic",
      llm_connection_source: "env",
    });
    expect(traces[0]?.properties).not.toHaveProperty("$ai_error");

    for (const span of spans) {
      expect(span.properties).toMatchObject({
        $ai_trace_id: "run-tree",
        $ai_parent_id: "run-tree",
      });
    }
    expect(generations[0]?.properties?.["$ai_parent_id"]).toBe("run-tree");

    expect(spans.map((s) => s.properties?.["$ai_span_name"]).sort()).toEqual([
      "search",
      "write",
    ]);
    const failed = spans.find((s) => s.properties?.["$ai_is_error"] === true);
    expect(failed?.properties?.["$ai_span_name"]).toBe("write");
    expect(failed?.properties?.["$ai_error_type"]).toBe("tool_error");
    expect(
      (failed?.properties?.["$ai_error"] as { message: string })?.message,
    ).toContain("tool_error");
  });

  it("omits tool span content unless capture is enabled", async () => {
    const events: TrackingEvent[] = [];
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_span") events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({
          type: "tool_start",
          id: "a",
          tool: "search",
          input: { query: "must-not-be-tracked" },
        });
        send({ type: "tool_done", id: "a", tool: "search", result: "ok" });
        return {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        };
      },
      loopOpts,
      runId: "run-no-content",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events).toHaveLength(1);
    expect(events[0]?.properties).not.toHaveProperty("$ai_input_state");
    expect(JSON.stringify(events[0])).not.toContain("must-not-be-tracked");
    expect(
      persistedSpans.find((span) => span.spanType === "llm_call")?.metadata,
    ).toBeNull();
  });

  it("keeps redacted tool failure detail in local spans", async () => {
    const events: TrackingEvent[] = [];
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_span") events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };
    const leakyResult =
      'Error: upstream rejected: key=sk-not-a-real-key-000000000 client_secret="compound-secret" private_key=compound-private-key googleClientSecret="provider-camel-secret" providerClientSecret="first-line-secret\nsecond-line-secret" providerSecret="provider-secret-leak" databasePassword="database-password-leak" aws_secret_access_key=aws-access-key-leak oauthToken=camel-oauth-token providerToken=provider-token JWT=jwt-error-secret providerJwt=provider-jwt-error-secret privateKey="-----BEGIN PRIVATE KEY-----\nnot-a-real-private-key\n-----END PRIVATE KEY-----"\nAuthorization: Bearer abcdef123456, key=sk-not-a-real-key-000000000\nCookie: preference=x; session=compound-cookie-secret\nAuthorization: AWS4-HMAC-SHA256 Credential=fake-id/20260924/us-east-1/s3/aws4_request, SignedHeaders=host; Signature=compound-auth-signature\nAuthorization: ["AWS4-HMAC-SHA256 Credential=fake-id; Signature=bracketed-auth-signature"]\nCookie: ["preference=x; session=bracketed-cookie-secret"]';

    const run = (captureToolResults: boolean) =>
      instrumentAgentLoop({
        runAgentLoop: async ({ send }: any) => {
          send({ type: "tool_start", id: "a", tool: "fetch", input: {} });
          send({
            type: "tool_done",
            id: "a",
            tool: "fetch",
            result: leakyResult,
            isError: true,
          });
          return {
            inputTokens: 1,
            outputTokens: 1,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            model: "claude-test",
          };
        },
        loopOpts,
        runId: `run-leak-${captureToolResults}`,
        threadId: null,
        userId: null,
        config: {
          ...DEFAULT_OBSERVABILITY_CONFIG,
          enabled: true,
          captureToolResults,
        },
      });

    await run(false);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toHaveLength(1);
    expect(events[0]?.properties?.["$ai_is_error"]).toBe(true);
    expect(events[0]?.properties?.["$ai_error_type"]).toBe("tool_error");
    expect(
      (events[0]?.properties?.["$ai_error"] as { message: string })?.message,
    ).toContain("tool_error");
    expect(JSON.stringify(events[0])).not.toContain("abcdef123456");
    expect(JSON.stringify(events[0])).not.toContain("compound-secret");
    expect(JSON.stringify(events[0])).not.toContain("compound-cookie-secret");
    expect(JSON.stringify(events[0])).not.toContain("compound-auth-signature");
    expect(JSON.stringify(events[0])).not.toContain("bracketed-auth-signature");
    expect(JSON.stringify(events[0])).not.toContain("bracketed-cookie-secret");
    expect(JSON.stringify(events[0])).not.toContain("provider-secret-leak");
    expect(JSON.stringify(events[0])).not.toContain("database-password-leak");
    expect(JSON.stringify(events[0])).not.toContain("aws-access-key-leak");
    expect(JSON.stringify(events[0])).not.toContain("camel-oauth-token");
    expect(JSON.stringify(events[0])).not.toContain("provider-token");
    expect(JSON.stringify(events[0])).not.toContain("provider-camel-secret");
    expect(JSON.stringify(events[0])).not.toContain("second-line-secret");
    expect(JSON.stringify(events[0])).not.toContain("not-a-real-private-key");
    expect(events[0]?.properties?.["$ai_output_state"]).toContain("omitted");
    const withheldSpan = persistedSpans.find(
      (span) => span.spanType === "tool_call",
    );
    expect(withheldSpan?.errorMessage).toContain("REDACTED");
    expect(withheldSpan?.errorMessage).not.toContain("abcdef123456");
    expect(withheldSpan?.errorMessage).not.toContain("compound-secret");
    expect(withheldSpan?.errorMessage).not.toContain("second-line-secret");
    expect(withheldSpan?.errorMessage).not.toContain("compound-cookie-secret");
    expect(withheldSpan?.metadata).toMatchObject({
      __tool_error_detail: "signature",
    });

    events.length = 0;
    persistedSpans.length = 0;
    await run(true);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events).toHaveLength(1);
    const serialized = JSON.stringify(events[0]);
    expect(serialized).not.toContain("REDACTED");
    expect(serialized).not.toContain("jwt-error-secret");
    expect(serialized).not.toContain("provider-jwt-error-secret");
    expect(serialized).not.toContain("abcdef123456");
    expect(serialized).not.toContain("sk-not-a-real-key-000000000");
    expect(serialized).not.toContain("provider-secret-leak");
    expect(serialized).not.toContain("database-password-leak");
    expect(serialized).not.toContain("aws-access-key-leak");
    const persistedError = persistedSpans.find(
      (span) => span.spanType === "tool_call",
    )?.errorMessage;
    expect(persistedError).toContain("REDACTED");
    expect(persistedError).not.toContain("abcdef123456");
    expect(persistedError).not.toContain("sk-not-a-real-key-000000000");
    expect(persistedError).not.toContain("compound-secret");
    expect(persistedError).not.toContain("compound-private-key");
    expect(persistedError).not.toContain("provider-camel-secret");
    expect(persistedError).not.toContain("second-line-secret");
    expect(persistedError).not.toContain("not-a-real-private-key");
    expect(persistedError).not.toContain("compound-cookie-secret");
    expect(persistedError).not.toContain("compound-auth-signature");
    expect(persistedError).not.toContain("bracketed-auth-signature");
    expect(persistedError).not.toContain("bracketed-cookie-secret");
    expect(persistedError).not.toContain("provider-secret-leak");
    expect(persistedError).not.toContain("database-password-leak");
    expect(persistedError).not.toContain("aws-access-key-leak");
    expect(persistedError).not.toContain("camel-oauth-token");
    expect(persistedError).not.toContain("provider-token");
    expect(persistedError).not.toContain("jwt-error-secret");
    expect(persistedError).not.toContain("provider-jwt-error-secret");
    expect(persistedError).toContain("oauthToken=[REDACTED]");
    expect(persistedError).toContain("providerToken=[REDACTED]");
    expect(persistedError).toContain("JWT=[REDACTED]");
    expect(persistedError).toContain("providerJwt=[REDACTED]");
    expect(persistedError).toContain('client_secret="[REDACTED]"');
    expect(persistedError).toContain("private_key=[REDACTED]");
  });

  it("does not emit tool spans when captureLlmSpans is off", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", id: "a", tool: "search", input: {} });
        send({ type: "tool_done", id: "a", tool: "search", result: "ok" });
        return {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        };
      },
      loopOpts,
      runId: "run-no-spans",
      threadId: null,
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        captureLlmSpans: false,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events.filter((e) => e.name === "$ai_span")).toHaveLength(0);
    expect(events.filter((e) => e.name === "$ai_trace")).toHaveLength(1);
  });

  it("keeps tool calls in the generation when only span emission is off", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({
          type: "tool_start",
          id: "a",
          tool: "search",
          input: {
            query: "pricing",
            apiKey: "sk-should-not-appear",
            jwt: "jwt-should-not-appear",
            providerJwt: "provider-jwt-should-not-appear",
          },
        });
        send({ type: "tool_done", id: "a", tool: "search", result: "ok" });
        return {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        };
      },
      loopOpts,
      runId: "run-spans-off-args-on",
      threadId: null,
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        captureLlmSpans: false,
        captureToolArgs: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events.filter((e) => e.name === "$ai_span")).toHaveLength(0);

    const generation = events.find((e) => e.name === "$ai_generation");
    const choices = generation?.properties?.["$ai_output_choices"] as Array<{
      tool_calls?: Array<{ function: { name: string; arguments?: unknown } }>;
    }>;
    const call = choices?.[0]?.tool_calls?.[0];
    expect(call?.function.name).toBe("search");
    expect(call?.function.arguments).toEqual({
      query: "pricing",
      apiKey: "[REDACTED]",
      jwt: "[REDACTED]",
      providerJwt: "[REDACTED]",
    });
  });

  it("omits tool arguments when captureToolArgs is off, spans or not", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({
          type: "tool_start",
          id: "a",
          tool: "search",
          input: { query: "pricing" },
        });
        send({ type: "tool_done", id: "a", tool: "search", result: "ok" });
        return {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        };
      },
      loopOpts,
      runId: "run-spans-on-args-off",
      threadId: null,
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        captureLlmSpans: true,
        captureToolArgs: false,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events.filter((e) => e.name === "$ai_span")).toHaveLength(1);

    const generation = events.find((e) => e.name === "$ai_generation");
    const choices = generation?.properties?.["$ai_output_choices"] as Array<{
      tool_calls?: Array<{ function: Record<string, unknown> }>;
    }>;
    const call = choices?.[0]?.tool_calls?.[0];
    expect(call?.function.name).toBe("search");
    expect(call?.function).not.toHaveProperty("arguments");
  });

  it("pairs a tool call with its result by the id the model issued", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [{ role: "user", content: [{ type: "text", text: "search" }] }],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send, messages, onModelInput }) => {
        onModelInput?.(messages);
        send({ type: "model_stream", status: "start" });
        send({
          type: "tool_start",
          id: "call_abc",
          tool: "search",
          input: { query: "gold" },
        });
        send({ type: "model_stream", status: "end" });
        send({
          type: "tool_done",
          id: "call_abc",
          tool: "search",
          result: "no rows",
        });
        messages.push({
          role: "user",
          content: [
            {
              type: "tool-result",
              toolCallId: "call_abc",
              toolName: "search",
              toolInput: '{"secretKey":"tool-input-secret"}',
              content: '{"secretKey":"tool-result-secret"}',
            },
          ],
        });
        onModelInput?.(messages);
        send({ type: "model_stream", status: "start" });
        send({ type: "text", text: "Nothing found." });
        send({ type: "model_stream", status: "end" });
        return {
          inputTokens: 5,
          outputTokens: 3,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-callid-pairing",
      threadId: null,
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const choices = events[0]?.properties?.["$ai_output_choices"] as Array<{
      tool_calls?: Array<{ id: string }>;
    }>;
    const callId = choices?.[0]?.tool_calls?.[0]?.id;
    expect(callId).toBe("call_abc");
    expect(callId).not.toMatch(/^span-/);

    const laterInput = events
      .flatMap((event) => (event.properties?.["$ai_input"] as unknown[]) ?? [])
      .find(
        (message) =>
          !!message &&
          typeof message === "object" &&
          (message as { role?: string }).role === "tool",
      ) as { tool_call_id?: string; content?: string } | undefined;
    expect(laterInput?.tool_call_id).toBe("call_abc");
    expect(laterInput?.content).toBe('{"secretKey":"[REDACTED]"}');
    expect(JSON.stringify(events)).not.toContain("tool-input-secret");
    expect(JSON.stringify(events)).not.toContain("tool-result-secret");
  });

  it("keeps tool detail in invocation order and pairs parallel calls by id", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "builder" },
      model: "gpt-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({
          type: "tool_start",
          id: "first",
          tool: "read",
          input: { secret: "must-not-be-tracked" },
        });
        send({
          type: "tool_start",
          id: "second",
          tool: "read",
          input: { result: "also-private" },
        });
        send({
          type: "tool_done",
          id: "unknown",
          tool: "read",
          result: "unmatched legacy noise",
        });
        send({
          type: "tool_done",
          id: "second",
          tool: "read",
          result: "ok",
        });
        send({
          type: "tool_done",
          id: "first",
          tool: "read",
          result: "private failure detail",
          isError: true,
        });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "gpt-test",
        };
      },
      loopOpts,
      runId: "run-parallel-tools",
      threadId: "thread-1",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events).toHaveLength(1);
    expect(events[0]?.properties?.tools).toEqual([
      {
        name: "read",
        started_offset_ms: expect.any(Number),
        duration_ms: expect.any(Number),
        status: "error",
        error_class: "tool_error",
        outcome: "no_side_effect",
      },
      {
        name: "read",
        started_offset_ms: expect.any(Number),
        duration_ms: expect.any(Number),
        status: "success",
        error_class: null,
        outcome: "no_side_effect",
      },
    ]);
    expect(JSON.stringify(events[0]?.properties?.tools)).not.toContain(
      "private",
    );
  });

  it("classifies each tool call's failure and what it did", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });
    const done = (
      id: string,
      fields: Partial<Extract<AgentChatEvent, { type: "tool_done" }>>,
    ): AgentChatEvent => ({
      type: "tool_done",
      id,
      tool: "patch",
      result: "result",
      ...fields,
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        for (const id of ["invalid", "rejected", "unknown", "saved"]) {
          send({ type: "tool_start", id, tool: "patch", input: {} });
        }
        send(
          done("invalid", {
            isError: true,
            completedSideEffect: false,
            errorClass: "input_invalid",
          }),
        );
        send(
          done("rejected", {
            isError: true,
            completedSideEffect: false,
            errorClass: "rejected",
          }),
        );
        send(done("unknown", { isError: true, outcomeUnknown: true }));
        send(done("saved", { completedSideEffect: true }));
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "gpt-test",
        };
      },
      loopOpts: {
        engine: { name: "builder" },
        model: "gpt-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-tool-classes",
      threadId: "thread-tool-classes",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    const tools = events[0]?.properties?.tools as Array<
      Record<string, unknown>
    >;
    expect(
      tools.map(({ error_class, outcome }) => ({ error_class, outcome })),
    ).toEqual([
      { error_class: "input_invalid", outcome: "no_side_effect" },
      { error_class: "rejected", outcome: "no_side_effect" },
      { error_class: "tool_error", outcome: "unknown" },
      { error_class: null, outcome: "completed" },
    ]);
  });

  it("records the failing fields and each tool span's class and outcome", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation" || event.name === "$ai_span") {
          events.push(event);
        }
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", id: "bad", tool: "save", input: {} });
        send({ type: "tool_start", id: "ok", tool: "save", input: {} });
        send({
          type: "tool_done",
          id: "bad",
          tool: "save",
          result: "Invalid action parameters",
          isError: true,
          completedSideEffect: false,
          errorClass: "input_invalid",
          invalidPaths: ["tweaks.2.type"],
        });
        send({
          type: "tool_done",
          id: "ok",
          tool: "save",
          result: "saved",
          completedSideEffect: true,
        });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "gpt-test",
        };
      },
      loopOpts: {
        engine: { name: "builder" },
        model: "gpt-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      },
      runId: "run-invalid-paths",
      threadId: "thread-invalid-paths",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    const generation = events.find((e) => e.name === "$ai_generation");
    const tools = generation?.properties?.tools as Array<
      Record<string, unknown>
    >;
    expect(tools[0]).toMatchObject({
      error_class: "input_invalid",
      outcome: "no_side_effect",
      invalid_paths: ["tweaks.2.type"],
    });
    expect(tools[1]).not.toHaveProperty("invalid_paths");

    const spans = events.filter((e) => e.name === "$ai_span");
    const failed = spans.find((s) => s.properties?.["$ai_is_error"] === true);
    const saved = spans.find((s) => s.properties?.["$ai_is_error"] === false);
    expect(failed?.properties).toMatchObject({
      error_class: "input_invalid",
      outcome: "no_side_effect",
      invalid_paths: ["tweaks.2.type"],
      $ai_error_type: "tool_error",
    });
    expect(saved?.properties).toMatchObject({
      error_class: null,
      outcome: "completed",
    });
    expect(saved?.properties).not.toHaveProperty("invalid_paths");
  });

  it("tags an interrupted tool span as interrupted and unknown", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_span") events.push(event);
      },
    });

    await expect(
      instrumentAgentLoop({
        runAgentLoop: async ({ send }) => {
          send({ type: "tool_start", id: "hung", tool: "slow", input: {} });
          throw new Error("run timed out");
        },
        loopOpts: {
          engine: { name: "builder" },
          model: "gpt-test",
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        },
        runId: "run-interrupted-span",
        threadId: "thread-interrupted-span",
        userId: "user@example.com",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      }),
    ).rejects.toThrow("run timed out");
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events).toHaveLength(1);
    expect(events[0]?.properties).toMatchObject({
      $ai_span_name: "slow",
      error_class: "interrupted",
      outcome: "unknown",
      $ai_error_type: "interrupted",
    });
    expect(events[0]?.properties).not.toHaveProperty("invalid_paths");
  });

  it("caps tracked tool detail while retaining complete rollup counts", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "builder" },
      model: "gpt-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        for (let index = 0; index < 51; index++) {
          const id = `call-${index}`;
          send({ type: "tool_start", id, tool: `tool-${index}`, input: {} });
          send({ type: "tool_done", id, tool: `tool-${index}`, result: "ok" });
        }
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "gpt-test",
        };
      },
      loopOpts,
      runId: "run-many-tools",
      threadId: null,
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      delegation: {
        protocol: "a2a",
        callerApp: "slides",
        taskId: "task-analytics",
        parentRunId: "run-slides",
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events).toHaveLength(1);
    expect(events[0]?.properties).toMatchObject({
      tool_calls: 51,
      successful_tools: 51,
      failed_tools: 0,
      tools_truncated: true,
      delegated: true,
      delegation_protocol: "a2a",
      caller_app: "slides",
      delegation_task_id: "task-analytics",
      a2a_task_id: "task-analytics",
      parent_run_id: "run-slides",
    });
    const tools = events[0]?.properties?.tools as Array<{ name: string }>;
    expect(tools).toHaveLength(50);
    expect(tools[0]?.name).toBe("tool-0");
    expect(tools[49]?.name).toBe("tool-49");
  });

  it("emits failed generations and finalizes an interrupted tool", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });
    const loopOpts: any = {
      engine: { name: "builder" },
      model: "gpt-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await expect(
      instrumentAgentLoop({
        runAgentLoop: async ({ send, runId }) => {
          expect(runId).toBe("run-interrupted");
          send({
            type: "tool_start",
            id: "hung-call",
            tool: "slow-provider-read",
            input: { private: "must-not-be-tracked" },
          });
          throw new Error("delegated run timed out");
        },
        loopOpts,
        runId: "run-interrupted",
        threadId: "thread-parent",
        userId: "user@example.com",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
        delegation: {
          protocol: "a2a",
          callerApp: "slides",
          taskId: "task-analytics",
          parentRunId: "run-slides",
          parentTurnId: "turn-slides",
        },
      }),
    ).rejects.toThrow("delegated run timed out");

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toHaveLength(1);
    expect(events[0]?.properties).toMatchObject({
      run_id: "run-interrupted",
      model: "gpt-test",
      status: "error",
      tool_calls: 1,
      successful_tools: 0,
      failed_tools: 1,
      parent_run_id: "run-slides",
      parent_turn_id: "turn-slides",
      tools: [
        {
          name: "slow-provider-read",
          status: "error",
          error_class: "interrupted",
          duration_ms: expect.any(Number),
        },
      ],
    });
    // The engine never reported a usage figure for this run (it threw before
    // any provider response). An unreported token/cost/TTFT figure must be
    // absent from the payload, never coerced to a literal 0 that is
    // indistinguishable from a real empty-input run.
    expect(events[0]?.properties?.input_tokens).toBeUndefined();
    expect(events[0]?.properties?.output_tokens).toBeUndefined();
    expect(events[0]?.properties?.total_tokens).toBeUndefined();
    expect(events[0]?.properties?.cache_read_tokens).toBeUndefined();
    expect(events[0]?.properties?.cache_write_tokens).toBeUndefined();
    expect(events[0]?.properties?.cost_cents_x100).toBeUndefined();
    expect(events[0]?.properties?.cost_usd).toBeUndefined();
    expect(events[0]?.properties?.time_to_first_token_ms).toBeUndefined();
    expect(events[0]?.properties?.["$ai_input_tokens"]).toBeUndefined();
    expect(events[0]?.properties?.["$ai_output_tokens"]).toBeUndefined();
    expect(events[0]?.properties?.["$ai_total_cost_usd"]).toBeUndefined();
    expect(JSON.stringify(events[0])).not.toContain("must-not-be-tracked");
  });

  it("preserves capture state for interrupted tool spans", async () => {
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });

    for (const captureToolResults of [false, true]) {
      const runId = `run-interrupted-capture-${captureToolResults}`;
      const { spans, runtime } = createRecordingTracer();
      __setAgentTraceRuntimeForTests(runtime as any);

      await expect(
        instrumentAgentLoop({
          runAgentLoop: async ({ send }) => {
            send({
              type: "tool_start",
              id: "hung-call",
              tool: "provider-read",
              input: { googleClientSecret: "must-be-redacted" },
            });
            throw new Error("provider disconnected");
          },
          loopOpts: {
            engine: {},
            model: "claude-test",
            systemPrompt: "",
            tools: [],
            messages: [],
            actions: {},
            send: () => {},
            signal: new AbortController().signal,
          } as any,
          runId,
          threadId: null,
          userId: null,
          config: {
            ...DEFAULT_OBSERVABILITY_CONFIG,
            enabled: true,
            captureToolArgs: true,
            captureToolResults,
          },
        }),
      ).rejects.toThrow("provider disconnected");

      await new Promise((resolve) => setTimeout(resolve, 0));
      const toolOtelSpan = spans.find((span) =>
        span.name.startsWith("execute_tool "),
      );
      expect(toolOtelSpan?.status?.code).toBe(SPAN_STATUS_ERROR);
      expect(toolOtelSpan?.status?.message).toBe("Tool call failed");

      const toolSpan = persistedSpans.find(
        (span) => span.runId === runId && span.spanType === "tool_call",
      );
      expect(toolSpan?.errorMessage).toBe(
        "Tool call interrupted before completion",
      );
      expect(toolSpan?.metadata).toEqual({
        input: { googleClientSecret: "[REDACTED]" },
        __tool_error_detail: "full",
      });
    }
  });

  it.each([
    {
      event: {
        type: "tripwire" as const,
        reason: "Delegated input budget exhausted",
        processor: "run-input-token-budget",
      },
      error: "Delegated input budget exhausted",
    },
    {
      event: { type: "loop_limit" as const, maxIterations: 80 },
      error: "Agent stopped at the loop limit",
    },
  ])(
    "marks a non-throwing $event.type terminal as an errored generation",
    async ({ event, error }) => {
      const events: TrackingEvent[] = [];
      registerTrackingProvider({
        name: `qa-terminal-${event.type}`,
        track(tracked) {
          if (tracked.name === "$ai_generation") events.push(tracked);
        },
      });
      const loopOpts: any = {
        engine: { name: "builder" },
        model: "gpt-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      };

      await instrumentAgentLoop({
        runAgentLoop: async ({ send }) => {
          send(event);
          return {
            inputTokens: 100,
            outputTokens: 10,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            usageReported: true,
            model: "gpt-test",
          };
        },
        loopOpts,
        runId: `run-${event.type}`,
        threadId: "thread-parent",
        userId: "user@example.com",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
        delegation: {
          protocol: "a2a",
          callerApp: "slides",
          taskId: `task-${event.type}`,
        },
      });

      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(events).toHaveLength(1);
      expect(events[0]?.properties).toMatchObject({
        status: "error",
        $ai_error: expect.objectContaining({ terminal_code: "unknown" }),
        delegated: true,
      });
    },
  );

  it("reports success when a transient terminal event is cleared and recovered", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-terminal-recovered",
      track(tracked) {
        if (tracked.name === "$ai_generation") events.push(tracked);
      },
    });
    const loopOpts: any = {
      engine: { name: "builder" },
      model: "gpt-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "error", error: "transient network failure" });
        send({ type: "clear" });
        send({ type: "text", text: "recovered" });
        send({ type: "done" });
        return {
          inputTokens: 100,
          outputTokens: 10,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          usageReported: true,
          model: "gpt-test",
        };
      },
      loopOpts,
      runId: "run-recovered-terminal",
      threadId: null,
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events[0]?.properties).toMatchObject({ status: "success" });
  });

  it("uses the typed terminal outcome when legacy events would look successful", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-typed-terminal",
      track(tracked) {
        if (tracked.name === "$ai_generation") events.push(tracked);
      },
    });
    const loopOpts: any = {
      engine: { name: "builder" },
      model: "gpt-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send, onOutcome }) => {
        send({ type: "text", text: "partial" });
        send({ type: "done" });
        onOutcome?.({
          state: "failed",
          code: "provider_network_error",
          retryable: false,
          message: "The delegated provider failed.",
        });
        return {
          inputTokens: 100,
          outputTokens: 10,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          usageReported: true,
          model: "gpt-test",
        };
      },
      loopOpts,
      runId: "run-typed-terminal",
      threadId: "thread-parent",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      delegation: {
        protocol: "a2a",
        callerApp: "slides",
        taskId: "task-typed-terminal",
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toHaveLength(1);
    expect(events[0]?.properties).toMatchObject({
      status: "error",
      $ai_error: expect.objectContaining({
        terminal_code: "provider_network_error",
      }),
      terminal_state: "failed",
      terminal_code: "provider_network_error",
      terminal_retryable: false,
      delegated: true,
      delegation_protocol: "a2a",
      caller_app: "slides",
    });
  });

  it.each([
    {
      code: "credential_rejected",
      expected: { credential_state: "rejected", credential_subject: "agent" },
    },
    {
      code: "credits-limit-daily",
      expected: { credential_state: "exhausted", credential_period: "daily" },
    },
    { code: "provider_network_error", expected: undefined },
  ])(
    "tags a run that ended on $code with the credential state it reached",
    async ({ code, expected }) => {
      const events: TrackingEvent[] = [];
      registerTrackingProvider({
        name: `qa-credential-state-${code}`,
        track(tracked) {
          if (tracked.name === "$ai_trace") events.push(tracked);
        },
      });
      const loopOpts: any = {
        engine: { name: "builder" },
        model: "gpt-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      };

      await instrumentAgentLoop({
        runAgentLoop: async ({ send, onOutcome }) => {
          send({ type: "done" });
          onOutcome?.({
            state: "failed",
            code,
            retryable: false,
            message: "The run could not authenticate.",
          });
          return {
            inputTokens: 1,
            outputTokens: 1,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            usageReported: true,
            model: "gpt-test",
          };
        },
        loopOpts,
        runId: `run-credential-${code}`,
        threadId: "thread-credential",
        userId: "user@example.com",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      });

      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(events).toHaveLength(1);
      const properties = events[0]?.properties ?? {};
      expect(properties.$ai_error_type).toBe(code);
      if (expected) expect(properties).toMatchObject(expected);
      else expect(properties).not.toHaveProperty("credential_state");
    },
  );

  it("omits usage/cost figures when the run ends for no-progress without throwing", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_trace" || event.name === "$ai_generation") {
          events.push(event);
        }
      },
    });
    const loopOpts: any = {
      engine: { name: "builder" },
      model: "gpt-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async () => ({
        inputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        model: "gpt-test",
        // usageReported intentionally omitted — no `usage` event ever
        // arrived before the no-progress abort.
      }),
      loopOpts,
      runId: "run-no-progress",
      threadId: "thread-1",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    // oracle-change: pre-dispatch runs do not emit a synthetic generation.
    expect(
      events.find((event) => event.name === "$ai_generation"),
    ).toBeUndefined();
    expect(
      events.find((event) => event.name === "$ai_trace")?.properties?.llm_calls,
    ).toBe(0);
  });

  it("reports time_to_first_token_ms measured from run start when the engine reports a first-event timestamp", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });
    const loopOpts: any = {
      engine: { name: "builder" },
      model: "gpt-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async () => {
        const firstEngineEventAtMs = Date.now() + 25;
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "gpt-test",
          usageReported: true,
          firstEngineEventAtMs,
        };
      },
      loopOpts,
      runId: "run-ttft",
      threadId: "thread-1",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events).toHaveLength(1);
    const ttft = events[0]?.properties?.time_to_first_token_ms;
    expect(typeof ttft).toBe("number");
    expect(ttft as number).toBeGreaterThanOrEqual(0);
  });

  it("records the follow-up suggestions call's time and input tokens, and omits them when it did not run", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-trace",
      track(event) {
        if (event.name === "$ai_trace") events.push(event);
      },
    });
    const runWith = async (
      runId: string,
      extra: { followUpMs?: number; followUpInputTokens?: number },
    ) =>
      instrumentAgentLoop({
        runAgentLoop: async () => ({
          inputTokens: 100,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "gpt-test",
          usageReported: true,
          ...extra,
        }),
        loopOpts: {
          engine: { name: "builder" },
          model: "gpt-test",
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        } as any,
        runId,
        threadId: "thread-1",
        userId: "user@example.com",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      });

    await runWith("run-follow-up", {
      followUpMs: 840,
      followUpInputTokens: 1200,
    });
    await runWith("run-no-follow-up", {});
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events).toHaveLength(2);
    expect(events[0]?.properties).toMatchObject({
      follow_up_ms: 840,
      follow_up_input_tokens: 1200,
    });
    expect(events[1]?.properties?.follow_up_ms).toBeUndefined();
    expect(events[1]?.properties?.follow_up_input_tokens).toBeUndefined();
  });

  it("records how many write receipts were unverified or changed nothing, and omits them for clean runs", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-trace-receipts",
      track(event) {
        if (event.name === "$ai_trace") events.push(event);
      },
    });
    const runWith = async (
      runId: string,
      extra: {
        receiptUnverifiedCount?: number;
        receiptChangedFalseCount?: number;
      },
    ) =>
      instrumentAgentLoop({
        runAgentLoop: async () => ({
          inputTokens: 100,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "gpt-test",
          usageReported: true,
          ...extra,
        }),
        loopOpts: {
          engine: { name: "builder" },
          model: "gpt-test",
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        } as any,
        runId,
        threadId: "thread-1",
        userId: "user@example.com",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      });

    await runWith("run-receipts", {
      receiptUnverifiedCount: 2,
      receiptChangedFalseCount: 1,
    });
    await runWith("run-clean", {});
    await new Promise((resolve) => setTimeout(resolve, 0));

    const byRun = (runId: string) =>
      events.find((event) => event.properties?.run_id === runId);
    expect(byRun("run-receipts")?.properties).toMatchObject({
      receipt_unverified_count: 2,
      receipt_changed_false_count: 1,
    });
    expect(
      byRun("run-clean")?.properties?.receipt_unverified_count,
    ).toBeUndefined();
    expect(
      byRun("run-clean")?.properties?.receipt_changed_false_count,
    ).toBeUndefined();
  });

  it("omits unreported token totals from the aggregate chat span", async () => {
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);

    await instrumentAgentLoop({
      runAgentLoop: async ({ onModelDispatchStarted }) => {
        onModelDispatchStarted?.();
        return {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        };
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-otel-unreported",
      threadId: "thread-1",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const chatSpan = spans.find((span) => span.name.startsWith("chat "));
    expect(chatSpan?.attributes["gen_ai.provider.name"]).toBe("anthropic");
    expect(chatSpan?.attributes).not.toHaveProperty(
      "gen_ai.usage.input_tokens",
    );
    expect(chatSpan?.attributes).not.toHaveProperty(
      "gen_ai.usage.output_tokens",
    );
  });

  it("emits run/tool/llm spans with expected names and attributes", async () => {
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);

    const loopOpts: any = {
      engine: {},
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", tool: "read", input: { path: "x" } });
        send({ type: "tool_done", tool: "read", result: "ok" });
        send({ type: "tool_start", tool: "db-exec", input: {} });
        send({ type: "tool_done", tool: "db-exec", result: "Error: boom" });
        return {
          inputTokens: 100,
          outputTokens: 20,
          cacheReadTokens: 5,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-otel-1",
      threadId: "thread-1",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((r) => setTimeout(r, 0));

    const byName = (n: string) =>
      spans.filter((s) => s.name === n || s.name.startsWith(`${n} `));

    const runSpan = byName("invoke_agent")[0];
    expect(runSpan).toBeDefined();
    expect(runSpan.attributes["agent.run_id"]).toBe("run-otel-1");
    expect(runSpan.attributes["gen_ai.request.model"]).toBe("claude-test");
    expect(runSpan.attributes["agent.tool_calls"]).toBe(2);
    expect(runSpan.attributes["agent.failed_tools"]).toBe(1);
    expect(runSpan.status?.code).toBe(SPAN_STATUS_OK);
    expect(runSpan.ended).toBe(true);

    const toolSpans = byName("execute_tool");
    expect(toolSpans).toHaveLength(2);
    const readSpan = toolSpans.find(
      (s) => s.attributes["gen_ai.tool.name"] === "read",
    );
    const dbSpan = toolSpans.find(
      (s) => s.attributes["gen_ai.tool.name"] === "db-exec",
    );
    expect(readSpan?.status?.code).toBe(SPAN_STATUS_OK);
    expect(readSpan?.ended).toBe(true);
    expect(readSpan?.parent).toBe(runSpan);
    expect(dbSpan?.status?.code).toBe(SPAN_STATUS_ERROR);
    expect(dbSpan?.status?.message).toBe("Tool call failed");
    expect(dbSpan?.ended).toBe(true);
    expect(dbSpan?.parent).toBe(runSpan);

    const llmSpan = byName("chat")[0];
    expect(llmSpan).toBeDefined();
    expect(llmSpan.attributes["gen_ai.request.model"]).toBe("claude-test");
    expect(llmSpan.attributes["gen_ai.usage.input_tokens"]).toBe(100);
    expect(llmSpan.attributes["gen_ai.usage.output_tokens"]).toBe(20);
    expect(llmSpan.attributes["gen_ai.usage.cache_read.input_tokens"]).toBe(5);
    expect(llmSpan.status?.code).toBe(SPAN_STATUS_OK);
    expect(llmSpan.ended).toBe(true);
    expect(llmSpan.parent).toBe(runSpan);
  });

  it("omits tool error text in exported span statuses", async () => {
    const leakyResult =
      'Error: client_secret=compound-secret private_key=compound-private-key providerSecret="provider-secret-leak" databasePassword="database-password-leak" aws_secret_access_key=aws-access-key-leak oauthToken=camel-oauth-token providerToken=provider-token JWT=jwt-error-secret providerJwt=provider-jwt-error-secret\nCookie: preference=x; session=compound-cookie-secret\nAuthorization: AWS4-HMAC-SHA256 Credential=fake-id/20260924/us-east-1/s3/aws4_request, SignedHeaders=host; Signature=compound-auth-signature\nAuthorization: ["AWS4-HMAC-SHA256 Credential=fake-id; Signature=bracketed-auth-signature"]\nCookie: ["preference=x; session=bracketed-cookie-secret"]';

    for (const captureToolResults of [false, true]) {
      const { spans, runtime } = createRecordingTracer();
      __setAgentTraceRuntimeForTests(runtime as any);
      await instrumentAgentLoop({
        runAgentLoop: async ({ send }) => {
          send({ type: "tool_start", id: "a", tool: "fetch", input: {} });
          send({
            type: "tool_done",
            id: "a",
            tool: "fetch",
            result: leakyResult,
            isError: true,
          });
          return {
            inputTokens: 1,
            outputTokens: 1,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            model: "claude-test",
          };
        },
        loopOpts: {
          engine: {},
          model: "claude-test",
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        } as any,
        runId: `run-otel-error-${captureToolResults}`,
        threadId: null,
        userId: null,
        config: {
          ...DEFAULT_OBSERVABILITY_CONFIG,
          enabled: true,
          captureToolResults,
        },
      });

      const toolSpan = spans.find((span) =>
        span.name.startsWith("execute_tool "),
      );
      expect(toolSpan?.status?.code).toBe(SPAN_STATUS_ERROR);
      expect(toolSpan?.status?.message).toBe("Tool call failed");
      expect(JSON.stringify(spans)).not.toContain("compound-secret");
      expect(JSON.stringify(spans)).not.toContain("compound-private-key");
    }
  });

  it("records unsampled GenAI and tool metrics for each call", async () => {
    const recorded: Array<{
      instrument: string;
      value: number;
      attributes?: Record<string, string | number>;
    }> = [];
    const instrument = (name: string) => {
      const write = (
        value: number,
        attributes?: Record<string, string | number>,
      ) => recorded.push({ instrument: name, value, attributes });
      return { record: write, add: write };
    };
    const unregister = registerObservabilityProvider({
      meterProvider: {
        getMeter: () => ({
          createHistogram: instrument,
          createCounter: instrument,
        }),
      },
    });
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);
    try {
      await instrumentAgentLoop({
        runAgentLoop: async ({
          send,
          onUsage,
          onModelInput,
          onModelDispatchStarted,
        }) => {
          onModelInput?.([{ role: "user", content: "first model input" }]);
          send({ type: "model_stream", status: "start" });
          onUsage?.({
            inputTokens: 12,
            outputTokens: 4,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            model: "claude-test",
          } as any);
          send({ type: "model_stream", status: "end", reason: "tool_use" });
          send({ type: "tool_start", tool: "my-tool", input: {}, id: "t1" });
          send({
            type: "tool_done",
            tool: "my-tool",
            result: "boom",
            id: "t1",
            isError: true,
          } as any);
          onModelInput?.([{ role: "user", content: "failing retry input" }]);
          onModelDispatchStarted?.();
          throw new Error("provider down");
        },
        loopOpts: {
          engine: { name: "anthropic", supportedModels: ["claude-test"] },
          model: "claude-test",
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          onModelInput: () => {},
          signal: new AbortController().signal,
        } as any,
        runId: "run-metrics",
        threadId: "thread-1",
        userId: "user-1",
        config: {
          ...DEFAULT_OBSERVABILITY_CONFIG,
          enabled: true,
          capturePrompts: false,
        },
      }).catch(() => {});
    } finally {
      unregister();
    }

    const chat = {
      "gen_ai.operation.name": "chat",
      "gen_ai.request.model": "claude-test",
      "gen_ai.provider.name": "anthropic",
    };
    expect(
      recorded
        .filter((r) => r.instrument === "gen_ai.client.operation.duration")
        .map((r) => r.attributes),
    ).toEqual([chat, { ...chat, "error.type": "_OTHER" }]);
    expect(
      recorded
        .filter((r) => r.instrument === "gen_ai.client.token.usage")
        .map((r) => [r.attributes?.["gen_ai.token.type"], r.value]),
    ).toEqual([
      ["input", 12],
      ["output", 4],
    ]);
    expect(
      recorded.filter((r) => r.instrument === "agent_native.tool.calls"),
    ).toEqual([
      {
        instrument: "agent_native.tool.calls",
        value: 1,
        attributes: { "gen_ai.tool.name": "other", "error.type": "tool_error" },
      },
    ]);
    const modelSpans = spans.filter((span) => span.name.startsWith("chat "));
    expect(modelSpans.map((span) => span.attributes["llm.call_index"])).toEqual(
      [0, 1],
    );
    expect(modelSpans.map((span) => span.status?.code)).toEqual([
      SPAN_STATUS_OK,
      SPAN_STATUS_ERROR,
    ]);
  });

  it("labels a retried model call with its own error code", async () => {
    const recorded: Array<{
      instrument: string;
      attributes?: Record<string, string | number>;
    }> = [];
    const instrument = (name: string) => {
      const write = (
        _value: number,
        attributes?: Record<string, string | number>,
      ) => recorded.push({ instrument: name, attributes });
      return { record: write, add: write };
    };
    const unregister = registerObservabilityProvider({
      meterProvider: {
        getMeter: () => ({
          createHistogram: instrument,
          createCounter: instrument,
        }),
      },
    });
    try {
      await instrumentAgentLoop({
        runAgentLoop: async ({ send }) => {
          send({ type: "model_stream", status: "start" });
          send({
            type: "model_stream",
            status: "end",
            reason: "error",
            errorCode: "http_429",
          });
          send({ type: "model_stream", status: "start" });
          send({ type: "model_stream", status: "end", reason: "end_turn" });
        },
        loopOpts: {
          engine: { name: "anthropic", supportedModels: ["claude-test"] },
          model: "claude-test",
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        } as any,
        runId: "run-retry-metrics",
        threadId: "thread-1",
        userId: "user-1",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      });
    } finally {
      unregister();
    }

    expect(
      recorded
        .filter((r) => r.instrument === "gen_ai.client.operation.duration")
        .map((r) => r.attributes?.["error.type"]),
    ).toEqual(["http_429", undefined]);
  });

  it("keeps a retried model span's own error code", async () => {
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        send({
          type: "model_stream",
          status: "end",
          reason: "error",
          errorCode: "http_429",
        });
        send({ type: "clear" });
        send({ type: "model_stream", status: "start" });
        send({ type: "model_stream", status: "end", reason: "end_turn" });
        await new Promise((resolve) => setTimeout(resolve, 0));
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-otel-retry-code",
      threadId: "thread-1",
      userId: "user-1",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    const modelSpans = spans.filter((span) => span.name.startsWith("chat "));
    expect(
      modelSpans.map((span) => span.attributes["agent.error_code"]),
    ).toEqual(["http_429", undefined]);
  });

  it("exports each bracketed model call as a live child span", async () => {
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);
    let modelSpanWasLive = false;

    await instrumentAgentLoop({
      runAgentLoop: async ({ send, onUsage }) => {
        send({ type: "model_stream", status: "start" });
        await new Promise((resolve) => setTimeout(resolve, 0));
        const startedModelSpan = spans.find((span) =>
          span.name.startsWith("chat "),
        );
        modelSpanWasLive =
          startedModelSpan !== undefined && !startedModelSpan.ended;
        onUsage?.({
          inputTokens: 12,
          outputTokens: 4,
          cacheReadTokens: 2,
          cacheWriteTokens: 0,
          model: "claude-sonnet-4-5",
        } as any);
        send({
          type: "model_stream",
          status: "end",
          reason: "end_turn",
        });
        await new Promise((resolve) => setTimeout(resolve, 0));
        return {
          inputTokens: 12,
          outputTokens: 4,
          cacheReadTokens: 2,
          cacheWriteTokens: 0,
          model: "claude-sonnet-4-5",
          usageReported: true,
          llmCalls: 1,
        };
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-sonnet-4-5",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-otel-live-llm",
      threadId: "thread-1",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    const runSpan = spans.find((span) => span.name === "invoke_agent");
    const modelSpan = spans.find((span) => span.name.startsWith("chat "));
    expect(modelSpanWasLive).toBe(true);
    expect(modelSpan?.parent).toBe(runSpan);
    expect(modelSpan?.attributes).toMatchObject({
      "gen_ai.request.model": "claude-sonnet-4-5",
      "llm.call_index": 0,
      "gen_ai.response.finish_reasons": ["end_turn"],
      "gen_ai.usage.input_tokens": 12,
      "gen_ai.usage.output_tokens": 4,
      "gen_ai.usage.cache_read.input_tokens": 2,
      "llm.cost_cents_x100": expect.any(Number),
    });
    expect(modelSpan?.status?.code).toBe(SPAN_STATUS_OK);
    expect(modelSpan?.ended).toBe(true);
  });

  it("prices a model call's 1h cache writes at the 1h rate on its span", async () => {
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);
    const callUsage = {
      inputTokens: 3_000,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 3_000,
      cacheWrite1hTokens: 2_000,
      model: "claude-opus-5-5",
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send, onUsage }) => {
        send({ type: "model_stream", status: "start" });
        await new Promise((resolve) => setTimeout(resolve, 0));
        onUsage?.(callUsage as any);
        send({
          type: "model_stream",
          status: "end",
          reason: "end_turn",
        });
        await new Promise((resolve) => setTimeout(resolve, 0));
        return { ...callUsage, usageReported: true, llmCalls: 1 };
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-opus-5-5",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-otel-1h-writes",
      threadId: "thread-1",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    const modelSpan = spans.find((span) => span.name.startsWith("chat "));
    // 1,000 tokens at the 5m write rate plus 2,000 at the 1h write rate.
    expect(modelSpan?.attributes["llm.cost_cents_x100"]).toBe(50 + 160);
  });

  it.each([
    ["claude-test", true],
    ["claude-sonnet-4-5", false],
  ])(
    "persists %s with cost unavailable = %s on its span, run span and summary",
    async (model, unavailable) => {
      const { runtime } = createRecordingTracer();
      __setAgentTraceRuntimeForTests(runtime as any);
      const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
        [];
      vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(
        async (span) => {
          persistedSpans.push(span);
        },
      );
      const summaries: Parameters<typeof traceStore.upsertTraceSummary>[0][] =
        [];
      vi.spyOn(traceStore, "upsertTraceSummary").mockImplementation(
        async (summary) => {
          summaries.push(summary);
        },
      );
      const callUsage = {
        inputTokens: 1_000,
        outputTokens: 100,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        model,
      };

      await instrumentAgentLoop({
        runAgentLoop: async ({ send, onUsage }) => {
          send({ type: "model_stream", status: "start" });
          await new Promise((resolve) => setTimeout(resolve, 0));
          onUsage?.(callUsage as any);
          send({ type: "model_stream", status: "end", reason: "end_turn" });
          await new Promise((resolve) => setTimeout(resolve, 0));
          return { ...callUsage, usageReported: true, llmCalls: 1 };
        },
        loopOpts: {
          engine: { name: "anthropic" },
          model,
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        } as any,
        runId: `run-cost-unavailable-${unavailable}`,
        threadId: "thread-1",
        userId: "user@example.com",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      });
      await new Promise((resolve) => setTimeout(resolve, 0));

      const llmSpan = persistedSpans.find((s) => s.spanType === "llm_call");
      const runSpan = persistedSpans.find((s) => s.spanType === "agent_run");
      const flag = (value: { costUnavailable?: boolean } | undefined) =>
        value?.costUnavailable === true;
      expect(llmSpan).toBeDefined();
      expect(flag(llmSpan)).toBe(unavailable);
      expect(flag(runSpan)).toBe(unavailable);
      expect(flag(summaries[0])).toBe(unavailable);
      if (unavailable) {
        expect(summaries[0]?.totalCostCentsX100).toBe(0);
      } else {
        expect(llmSpan!.costCentsX100).toBeGreaterThan(0);
      }
    },
  );

  it("ends an interrupted model attempt before a retry starts", async () => {
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);
    let firstSpanEndedBeforeRetry = false;

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        send({ type: "model_stream", status: "end" });
        await new Promise((resolve) => setTimeout(resolve, 0));
        send({ type: "clear" });
        firstSpanEndedBeforeRetry =
          spans.find((span) => span.name.startsWith("chat "))?.ended ?? false;
        send({ type: "model_stream", status: "start" });
        send({ type: "model_stream", status: "end", reason: "end_turn" });
        return {
          inputTokens: 12,
          outputTokens: 4,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        };
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-otel-retry",
      threadId: "thread-1",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    const modelSpans = spans.filter((span) => span.name.startsWith("chat "));
    expect(firstSpanEndedBeforeRetry).toBe(true);
    expect(modelSpans[0]?.status?.code).toBe(SPAN_STATUS_ERROR);
    expect(modelSpans[0]?.ended).toBe(true);
  });

  it("keeps a provider error on a model span when its stream closes first", async () => {
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        send({ type: "model_stream", status: "end" });
        throw new Error("provider stream reset");
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-otel-model-error",
      threadId: "thread-1",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    }).catch(() => {});

    const runSpan = spans.find((span) => span.name === "invoke_agent");
    const modelSpan = spans.find((span) => span.name.startsWith("chat "));
    expect(modelSpan?.parent).toBe(runSpan);
    expect(modelSpan?.status).toEqual({
      code: SPAN_STATUS_ERROR,
      message: "Agent run failed (unknown)",
    });
    expect(modelSpan?.ended).toBe(true);
  });

  it("counts bracketed model attempts when a later call throws", async () => {
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        send({ type: "model_stream", status: "end", reason: "tool_use" });
        send({ type: "model_stream", status: "start" });
        throw new Error("second provider failure");
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-otel-partial-failure",
      threadId: "thread-1",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    }).catch(() => {});

    const runSpan = spans.find((span) => span.name === "invoke_agent");
    expect(runSpan?.attributes["agent.llm_calls"]).toBe(2);
    expect(runSpan?.attributes).not.toHaveProperty("gen_ai.usage.input_tokens");
    expect(runSpan?.attributes).not.toHaveProperty(
      "gen_ai.usage.output_tokens",
    );
  });

  it("distinguishes explicit tool failures from legacy inferred errors", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });
    const { tracer, spans } = createRecordingTracer();
    __setAgentTracerForTests(tracer as any);

    const loopOpts: any = {
      engine: { name: "builder" },
      model: "gpt-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", tool: "mutate", input: {} });
        send({
          type: "tool_done",
          tool: "mutate",
          result: "Invalid action parameters for mutate: input did not match.",
          isError: true,
        });
        send({ type: "tool_start", tool: "legacy-read", input: {} });
        send({
          type: "tool_done",
          tool: "legacy-read",
          result: "Error: private legacy failure detail",
        });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "gpt-test",
        };
      },
      loopOpts,
      runId: "run-explicit-tool-error",
      threadId: "thread-1",
      userId: "user@example.com",
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const toolSpan = spans.find((span) =>
      span.name.startsWith("execute_tool "),
    );
    expect(toolSpan?.status?.code).toBe(SPAN_STATUS_ERROR);
    expect(toolSpan?.status?.message).toBe("Tool call failed");

    const runSpan = spans.find((span) => span.name === "invoke_agent");
    expect(runSpan?.attributes["agent.tool_calls"]).toBe(2);
    expect(runSpan?.attributes["agent.successful_tools"]).toBe(0);
    expect(runSpan?.attributes["agent.failed_tools"]).toBe(2);

    expect(events).toHaveLength(1);
    expect(events[0]?.properties).toMatchObject({
      tool_calls: 2,
      successful_tools: 0,
      failed_tools: 2,
      tools: [
        {
          name: "mutate",
          status: "error",
          error_class: "tool_error",
        },
        {
          name: "legacy-read",
          status: "error",
          error_class: "legacy_inferred_error",
        },
      ],
      tools_truncated: false,
    });
  });

  it("omits tool error text even when captureToolResults is opted in", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "builder" },
      model: "gpt-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };
    const longError = `HubSpot 500: ${"x".repeat(600)}`;

    const runOnce = async (captureToolResults: boolean, result = longError) => {
      await instrumentAgentLoop({
        runAgentLoop: async ({ send }) => {
          send({ type: "tool_start", tool: "account-deep-dive", input: {} });
          send({
            type: "tool_done",
            tool: "account-deep-dive",
            result,
            isError: true,
          });
          return {
            inputTokens: 10,
            outputTokens: 5,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            model: "gpt-test",
          };
        },
        loopOpts,
        runId: `run-${captureToolResults}`,
        threadId: "thread-1",
        userId: "user@example.com",
        config: {
          ...DEFAULT_OBSERVABILITY_CONFIG,
          enabled: true,
          captureToolResults,
        },
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    };

    await runOnce(false);
    const tools = events[0]?.properties?.tools as Array<
      Record<string, unknown>
    >;
    expect(tools[0]?.error_message).toBeUndefined();

    events.length = 0;
    await runOnce(true);
    const toolsWithCapture = events[0]?.properties?.tools as Array<
      Record<string, unknown>
    >;
    expect(toolsWithCapture[0]?.error_message).toBeUndefined();
    expect(toolsWithCapture[0]?.error_class).toBe("tool_error");
  });

  it("no-ops (emits no spans) when no provider is registered", async () => {
    __setAgentTracerForTests(null);

    const loopOpts: any = {
      engine: {},
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    const usage = await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", tool: "read", input: {} });
        send({ type: "tool_done", tool: "read", result: "ok" });
        return {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        };
      },
      loopOpts,
      runId: "run-otel-2",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    expect(usage.model).toBe("claude-test");
  });

  it("allows recoverable run-timeout aborts to be classified as successful run spans", async () => {
    const { tracer, spans } = createRecordingTracer();
    __setAgentTracerForTests(tracer as any);
    const controller = new AbortController();

    const loopOpts: any = {
      engine: {},
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: controller.signal,
    };

    await expect(
      instrumentAgentLoop({
        runAgentLoop: async () => {
          controller.abort("run_timeout");
          throw new Error("This operation was aborted");
        },
        loopOpts,
        runId: "run-timeout-classified",
        threadId: "thread-1",
        userId: "user@example.com",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
        classifyError: () => ({
          status: "success",
          errorMessage: null,
          metadata: {
            terminalReason: "run_timeout",
            recoverableContinuation: true,
          },
        }),
      }),
    ).rejects.toThrow("This operation was aborted");

    const runSpan = spans.find((span) => span.name === "invoke_agent");
    expect(runSpan?.status?.code).toBe(SPAN_STATUS_OK);
    expect(runSpan?.status?.message).toBeUndefined();
    expect(runSpan?.ended).toBe(true);
  });

  it("reports trace latency through children only, with tool time removed from the generation", async () => {
    const clock = manualClock();
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        clock.advance(20);
        send({ type: "tool_done", id: "a", tool: "read", result: "ok" });
        clock.advance(5);
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-latency",
      threadId: "thread-latency",
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const trace = byName.get("$ai_trace")?.[0];
    const generation = byName.get("$ai_generation")?.[0];
    const span = byName.get("$ai_span")?.[0];
    expect(trace).toBeDefined();
    expect(generation).toBeDefined();
    expect(span).toBeDefined();

    expect(trace?.properties).not.toHaveProperty("$ai_latency");
    expect(trace?.properties?.duration_ms).toEqual(expect.any(Number));

    const spanLatency = span?.properties?.["$ai_latency"] as number;
    const generationLatency = generation?.properties?.["$ai_latency"] as number;
    const runSeconds = (trace?.properties?.duration_ms as number) / 1000;
    expect(runSeconds).toBe(0.025);
    expect(spanLatency).toBe(0.02);
    expect(generationLatency).toBe(0.005);
  });

  it("measures generation latency from model_stream brackets when present", async () => {
    const clock = manualClock();
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        clock.advance(20);
        send({ type: "model_stream", status: "end" });

        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        send({ type: "tool_start", id: "b", tool: "search", input: {} });
        clock.advance(40);
        send({ type: "tool_done", id: "a", tool: "read", result: "ok" });
        send({ type: "tool_done", id: "b", tool: "search", result: "ok" });

        send({ type: "model_stream", status: "start" });
        clock.advance(20);
        send({ type: "model_stream", status: "end" });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
          llmCalls: 2,
        };
      },
      loopOpts,
      runId: "run-measured",
      threadId: "thread-measured",
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const trace = byName.get("$ai_trace")?.[0];
    const generations = byName.get("$ai_generation") ?? [];
    const spans = byName.get("$ai_span") ?? [];
    expect(spans).toHaveLength(2);

    expect(generations).toHaveLength(2);
    expect(
      generations.map((e) => e.properties?.["$ai_latency"] as number),
    ).toEqual([0.02, 0.02]);
    expect(generations.map((e) => e.properties?.latency_source)).toEqual([
      "measured",
      "measured",
    ]);
    expect(spans.map((e) => e.properties?.["$ai_parent_id"])).toEqual([
      generations[0]?.properties?.["$ai_span_id"],
      generations[0]?.properties?.["$ai_span_id"],
    ]);
    expect(generations.map((e) => e.properties?.["$ai_request_count"])).toEqual(
      [1, 1],
    );

    const runSeconds = (trace?.properties?.duration_ms as number) / 1000;
    expect(runSeconds).toBe(0.08);

    expect(spans.map((e) => e.properties?.["$ai_latency"] as number)).toEqual([
      0.04, 0.04,
    ]);
  });

  it("gives each round-trip its own prompt, answer, and tokens", async () => {
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [{ name: "read", description: "Read a file", inputSchema: {} }],
      messages: [{ role: "user", content: "read the config" }],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send, onUsage, onModelInput }) => {
        onModelInput?.([
          { role: "user", content: "context after transformation" },
        ]);
        send({ type: "model_stream", status: "start" });
        send({ type: "text", text: "Let me look." });
        onUsage?.({
          inputTokens: 100,
          outputTokens: 10,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        } as any);
        send({ type: "model_stream", status: "end", reason: "tool_use" });

        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        send({ type: "tool_done", id: "a", tool: "read", result: "ok" });

        onModelInput?.([
          { role: "user", content: "context after transformation" },
          { role: "assistant", content: "Let me look." },
          { role: "user", content: "ok" },
        ]);
        send({ type: "model_stream", status: "start" });
        send({ type: "text", text: "Port 8080." });
        onUsage?.({
          inputTokens: 300,
          outputTokens: 20,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        } as any);
        send({ type: "model_stream", status: "end", reason: "end_turn" });
        return {
          inputTokens: 400,
          outputTokens: 30,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
          llmCalls: 2,
        };
      },
      loopOpts,
      runId: "run-split",
      threadId: "thread-split",
      userId: "user@example.com",
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const generations = byName.get("$ai_generation") ?? [];
    expect(generations).toHaveLength(2);

    expect(generations.map((e) => e.properties?.["$ai_input_tokens"])).toEqual([
      100, 300,
    ]);
    expect(generations.map((e) => e.properties?.["$ai_output_tokens"])).toEqual(
      [10, 20],
    );

    expect(generations[0]?.properties?.["$ai_input"]).toEqual([
      { role: "user", content: "context after transformation" },
    ]);
    expect(generations[1]?.properties?.["$ai_input"]).toEqual([
      { role: "user", content: "context after transformation" },
      { role: "assistant", content: "Let me look." },
      { role: "user", content: "ok" },
    ]);
    expect(generations[0]?.properties?.["$ai_output_choices"]).toEqual([
      {
        role: "assistant",
        content: "Let me look.",
        tool_calls: [
          {
            type: "function",
            id: expect.any(String),
            function: { name: "read" },
          },
        ],
      },
    ]);
    expect(generations[1]?.properties?.["$ai_output_choices"]).toEqual([
      { role: "assistant", content: "Port 8080." },
    ]);

    expect(generations.map((e) => e.properties?.["$ai_stop_reason"])).toEqual([
      "tool_use",
      "end_turn",
    ]);

    expect(generations[0]?.properties).not.toHaveProperty("$ai_tools");
    expect(generations[1]?.properties).not.toHaveProperty("$ai_tools");
  });

  it("keeps the observed prompt when a model call fails before stream start", async () => {
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ onModelInput, onModelDispatchStarted }) => {
        onModelInput?.([
          { role: "user", content: "transformed prompt sent to the model" },
        ]);
        onModelDispatchStarted?.();
        throw new Error("provider failed before streaming");
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [{ role: "user", content: "original request" }],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-model-failed-before-stream",
      threadId: null,
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    }).catch(() => {});

    await new Promise((resolve) => setTimeout(resolve, 0));

    const failed = byName.get("$ai_generation")?.[0];
    expect(failed?.properties?.["$ai_is_error"]).toBe(true);
    expect(failed?.properties?.["$ai_input"]).toEqual([
      { role: "user", content: "transformed prompt sent to the model" },
    ]);
  });

  it("records zero model calls when failure happens before dispatch", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_trace" || event.name === "$ai_generation") {
          events.push(event);
        }
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ onModelInput }) => {
        onModelInput?.([{ role: "user", content: "safe test request" }]);
        throw new Error("aborted before provider dispatch");
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-failed-before-model-dispatch",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    }).catch(() => {});

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events.filter((event) => event.name === "$ai_generation")).toEqual(
      [],
    );
    expect(
      events.find((event) => event.name === "$ai_trace")?.properties?.llm_calls,
    ).toBe(0);
  });

  it("records terminal pre-stream failures without capturing prompts", async () => {
    const events: TrackingEvent[] = [];
    const recorded: Array<{
      instrument: string;
      value: number;
      attributes?: Record<string, string | number>;
    }> = [];
    const instrument = (name: string) => {
      const write = (
        value: number,
        attributes?: Record<string, string | number>,
      ) => recorded.push({ instrument: name, value, attributes });
      return { record: write, add: write };
    };
    const unregister = registerObservabilityProvider({
      meterProvider: {
        getMeter: () => ({
          createHistogram: instrument,
          createCounter: instrument,
        }),
      },
    });
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation" || event.name === "$ai_trace") {
          events.push(event);
        }
      },
    });

    const clock = manualClock();
    const privatePrompt = "keep this prompt out of telemetry";
    let modelInputObserver: unknown;
    try {
      await instrumentAgentLoop({
        runAgentLoop: async ({ onModelInput, onModelDispatchStarted }) => {
          modelInputObserver = onModelInput;
          onModelInput?.([{ role: "user", content: privatePrompt }]);
          onModelDispatchStarted?.();
          clock.advance(50);
          throw new Error("provider failed before streaming");
        },
        loopOpts: {
          engine: { name: "anthropic", supportedModels: ["claude-test"] },
          model: "claude-test",
          systemPrompt: "hidden system prompt",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        } as any,
        runId: "run-terminal-pre-stream-without-capture",
        threadId: null,
        userId: null,
        config: {
          ...DEFAULT_OBSERVABILITY_CONFIG,
          enabled: true,
          captureLlmSpans: true,
          capturePrompts: false,
        },
      }).catch(() => {});
    } finally {
      unregister();
    }

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(modelInputObserver).toBeTypeOf("function");
    const generations = events.filter(
      (event) => event.name === "$ai_generation",
    );
    expect(generations).toHaveLength(1);
    expect(generations[0]?.properties).not.toHaveProperty("$ai_input");
    expect(
      events.find((event) => event.name === "$ai_trace")?.properties?.llm_calls,
    ).toBe(1);
    expect(JSON.stringify({ events, persistedSpans })).not.toContain(
      privatePrompt,
    );
    expect(
      persistedSpans.find((span) => span.spanType === "llm_call"),
    ).toMatchObject({ status: "error", durationMs: 50, metadata: null });

    const modelSpan = spans.find((span) => span.name.startsWith("chat "));
    expect(modelSpan).toMatchObject({
      attributes: { "llm.call_index": 0 },
      status: { code: SPAN_STATUS_ERROR },
      startTime: 1_700_000_000_000,
      endTime: 1_700_000_000_050,
      ended: true,
    });
    expect(
      recorded.find(
        (metric) => metric.instrument === "gen_ai.client.operation.duration",
      ),
    ).toMatchObject({
      value: 0.05,
      attributes: { "error.type": "_OTHER" },
    });
  });

  it("keeps a later pre-stream failure input after earlier model round trips", async () => {
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({
        send,
        onModelInput,
        onModelDispatchStarted,
        onUsage,
      }) => {
        onModelInput?.([
          { role: "user", content: "first model invocation input" },
        ]);
        onModelDispatchStarted?.();
        send({ type: "model_stream", status: "start" });
        onUsage?.({
          inputTokens: 100,
          outputTokens: 10,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        } as any);
        send({ type: "model_stream", status: "end", reason: "tool_use" });
        onModelInput?.([
          { role: "user", content: "later invocation failed before streaming" },
        ]);
        onModelDispatchStarted?.();
        throw new Error("second model call failed before streaming");
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-later-model-failed-before-stream",
      threadId: null,
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    }).catch(() => {});

    await new Promise((resolve) => setTimeout(resolve, 0));

    const generations = byName.get("$ai_generation") ?? [];
    expect(generations).toHaveLength(2);
    expect(generations[0]?.properties?.["$ai_input"]).toEqual([
      { role: "user", content: "first model invocation input" },
    ]);
    expect(generations[0]?.properties?.["$ai_is_error"]).toBe(false);
    expect(generations[1]?.properties?.["$ai_input"]).toEqual([
      {
        role: "user",
        content: "later invocation failed before streaming",
      },
    ]);
    expect(generations[1]?.properties?.["$ai_is_error"]).toBe(true);
    expect(
      (generations[1]?.properties?.["$ai_error"] as { message: string })
        ?.message,
    ).toBe("Agent run failed (unknown)");
    expect(byName.get("$ai_trace")?.[0]?.properties?.llm_calls).toBe(2);
  });

  it("preserves each failed retry attempt before replacing its pending input", async () => {
    const events: TrackingEvent[] = [];
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    const { spans, runtime } = createRecordingTracer();
    __setAgentTraceRuntimeForTests(runtime as any);
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation" || event.name === "$ai_trace") {
          events.push(event);
        }
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({
        onModelInput,
        onModelDispatchStarted,
        send,
        onUsage,
      }) => {
        onModelInput?.([{ role: "user", content: "first attempt prompt" }]);
        onModelDispatchStarted?.();
        onModelInput?.([{ role: "user", content: "retried prompt" }]);
        send({ type: "model_stream", status: "start" });
        onUsage?.({
          inputTokens: 4,
          outputTokens: 2,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          llmCalls: 2,
        } as any);
        send({ type: "text", text: "retried answer" });
        send({ type: "model_stream", status: "end", reason: "end_turn" });
        return {
          inputTokens: 4,
          outputTokens: 2,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
          llmCalls: 2,
        };
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-retried-model-input",
      threadId: null,
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const llmSpans = persistedSpans.filter(
      (span) => span.spanType === "llm_call",
    );
    expect(llmSpans).toHaveLength(2);
    expect(llmSpans[0]).toMatchObject({
      status: "error",
      errorMessage: "Model attempt failed before streaming and was retried.",
      metadata: { input: [{ role: "user", content: "first attempt prompt" }] },
    });
    expect(llmSpans[1]).toMatchObject({
      status: "success",
      metadata: { input: [{ role: "user", content: "retried prompt" }] },
    });
    expect(
      events.filter((event) => event.name === "$ai_generation"),
    ).toHaveLength(2);
    expect(
      events.find((event) => event.name === "$ai_trace")?.properties?.llm_calls,
    ).toBe(2);
    const modelSpans = spans.filter((span) => span.name.startsWith("chat "));
    expect(modelSpans.map((span) => span.attributes["llm.call_index"])).toEqual(
      [0, 1],
    );
    expect(modelSpans.map((span) => span.status?.code)).toEqual([
      SPAN_STATUS_ERROR,
      SPAN_STATUS_OK,
    ]);
  });

  it("marks partial assistant output incomplete when a model stream is interrupted", async () => {
    const persistedSpans: Parameters<typeof traceStore.insertTraceSpan>[0][] =
      [];
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ onModelInput, send }) => {
        onModelInput?.([{ role: "user", content: "finish the response" }]);
        send({ type: "model_stream", status: "start" });
        send({ type: "text", text: "partial assistant output" });
        throw new Error("provider disconnected");
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-interrupted-assistant-output",
      threadId: null,
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    }).catch(() => {});

    await new Promise((resolve) => setTimeout(resolve, 0));

    const llmSpan = persistedSpans.find((span) => span.spanType === "llm_call");
    expect(llmSpan?.status).toBe("error");
    expect(llmSpan?.metadata).toMatchObject({ output_truncated: true });
    expect(llmSpan?.metadata?.output).toEqual([
      {
        role: "assistant",
        content: "partial assistant output\n[truncated]",
      },
    ]);
  });

  it("marks the failing layer: the model call, the tool, or the run", async () => {
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        send({ type: "model_stream", status: "end" });
        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        send({
          type: "tool_done",
          id: "a",
          tool: "read",
          result: "boom",
          isError: true,
        });
        send({ type: "error", error: "read failed" } as any);
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
          llmCalls: 1,
        };
      },
      loopOpts,
      runId: "run-tool-failed",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(byName.get("$ai_span")?.[0]?.properties?.["$ai_is_error"]).toBe(
      true,
    );
    expect(byName.get("$ai_trace")?.[0]?.properties?.["$ai_is_error"]).toBe(
      true,
    );
    expect(
      byName.get("$ai_generation")?.[0]?.properties?.["$ai_is_error"],
    ).toBe(false);

    byName.clear();

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        throw new Error("provider stream reset");
      },
      loopOpts,
      runId: "run-model-failed",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    }).catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 0));

    const failed = byName.get("$ai_generation")?.[0];
    expect(failed?.properties?.["$ai_is_error"]).toBe(true);
    expect(
      (failed?.properties?.["$ai_error"] as { message: string })?.message,
    ).toBe("Agent run failed (unknown)");
  });

  it("never reports a failure with nothing in $ai_error", async () => {
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ onModelDispatchStarted }) => {
        onModelDispatchStarted?.();
        throw new Error("boom");
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-silent-failure",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      classifyError: () => ({ status: "error", errorMessage: null }),
    }).catch(() => {});

    await new Promise((resolve) => setTimeout(resolve, 0));

    for (const event of [
      byName.get("$ai_trace")?.[0],
      byName.get("$ai_generation")?.[0],
    ]) {
      expect(event?.properties?.["$ai_is_error"]).toBe(true);
      expect(
        (event?.properties?.["$ai_error"] as { message: string })?.message,
      ).toBeTruthy();
      expect(event?.properties?.["$ai_error_type"]).toBeTruthy();
    }
  });

  it("keeps a failed call red and a finished call's tokens after a later throw", async () => {
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ send, onUsage }) => {
        send({ type: "model_stream", status: "start" });
        onUsage?.({
          inputTokens: 100,
          outputTokens: 10,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        } as any);
        send({ type: "model_stream", status: "end", reason: "tool_use" });
        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        send({ type: "tool_done", id: "a", tool: "read", result: "ok" });
        send({ type: "model_stream", status: "start" });
        send({ type: "model_stream", status: "end", reason: "error" });
        throw new Error("provider stream error");
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-late-throw",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    }).catch(() => {});

    await new Promise((resolve) => setTimeout(resolve, 0));

    const generations = byName.get("$ai_generation") ?? [];
    expect(generations).toHaveLength(2);
    expect(generations[0]?.properties?.["$ai_input_tokens"]).toBe(100);
    expect(generations[0]?.properties?.["$ai_is_error"]).toBe(false);
    expect(generations[1]?.properties?.["$ai_is_error"]).toBe(true);
    expect(generations[1]?.properties?.["$ai_stop_reason"]).toBe("error");
    expect(byName.get("$ai_span")?.[0]?.properties?.["$ai_parent_id"]).toBe(
      generations[0]?.properties?.["$ai_span_id"],
    );
  });

  it("keeps an interrupted tool under the call that requested it", async () => {
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        send({ type: "model_stream", status: "end", reason: "tool_use" });
        send({ type: "tool_start", id: "hung", tool: "slow-read", input: {} });
        throw new Error("run timed out");
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-interrupted-parent",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    }).catch(() => {});

    await new Promise((resolve) => setTimeout(resolve, 0));

    const generation = byName.get("$ai_generation")?.[0];
    const span = byName.get("$ai_span")?.[0];
    expect(span?.properties?.["$ai_parent_id"]).toBe(
      generation?.properties?.["$ai_span_id"],
    );
    expect(span?.properties?.["$ai_error_type"]).toBe("interrupted");
    expect(generation?.properties?.tool_calls).toBe(1);
  });

  it("stamps generations and spans at the moment they began", async () => {
    const clock = manualClock();
    const runStart = Date.now();
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        clock.advance(4000);
        send({ type: "model_stream", status: "end", reason: "tool_use" });
        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        clock.advance(1000);
        send({ type: "tool_done", id: "a", tool: "read", result: "ok" });
        send({ type: "model_stream", status: "start" });
        clock.advance(2000);
        send({ type: "model_stream", status: "end", reason: "end_turn" });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
          llmCalls: 2,
        };
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-started-at",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const startOf = (event: TrackingEvent): number =>
      Date.parse(event.timestamp!) - runStart;

    const generations = byName.get("$ai_generation") ?? [];
    const span = byName.get("$ai_span")?.[0];
    expect(generations).toHaveLength(2);
    expect(startOf(generations[0])).toBe(0);
    expect(startOf(span!)).toBe(4000);
    expect(startOf(generations[1])).toBe(5000);
    expect(generations[1]?.properties?.created_at_ms).toBe(runStart + 5000);
  });

  it("labels a derived latency when the engine emits no model_stream", async () => {
    const clock = manualClock();
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        clock.advance(20);
        send({ type: "tool_done", id: "a", tool: "read", result: "ok" });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-derived",
      threadId: "thread-derived",
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(byName.get("$ai_generation")?.[0]?.properties?.latency_source).toBe(
      "derived",
    );
  });

  it("counts overlapping tool spans once when deriving generation latency", async () => {
    const clock = manualClock();
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        send({ type: "tool_start", id: "b", tool: "search", input: {} });
        send({ type: "tool_start", id: "c", tool: "fetch", input: {} });
        clock.advance(40);
        send({ type: "tool_done", id: "a", tool: "read", result: "ok" });
        send({ type: "tool_done", id: "b", tool: "search", result: "ok" });
        send({ type: "tool_done", id: "c", tool: "fetch", result: "ok" });
        clock.advance(30);
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-overlap",
      threadId: "thread-overlap",
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const trace = byName.get("$ai_trace")?.[0];
    const generation = byName.get("$ai_generation")?.[0];
    const spans = byName.get("$ai_span") ?? [];
    expect(spans).toHaveLength(3);

    const runSeconds = (trace?.properties?.duration_ms as number) / 1000;
    const generationLatency = generation?.properties?.["$ai_latency"] as number;
    const summedSpans = spans.reduce(
      (sum, e) => sum + (e.properties?.["$ai_latency"] as number),
      0,
    );

    expect(runSeconds).toBe(0.07);
    expect(summedSpans).toBe(0.12);
    expect(generationLatency).toBe(0.03);
  });

  it("keeps full generation latency when tool spans are not exported", async () => {
    const clock = manualClock();
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        clock.advance(30);
        send({ type: "tool_done", id: "a", tool: "read", result: "ok" });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-no-span-latency",
      threadId: "thread-no-span-latency",
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        captureLlmSpans: false,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const trace = byName.get("$ai_trace")?.[0];
    const generation = byName.get("$ai_generation")?.[0];
    expect(byName.get("$ai_span") ?? []).toHaveLength(0);

    const runSeconds = (trace?.properties?.duration_ms as number) / 1000;
    const generationLatency = generation?.properties?.["$ai_latency"] as number;
    expect(runSeconds).toBe(0.03);
    expect(generationLatency).toBe(0.03);
  });

  it("places a tool span inside the run that contains it", async () => {
    const clock = manualClock();
    const byName = new Map<string, TrackingEvent[]>();
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (!event.name.startsWith("$ai_")) return;
        const list = byName.get(event.name) ?? [];
        list.push(event);
        byName.set(event.name, list);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        clock.advance(40);
        send({ type: "tool_done", id: "a", tool: "read", result: "ok" });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts,
      runId: "run-span-timestamp",
      threadId: "thread-span-timestamp",
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const trace = byName.get("$ai_trace")?.[0];
    const span = byName.get("$ai_span")?.[0];
    expect(span).toBeDefined();

    const runStartMs = Date.parse(trace!.timestamp);
    const runEndMs = runStartMs + (trace!.properties?.duration_ms as number);
    const spanStartMs = Date.parse(span!.timestamp);
    const spanEndMs =
      spanStartMs + (span!.properties?.["$ai_latency"] as number) * 1000;

    expect(spanStartMs).toBe(runStartMs);
    expect(spanEndMs).toBe(runEndMs);
  });

  it("reports $ai_time_to_first_token in seconds while keeping the ms property", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });
    const loopOpts: any = {
      engine: { name: "builder" },
      model: "gpt-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async () => ({
        inputTokens: 10,
        outputTokens: 5,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        model: "gpt-test",
        usageReported: true,
        firstEngineEventAtMs: Date.now() + 2000,
      }),
      loopOpts,
      runId: "run-ttft-seconds",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const props = events[0]?.properties ?? {};
    const ms = props.time_to_first_token_ms as number;
    const seconds = props["$ai_time_to_first_token"] as number;
    expect(ms).toBeGreaterThan(1000);
    expect(seconds).toBeCloseTo(ms / 1000, 2);
  });

  it("reports the run's real LLM round-trip count", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });
    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async () => ({
        inputTokens: 10,
        outputTokens: 5,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        model: "claude-test",
        usageReported: true,
        llmCalls: 4,
      }),
      loopOpts,
      runId: "run-request-count",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events[0]?.properties?.["$ai_request_count"]).toBe(4);
  });

  it("keeps run content on the generations rather than repeating it on the trace", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_trace" || event.name === "$ai_generation") {
          events.push(event);
        }
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }: any) => {
        send({ type: "text", text: "the weather is fine" });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        };
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [{ role: "user", content: "what is the weather?" }],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-trace-state",
      threadId: null,
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const trace = events.find((e) => e.name === "$ai_trace");
    const generation = events.find((e) => e.name === "$ai_generation");
    expect(trace?.properties).not.toHaveProperty("$ai_input_state");
    expect(trace?.properties).not.toHaveProperty("$ai_output_state");
    expect(generation?.properties?.["$ai_input"]).toEqual([
      { role: "user", content: "what is the weather?" },
    ]);
    expect(generation?.properties?.["$ai_output_choices"]).toEqual([
      { role: "assistant", content: "the weather is fine" },
    ]);
  });

  it("carries successful tool output on the span when captureToolResults is on", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_span") events.push(event);
      },
    });

    const run = (captureToolResults: boolean) =>
      instrumentAgentLoop({
        runAgentLoop: async ({ send }: any) => {
          send({ type: "tool_start", id: "a", tool: "read", input: {} });
          send({
            type: "tool_done",
            id: "a",
            tool: "read",
            result: "three matching rows",
          });
          return {
            inputTokens: 1,
            outputTokens: 1,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            model: "claude-test",
          };
        },
        loopOpts: {
          engine: { name: "anthropic" },
          model: "claude-test",
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        } as any,
        runId: `run-tool-output-${captureToolResults}`,
        threadId: null,
        userId: null,
        config: {
          ...DEFAULT_OBSERVABILITY_CONFIG,
          enabled: true,
          captureToolResults,
        },
      });

    await run(false);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toHaveLength(1);
    expect(events[0]?.properties?.["$ai_is_error"]).toBe(false);
    expect(events[0]?.properties?.["$ai_output_state"]).toContain("withheld");
    expect(JSON.stringify(events[0])).not.toContain("three matching rows");

    events.length = 0;
    await run(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events).toHaveLength(1);
    expect(events[0]?.properties?.["$ai_output_state"]).toBe(
      "three matching rows",
    );
  });

  it("stamps each AI event with when it happened, not when the run flushed", async () => {
    const clock = manualClock();
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name.startsWith("$ai_")) events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    const startedAt = Date.now();
    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        clock.advance(30);
        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        send({ type: "tool_done", id: "a", tool: "read", result: "ok" });
        return {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        };
      },
      loopOpts,
      runId: "run-timestamps",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const at = (name: string) =>
      new Date(events.find((e) => e.name === name)?.timestamp ?? 0).getTime();

    expect(at("$ai_trace")).toBeCloseTo(startedAt, -2);
    expect(at("$ai_generation")).toBeCloseTo(startedAt, -2);
    expect(at("$ai_span")).toBeGreaterThan(at("$ai_trace"));
    const generation = events.find((event) => event.name === "$ai_generation");
    expect(generation?.properties.created_at_ms).toEqual(startedAt);
    expect(generation?.properties.ended_at_ms).toEqual(
      (generation?.properties.created_at_ms as number) +
        (generation?.properties.duration_ms as number),
    );
    expect(generation?.properties.ended_at).toEqual(
      new Date(generation?.properties.ended_at_ms as number).toISOString(),
    );
  });
  it("sends $ai_session_id (thread) and $session_id (browser) as distinct ids on every AI event", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name.startsWith("$ai_")) events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        send({ type: "tool_done", id: "a", tool: "read", result: "ok" });
        return {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
        };
      },
      loopOpts,
      runId: "run-sessions",
      threadId: "thread-sessions",
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      browserSessionId: "browser-session-xyz",
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const names = events.map((e) => e.name).sort();
    expect(names).toEqual(["$ai_generation", "$ai_span", "$ai_trace"]);
    for (const event of events) {
      expect(event.properties?.["$ai_session_id"]).toBe("thread-sessions");
      expect(event.properties?.["$session_id"]).toBe("browser-session-xyz");
      expect(event.properties?.["$ai_trace_id"]).toBe("run-sessions");
    }
  });

  it("emits trace and session ids within PostHog's allowed character set", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name.startsWith("$ai_")) events.push(event);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async () => ({
        inputTokens: 1,
        outputTokens: 1,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        model: "claude-test",
      }),
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-1770000000000-a1b2c3",
      threadId: "thread-1770000000000-d4e5f6",
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const allowed = /^[A-Za-z0-9\-_~.@()!':|]+$/;
    for (const event of events) {
      expect(String(event.properties?.["$ai_trace_id"])).toMatch(allowed);
      expect(String(event.properties?.["$ai_session_id"])).toMatch(allowed);
    }
  });

  it("keeps the $ai_trace event to PostHog's trace schema", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_trace") events.push(event);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async () => ({
        inputTokens: 10,
        outputTokens: 5,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        model: "claude-test",
        usageReported: true,
      }),
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-trace-schema",
      threadId: "thread-trace-schema",
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    const aiKeys = Object.keys(events[0]?.properties ?? {})
      .filter((k) => k.startsWith("$ai_"))
      .sort();
    expect(aiKeys).toEqual([
      "$ai_is_error",
      "$ai_model",
      "$ai_provider",
      "$ai_session_id",
      "$ai_span_name",
      "$ai_trace_id",
    ]);
    for (const derived of [
      "$ai_latency",
      "$ai_input_tokens",
      "$ai_output_tokens",
      "$ai_total_cost_usd",
    ]) {
      expect(events[0]?.properties).not.toHaveProperty(derived);
    }
  });

  it("keeps the system prompt out of $ai_input even when capturePrompts is on", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async () => ({
        inputTokens: 10,
        outputTokens: 5,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
        model: "claude-test",
        usageReported: true,
      }),
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "You are a careful assistant.",
        tools: [],
        messages: [{ role: "user", content: "hi" }],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-system-prompt",
      threadId: null,
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events[0]?.properties?.["$ai_input"]).toEqual([
      { role: "user", content: "hi" },
    ]);
    expect(JSON.stringify(events[0])).not.toContain("careful assistant");
    expect(events[0]?.properties?.["$ai_stream"]).toBe(true);
  });

  it("reports the provider HTTP status on a generation", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });

    const loopOpts: any = {
      engine: { name: "anthropic" },
      model: "claude-test",
      systemPrompt: "",
      tools: [],
      messages: [],
      actions: {},
      send: () => {},
      signal: new AbortController().signal,
    };

    await instrumentAgentLoop({
      runAgentLoop: async ({ onModelDispatchStarted }) => {
        onModelDispatchStarted?.();
        return {
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          llmCalls: 1,
        };
      },
      loopOpts,
      runId: "run-http-status-ok",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    });

    const rateLimited = Object.assign(new Error("rate limited"), {
      statusCode: 429,
    });
    await instrumentAgentLoop({
      runAgentLoop: async ({ onModelDispatchStarted }) => {
        onModelDispatchStarted?.();
        throw rateLimited;
      },
      loopOpts: { ...loopOpts },
      runId: "run-http-status-429",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    }).catch(() => {});

    await instrumentAgentLoop({
      runAgentLoop: async ({ onModelDispatchStarted }) => {
        onModelDispatchStarted?.();
        throw new Error("socket hang up");
      },
      loopOpts: { ...loopOpts },
      runId: "run-http-status-unknown",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    }).catch(() => {});

    await new Promise((resolve) => setTimeout(resolve, 0));

    const byRun = new Map(
      events.map((event) => [event.properties?.run_id, event]),
    );
    expect(
      byRun.get("run-http-status-ok")?.properties?.["$ai_http_status"],
    ).toBe(200);
    expect(
      byRun.get("run-http-status-429")?.properties?.["$ai_http_status"],
    ).toBe(429);
    expect(byRun.get("run-http-status-unknown")?.properties).not.toHaveProperty(
      "$ai_http_status",
    );
  });

  it("reads a provider SDK error's `status` as the HTTP status", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ onModelDispatchStarted }) => {
        onModelDispatchStarted?.();
        throw Object.assign(new Error("overloaded"), { status: 529 });
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-sdk-status",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    }).catch(() => {});

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events[0]?.properties?.["$ai_http_status"]).toBe(529);
  });

  it("keeps the failing call's status off the calls that succeeded", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation") events.push(event);
      },
    });

    await instrumentAgentLoop({
      runAgentLoop: async ({ send }) => {
        send({ type: "model_stream", status: "start" });
        send({ type: "model_stream", status: "end", reason: "tool_use" });
        send({ type: "tool_start", id: "a", tool: "read", input: {} });
        send({ type: "tool_done", id: "a", tool: "read", result: "ok" });
        send({ type: "model_stream", status: "start" });
        send({ type: "model_stream", status: "end", reason: "error" });
        throw Object.assign(new Error("rate limited"), { statusCode: 429 });
      },
      loopOpts: {
        engine: { name: "anthropic" },
        model: "claude-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
      } as any,
      runId: "run-http-status-mixed",
      threadId: null,
      userId: null,
      config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
    }).catch(() => {});

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(events).toHaveLength(2);
    expect(events[0]?.properties?.["$ai_http_status"]).toBe(200);
    expect(events[1]?.properties?.["$ai_http_status"]).toBe(429);
  });
  it("reports a failed trace write once per stage and counts it", async () => {
    const recorded: Array<{
      instrument: string;
      value: number;
      attributes?: Record<string, string | number>;
    }> = [];
    const instrument = (name: string) => {
      const write = (
        value: number,
        attributes?: Record<string, string | number>,
      ) => recorded.push({ instrument: name, value, attributes });
      return { record: write, add: write };
    };
    const unregister = registerObservabilityProvider({
      meterProvider: {
        getMeter: () => ({
          createHistogram: instrument,
          createCounter: instrument,
        }),
      },
    });
    const insertSpan = vi
      .spyOn(traceStore, "insertTraceSpan")
      .mockRejectedValue(new Error("span insert failed"));
    vi.spyOn(traceStore, "upsertTraceSummary").mockRejectedValue(
      new Error("summary upsert failed for owner@example.com password=hunter2"),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      await instrumentAgentLoop({
        runAgentLoop: async ({ send }) => {
          send({ type: "model_stream", status: "start" });
          send({ type: "model_stream", status: "end", reason: "tool_use" });
          send({ type: "tool_start", id: "a", tool: "read", input: {} });
          send({ type: "tool_done", id: "a", tool: "read", result: "ok" });
          send({ type: "tool_start", id: "b", tool: "read", input: {} });
          send({ type: "tool_done", id: "b", tool: "read", result: "ok" });
          return {
            inputTokens: 1,
            outputTokens: 1,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            model: "claude-test",
            usageReported: true,
          };
        },
        loopOpts: {
          engine: { name: "anthropic" },
          model: "claude-test",
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        } as any,
        runId: "run-trace-write-failed",
        threadId: "thread-1",
        userId: "user@example.com",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      });
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(insertSpan.mock.calls.length).toBeGreaterThan(1);
      const messages = warn.mock.calls.map(([message]) => String(message));
      expect(
        messages.filter((message) => message.includes("trace spans")),
      ).toHaveLength(1);
      expect(
        messages.filter((message) => message.includes("trace summary")),
      ).toHaveLength(1);
      // The raw driver message can carry a credential or an address.
      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).toContain("summary upsert failed for [email]");
      expect(logged).not.toContain("owner@example.com");
      expect(logged).not.toContain("hunter2");
      expect(
        recorded.filter(
          (entry) =>
            entry.instrument ===
            "agent_native.observability.trace_write_failures",
        ),
      ).toEqual([
        {
          instrument: "agent_native.observability.trace_write_failures",
          value: 1,
          attributes: {
            "agent_native.observability.stage": "spans",
            "error.type": "Error",
          },
        },
        {
          instrument: "agent_native.observability.trace_write_failures",
          value: 1,
          attributes: {
            "agent_native.observability.stage": "summary",
            "error.type": "Error",
          },
        },
      ]);
    } finally {
      unregister();
    }
  });
  it("lets the run's org claim a thread that never recorded one", async () => {
    vi.stubEnv("AGENT_ORG_ID", "org-a");
    vi.spyOn(traceStore, "insertTraceSpan").mockResolvedValue(undefined);
    vi.spyOn(traceStore, "upsertTraceSummary").mockResolvedValue(undefined);
    const adopt = vi
      .spyOn(traceStore, "adoptTraceOrgForThread")
      .mockResolvedValue(undefined);

    try {
      await instrumentAgentLoop({
        runAgentLoop: async () => ({
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        }),
        loopOpts: {
          engine: { name: "anthropic" },
          model: "claude-test",
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        } as any,
        runId: "run-claims-thread",
        threadId: "thread-1",
        userId: "user@example.com",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      });
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(adopt).toHaveBeenCalledWith(
        expect.objectContaining({
          threadId: "thread-1",
          userId: "user@example.com",
          orgId: "org-a",
        }),
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("does not let a run whose summary was not written claim a thread's org", async () => {
    vi.stubEnv("AGENT_ORG_ID", "org-a");
    vi.spyOn(traceStore, "insertTraceSpan").mockResolvedValue(undefined);
    vi.spyOn(traceStore, "upsertTraceSummary").mockRejectedValue(
      new Error("summary upsert failed"),
    );
    const adopt = vi
      .spyOn(traceStore, "adoptTraceOrgForThread")
      .mockResolvedValue(undefined);
    vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      await instrumentAgentLoop({
        runAgentLoop: async () => ({
          inputTokens: 1,
          outputTokens: 1,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "claude-test",
          usageReported: true,
        }),
        loopOpts: {
          engine: { name: "anthropic" },
          model: "claude-test",
          systemPrompt: "",
          tools: [],
          messages: [],
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
        } as any,
        runId: "run-summary-lost",
        threadId: "thread-1",
        userId: "user@example.com",
        config: { ...DEFAULT_OBSERVABILITY_CONFIG, enabled: true },
      });
      await new Promise((resolve) => setTimeout(resolve, 0));

      expect(adopt).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("omits preexisting private model context before the first input capture", async () => {
    const secret = "approved-private-trace-sentinel";
    const persisted: unknown[] = [];
    const span = vi
      .spyOn(traceStore, "insertTraceSpan")
      .mockImplementation(async (value) => {
        persisted.push(value);
      });
    const summary = vi
      .spyOn(traceStore, "upsertTraceSummary")
      .mockImplementation(async (value) => {
        persisted.push(value);
      });
    const adopt = vi
      .spyOn(traceStore, "adoptTraceOrgForThread")
      .mockResolvedValue(undefined);
    const messages = [
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "call",
            toolName: "private",
            content: secret,
            omitFromPersistedHistory: true,
          },
        ],
      },
    ];
    try {
      await instrumentAgentLoop({
        runAgentLoop: async ({ onModelInput, send }) => {
          onModelInput?.(messages);
          send({ type: "model_stream", status: "start" });
          send({ type: "text", text: "live reply" });
          send({ type: "model_stream", status: "end", reason: "end_turn" });
          return {
            inputTokens: 1,
            outputTokens: 1,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            model: "test",
            usageReported: true,
          };
        },
        loopOpts: {
          engine: { name: "test" },
          model: "test",
          systemPrompt: "",
          tools: [],
          messages,
          actions: {},
          send: () => {},
          signal: new AbortController().signal,
          historyPrivacyState: { private: true },
        },
        runId: "run-seeded-private",
        threadId: "thread-seeded-private",
        userId: null,
        config: {
          ...DEFAULT_OBSERVABILITY_CONFIG,
          enabled: true,
          capturePrompts: true,
          captureToolArgs: true,
          captureToolResults: true,
          evalSampleRate: 0,
        },
      });
      await vi.waitFor(() => expect(persisted.length).toBeGreaterThan(0));
      expect(JSON.stringify(persisted)).not.toContain(secret);
    } finally {
      span.mockRestore();
      summary.mockRestore();
      adopt.mockRestore();
    }
  });

  it("redacts the whole private turn from generations and terminal callbacks", async () => {
    const events: TrackingEvent[] = [];
    registerTrackingProvider({
      name: "qa-ai-generation",
      track(event) {
        if (event.name === "$ai_generation" || event.name === "$ai_trace") {
          events.push(event);
        }
      },
    });
    const persistedSpans: unknown[] = [];
    vi.spyOn(traceStore, "insertTraceSpan").mockImplementation(async (span) => {
      persistedSpans.push(span);
    });
    const body = "private-mail-body-sentinel";
    let observedOutcome: unknown;

    await instrumentAgentLoop({
      runAgentLoop: async ({ send, onModelInput, onOutcome }) => {
        onModelInput?.([{ role: "user", content: "fetch thread by id" }]);
        send({ type: "model_stream", status: "start" });
        send({
          type: "tool_input_start",
          id: "private-read-call",
          tool: "get-gmail-thread",
          omitFromPersistedHistory: true,
        });
        send({
          type: "tool_input_delta",
          id: "private-read-call",
          tool: "get-gmail-thread",
          text: body,
          omitFromPersistedHistory: true,
        });
        send({
          type: "tool_start",
          id: "private-read-call",
          tool: "get-gmail-thread",
          input: { threadId: "thread-id", body },
          omitFromPersistedHistory: true,
        });
        send({ type: "model_stream", status: "end", reason: "tool_use" });
        send({
          type: "tool_done",
          id: "private-read-call",
          tool: "get-gmail-thread",
          result: body,
          isError: true,
          errorClass: "input_invalid",
          invalidPaths: [body],
        });
        onModelInput?.([{ role: "tool", content: body }]);
        send({ type: "model_stream", status: "start" });
        send({ type: "text", text: `Summary: ${body}` });
        send({ type: "model_stream", status: "end" });
        onOutcome?.({
          state: "failed",
          code: "private_failure",
          retryable: false,
          message: `Failure included ${body}`,
        });
        return {
          inputTokens: 10,
          outputTokens: 5,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          model: "gpt-test",
          usageReported: true,
        };
      },
      loopOpts: {
        engine: { name: "builder" },
        model: "gpt-test",
        systemPrompt: "",
        tools: [],
        messages: [],
        actions: {},
        send: () => {},
        signal: new AbortController().signal,
        onOutcome: (outcome: unknown) => {
          observedOutcome = outcome;
        },
      } as any,
      runId: "run-private-turn-outcome",
      threadId: "thread-private-turn-outcome",
      userId: null,
      config: {
        ...DEFAULT_OBSERVABILITY_CONFIG,
        enabled: true,
        capturePrompts: true,
        captureToolArgs: true,
        captureToolResults: true,
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(observedOutcome).toEqual({
      state: "failed",
      code: "private_content_omitted",
      retryable: false,
      message: "Private content omitted",
    });
    const generations = events.filter(
      (event) => event.name === "$ai_generation",
    );
    expect(generations.length).toBeGreaterThan(0);
    expect(
      generations.every((event) => event.properties?.tools?.length === 0),
    ).toBe(true);
    expect(
      JSON.stringify({ events, observedOutcome, persistedSpans }),
    ).not.toContain(body);
  });
});
