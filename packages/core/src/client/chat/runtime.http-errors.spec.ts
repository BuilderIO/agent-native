import { describe, expect, it, vi } from "vitest";

import { createHttpAgentChatRuntime } from "./runtime.js";

describe("HTTP chat error handling", () => {
  it("replaces a generic HTTP 500 with recoverable chat guidance", async () => {
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "Internal server error" }), {
            status: 500,
            headers: { "Content-Type": "application/json" },
          }),
      ) as typeof fetch,
    });
    const session = await runtime.createSession({ id: "thread-1" });
    await expect(
      session.startTurn({ prompt: "Update the slide" }),
    ).rejects.toMatchObject({
      message:
        "We couldn't send your message right now. Please try again shortly.",
      code: "http_500",
      status: 500,
      retryable: true,
    });
  });

  it("normalizes generic messages in nested HTTP error envelopes", async () => {
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi.fn(
        async () =>
          new Response(
            JSON.stringify({ error: { message: "Internal server error" } }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          ),
      ) as typeof fetch,
    });

    await expect(
      (await runtime.createSession()).startTurn({ prompt: "Update the slide" }),
    ).rejects.toMatchObject({
      message:
        "We couldn't send your message right now. Please try again shortly.",
      status: 500,
      retryable: true,
    });
  });

  it("preserves typed top-level HTTP error messages", async () => {
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi.fn(
        async () =>
          new Response(
            JSON.stringify({ message: "Service temporarily unavailable" }),
            {
              status: 500,
              headers: { "Content-Type": "application/json" },
            },
          ),
      ) as typeof fetch,
    });

    await expect(
      (await runtime.createSession()).startTurn({ prompt: "Update the slide" }),
    ).rejects.toMatchObject({
      message: "Service temporarily unavailable",
      status: 500,
      retryable: true,
    });
  });

  it("retains raw text when an HTTP error body is a JSON array", async () => {
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi.fn(
        async () => new Response("[]", { status: 500 }),
      ) as typeof fetch,
    });

    await expect(
      (await runtime.createSession()).startTurn({ prompt: "Update the slide" }),
    ).rejects.toMatchObject({
      message: "[]",
      status: 500,
      retryable: true,
    });
  });

  it("retains raw text when an HTTP error body is invalid and long", async () => {
    const text = "x".repeat(600);
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi.fn(
        async () => new Response(text, { status: 502 }),
      ) as typeof fetch,
    });

    await expect(
      (await runtime.createSession()).startTurn({ prompt: "Update the slide" }),
    ).rejects.toMatchObject({
      message: text.slice(0, 500),
      status: 502,
      retryable: true,
    });
  });

  it("preserves generic messages on non-server HTTP errors", async () => {
    const runtime = createHttpAgentChatRuntime({
      endpoint: "/agent/chat",
      fetch: vi.fn(
        async () =>
          new Response(JSON.stringify({ error: "Internal server error" }), {
            status: 400,
            headers: { "Content-Type": "application/json" },
          }),
      ) as typeof fetch,
    });

    await expect(
      (await runtime.createSession()).startTurn({ prompt: "Update the slide" }),
    ).rejects.toMatchObject({
      message: "Internal server error",
      status: 400,
      retryable: false,
    });
  });
});
