import type Anthropic from "@anthropic-ai/sdk";
import Ajv2020 from "ajv/dist/2020.js";
import { describe, it, expect } from "vitest";
import { z } from "zod";

import { defineAction } from "../../action.js";
import { dbExecToolParameters } from "../../scripts/db/tool-schemas.js";
import { actionsToEngineTools } from "../production-agent.js";
import {
  createProviderToolNameMap,
  PROVIDER_TOOL_NAME_MAX_LENGTH,
  type ProviderToolNameMap,
} from "./tool-name.js";
import {
  anthropicChunkToEngineEvents,
  createAnthropicChunkStreamState,
  engineToolsToAnthropic,
  engineMessagesToAnthropic,
  engineMessagesToBuilderGatewayAnthropic,
  anthropicContentToEngine,
  backfillEngineMessagesToolResults,
} from "./translate-anthropic.js";
import type { EngineTool, EngineMessage } from "./types.js";

describe("engineToolsToAnthropic", () => {
  it("converts EngineTool to Anthropic tool format", () => {
    const tools: EngineTool[] = [
      {
        name: "my-tool",
        description: "Does something",
        inputSchema: {
          type: "object",
          properties: { msg: { type: "string" } },
          required: ["msg"],
        },
      },
    ];

    const result = engineToolsToAnthropic(tools);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("my-tool");
    expect(result[0].description).toBe("Does something");
    expect(result[0].input_schema.properties).toHaveProperty("msg");
  });

  it("sends eager_input_streaming only for actions that opt in", () => {
    const tools = actionsToEngineTools({
      eager: defineAction({
        description: "Write a large payload",
        schema: z.object({ html: z.string() }),
        eagerInputStreaming: true,
        run: async () => "ok",
      }),
      plain: defineAction({
        description: "Write a small payload",
        schema: z.object({ id: z.string() }),
        run: async () => "ok",
      }),
    });

    const [eager, plain] = engineToolsToAnthropic(tools);
    expect(eager).toMatchObject({ name: "eager", eager_input_streaming: true });
    expect(plain).not.toHaveProperty("eager_input_streaming");
  });

  it("sends defer_loading only for deferred tools", () => {
    const inputSchema: EngineTool["inputSchema"] = { type: "object" };
    const [eager, deferred] = engineToolsToAnthropic([
      { name: "eager", description: "e", inputSchema },
      { name: "deferred", description: "d", inputSchema, deferLoading: true },
    ]);
    expect(eager).not.toHaveProperty("defer_loading");
    expect(deferred).toMatchObject({ name: "deferred", defer_loading: true });
  });

  it("removes top-level combinators Anthropic rejects from tool schemas", () => {
    const inputSchema: EngineTool["inputSchema"] = {
      type: "object",
      properties: {
        sql: { type: "string" },
        statements: { type: "string" },
        maybe: {
          anyOf: [{ type: "string" }, { type: "null" }],
        },
      },
      oneOf: [{ required: ["sql"] }, { required: ["statements"] }],
      allOf: [{ required: ["maybe"] }],
    };

    const result = engineToolsToAnthropic([
      {
        name: "write",
        description: "Write SQL",
        inputSchema,
      },
    ]);

    expect(result[0].input_schema).toMatchObject({
      type: "object",
      properties: {
        sql: { type: "string" },
        statements: { type: "string" },
        maybe: {
          anyOf: [{ type: "string" }, { type: "null" }],
        },
      },
    });
    expect(result[0].input_schema).not.toHaveProperty("oneOf");
    expect(result[0].input_schema).not.toHaveProperty("allOf");
    expect(result[0].input_schema.required).toEqual(["maybe"]);
    expect(inputSchema).toHaveProperty("oneOf");
    expect(inputSchema).toHaveProperty("allOf");
  });

  it("flattens a union action schema instead of dropping its parameters", () => {
    const branches = [
      z.object({
        conversationId: z.string(),
        kind: z.literal("doc"),
        docId: z.string(),
      }),
      z.object({
        conversationId: z.string(),
        kind: z.literal("app"),
        appId: z.string(),
      }),
    ] as const;

    for (const schema of [
      z.union(branches),
      z.discriminatedUnion("kind", branches),
    ]) {
      const tools = actionsToEngineTools({
        probe: defineAction({
          description: "Open a surface",
          schema,
          run: async () => "ok",
        }),
      });
      expect(tools.map((tool) => tool.name)).toEqual(["probe"]);
      const inputSchema = engineToolsToAnthropic(tools)[0]!
        .input_schema as Record<string, any>;

      for (const key of ["anyOf", "oneOf", "allOf"]) {
        expect(inputSchema).not.toHaveProperty(key);
      }
      expect(inputSchema.type).toBe("object");
      expect(Object.keys(inputSchema.properties).sort()).toEqual([
        "appId",
        "conversationId",
        "docId",
        "kind",
      ]);
      expect([...inputSchema.required].sort()).toEqual([
        "conversationId",
        "kind",
      ]);
      expect(JSON.stringify(inputSchema.properties.kind)).toMatch(
        /"doc".*"app"/,
      );
    }
  });

  it("passes a plain object schema through unchanged", () => {
    const inputSchema: EngineTool["inputSchema"] = {
      type: "object",
      properties: { q: { type: "string" } },
      required: ["q"],
    };
    const [tool] = engineToolsToAnthropic([
      { name: "search", description: "Search", inputSchema },
    ]);

    expect(tool!.input_schema).toBe(inputSchema);
  });

  it("narrows db-exec to statements for Anthropic compatibility", () => {
    const inputSchema = dbExecToolParameters() as EngineTool["inputSchema"];
    const result = engineToolsToAnthropic([
      {
        name: "db-exec",
        description: "Write SQL",
        inputSchema,
      },
    ]);
    const schema = result[0].input_schema as Record<string, unknown>;
    const validate = new Ajv2020({ strict: false, allErrors: true }).compile(
      schema,
    );

    expect(schema).not.toHaveProperty("oneOf");
    expect(schema).toMatchObject({
      type: "object",
      required: ["statements"],
      additionalProperties: false,
      properties: {
        statements: {
          type: "string",
          description: expect.stringContaining("single write"),
        },
      },
    });
    expect(schema.properties).not.toHaveProperty("sql");
    expect(schema.properties).not.toHaveProperty("args");
    expect(validate({})).toBe(false);
    expect(validate({ sql: "UPDATE notes SET title = ?" })).toBe(false);
    expect(validate({ format: "json" })).toBe(false);
    expect(validate({ statements: "[]" })).toBe(true);
    expect(
      validate({ sql: "UPDATE notes SET title = ?", statements: "[]" }),
    ).toBe(false);
    expect(inputSchema).toHaveProperty("oneOf");
    expect(inputSchema.properties).toHaveProperty("sql");
  });

  it("aliases oversized provider names while keeping engine names intact", () => {
    const longName = `mcp__${"server_".repeat(8)}__get_meetings`;
    const tools: EngineTool[] = [
      {
        name: longName,
        description: "Get meetings",
        inputSchema: { type: "object", properties: {} },
      },
    ];
    const toolNameMap = createProviderToolNameMap(tools);
    const providerName = engineToolsToAnthropic(tools, toolNameMap)[0].name;

    expect(providerName).not.toBe(longName);
    expect(providerName.length).toBeLessThanOrEqual(
      PROVIDER_TOOL_NAME_MAX_LENGTH,
    );
    expect(
      anthropicContentToEngine(
        [{ type: "tool_use", id: "tu-1", name: providerName, input: {} }],
        toolNameMap,
      ),
    ).toEqual([{ type: "tool-call", id: "tu-1", name: longName, input: {} }]);
  });
});

describe("engineMessagesToAnthropic", () => {
  it("converts simple user message", () => {
    const messages: EngineMessage[] = [
      { role: "user", content: [{ type: "text", text: "Hello" }] },
    ];

    const result = engineMessagesToAnthropic(messages);
    expect(result).toHaveLength(1);
    expect(result[0].role).toBe("user");
    const content = result[0].content;
    const textPart = Array.isArray(content)
      ? (content as any[]).find((p: any) => p.type === "text")
      : null;
    expect(textPart?.text ?? content).toBe("Hello");
  });

  it("converts assistant message with tool-call and appends a replay-safe interrupted result", () => {
    const messages: EngineMessage[] = [
      {
        role: "assistant",
        content: [
          { type: "text", text: "Using tool" },
          {
            type: "tool-call",
            id: "tc-1",
            name: "my-tool",
            input: { msg: "hi" },
          },
        ],
      },
    ];

    const result = engineMessagesToAnthropic(messages);
    expect(result).toHaveLength(2);
    const content = result[0].content as any[];
    const tc = content.find((p: any) => p.type === "tool_use");
    expect(tc).toBeDefined();
    expect(tc.id).toBe("tc-1");
    expect(tc.name).toBe("my-tool");
    expect(tc.input).toEqual({ msg: "hi" });
    const replay = result[1].content as any[];
    expect(replay[0]).toMatchObject({
      type: "tool_result",
      tool_use_id: "tc-1",
      content: expect.stringMatching(
        /^Interrupted before this tool returned a result\. Its outcome is UNKNOWN: the tool may have run\. Verify the current state before repeating any write\.$/,
      ),
      is_error: true,
    });
  });

  it("converts PDF file parts to Anthropic document blocks", () => {
    const messages: EngineMessage[] = [
      {
        role: "user",
        content: [
          {
            type: "file",
            filename: "reference.pdf",
            mediaType: "application/pdf",
            data: "JVBERi0x",
          },
        ],
      },
    ];

    const result = engineMessagesToAnthropic(messages);
    const content = result[0].content as any[];
    expect(content[0]).toEqual({
      type: "document",
      source: {
        type: "base64",
        media_type: "application/pdf",
        data: "JVBERi0x",
      },
      title: "reference.pdf",
    });
  });

  it("includes tool_name, tool_input, and tool_use_id on tool_result for Builder gateway / Gemini", () => {
    const messages: EngineMessage[] = [
      { role: "user", content: [{ type: "text", text: "ping" }] },
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "t1",
            name: "generate-image-batch",
            input: {},
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "t1",
            toolName: "generate-image-batch",
            toolInput: "{}",
            content: "ok",
          },
        ],
      },
    ];

    const anthropic = engineMessagesToBuilderGatewayAnthropic(messages);
    const wire = JSON.stringify(anthropic);
    expect(wire).toContain('"tool_name":"generate-image-batch"');
    expect(wire).not.toContain('"tool_name":""');
    expect(wire).not.toMatch(/"tool_name"\s*:\s*null/);

    const userTurn = anthropic[2];
    const parts = userTurn!.content as any[];
    const tr = parts.find((p: any) => p.type === "tool_result");
    expect(tr.tool_use_id).toBe("t1");
    expect(tr.tool_name).toBe("generate-image-batch");
    expect(tr.tool_input).toBe("{}");
    expect(tr.content).toBe("ok");
  });

  it("omits tool_name and tool_input on tool_result for native Anthropic API", () => {
    const messages: EngineMessage[] = [
      { role: "user", content: [{ type: "text", text: "hi" }] },
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "tc-1",
            name: "my-tool",
            input: { msg: "x" },
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "tc-1",
            toolName: "my-tool",
            toolInput: '{"msg":"x"}',
            content: "Tool output",
          },
        ],
      },
    ];

    const result = engineMessagesToAnthropic(messages);
    const tr = (result[2].content as any[]).find(
      (p: any) => p.type === "tool_result",
    );
    expect(tr.tool_use_id).toBe("tc-1");
    expect(tr.content).toBe("Tool output");
    expect(tr).not.toHaveProperty("tool_name");
    expect(tr).not.toHaveProperty("tool_input");
  });

  it("renames duplicate provider call ids together with their tool results", () => {
    const messages: EngineMessage[] = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "reused-call-id",
            name: "create-deck",
            input: { id: "first" },
          },
          {
            type: "tool-call",
            id: "reused-call-id",
            name: "create-deck",
            input: { id: "second" },
          },
          {
            type: "tool-call",
            id: "reused-call-id-2",
            name: "create-deck",
            input: { id: "third" },
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "reused-call-id",
            toolName: "create-deck",
            toolInput: '{"id":"second"}',
            content: "Second deck saved",
          },
          {
            type: "tool-result",
            toolCallId: "reused-call-id",
            toolName: "create-deck",
            toolInput: '{"id":"first"}',
            content: "First deck saved",
          },
          {
            type: "tool-result",
            toolCallId: "reused-call-id-2",
            toolName: "create-deck",
            toolInput: '{"id":"third"}',
            content: "Third deck saved",
          },
        ],
      },
    ];

    const result = engineMessagesToAnthropic(messages);
    const toolUses = (result[0]!.content as any[]).filter(
      (part: any) => part.type === "tool_use",
    );
    const toolResults = (result[1]!.content as any[]).filter(
      (part: any) => part.type === "tool_result",
    );

    expect(toolUses.map((part: any) => [part.id, part.input.id])).toEqual([
      ["reused-call-id", "first"],
      ["reused-call-id-3", "second"],
      ["reused-call-id-2", "third"],
    ]);
    expect(
      toolResults.map((part: any) => [part.tool_use_id, part.content]),
    ).toEqual([
      ["reused-call-id", "First deck saved"],
      ["reused-call-id-3", "Second deck saved"],
      ["reused-call-id-2", "Third deck saved"],
    ]);
  });

  it("uses a unique provider id when a result input was normalized", () => {
    const messages: EngineMessage[] = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "normalized-call",
            name: "update-record",
            input: { label: "Draft" },
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "normalized-call",
            toolName: "update-record",
            toolInput: '{"label":"Normalized draft"}',
            content: "Updated",
          },
        ],
      },
    ];

    const result = engineMessagesToAnthropic(messages);
    const toolResult = (result[1]!.content as any[]).find(
      (part: any) => part.type === "tool_result",
    );

    expect(toolResult).toMatchObject({
      tool_use_id: "normalized-call",
      content: "Updated",
    });
  });

  it("uses tool names to pair reused ids when their inputs match", () => {
    const messages: EngineMessage[] = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "shared-call-id",
            name: "create-first",
            input: { title: "Same" },
          },
          {
            type: "tool-call",
            id: "shared-call-id",
            name: "create-second",
            input: { title: "Same" },
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "shared-call-id",
            toolName: "create-second",
            toolInput: '{"title":"Same"}',
            content: "Second created",
          },
          {
            type: "tool-result",
            toolCallId: "shared-call-id",
            toolName: "create-first",
            toolInput: '{"title":"Same"}',
            content: "First created",
          },
        ],
      },
    ];

    const result = engineMessagesToAnthropic(messages);
    const toolUses = (result[0]!.content as any[]).filter(
      (part: any) => part.type === "tool_use",
    );
    const toolResults = (result[1]!.content as any[]).filter(
      (part: any) => part.type === "tool_result",
    );

    expect(toolUses.map((part: any) => [part.id, part.name])).toEqual([
      ["shared-call-id", "create-first"],
      ["shared-call-id-2", "create-second"],
    ]);
    expect(
      toolResults.map((part: any) => [part.tool_use_id, part.content]),
    ).toEqual([
      ["shared-call-id", "First created"],
      ["shared-call-id-2", "Second created"],
    ]);
  });

  it("leaves results unmatched when a reused id is still ambiguous", () => {
    const messages: EngineMessage[] = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "ambiguous-call-id",
            name: "create-record",
            input: { title: "Same" },
          },
          {
            type: "tool-call",
            id: "ambiguous-call-id",
            name: "create-record",
            input: { title: "Same" },
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "ambiguous-call-id",
            toolName: "create-record",
            toolInput: '{"title":"Same"}',
            content: "Created",
          },
        ],
      },
    ];

    const result = backfillEngineMessagesToolResults(messages);
    const content = result[1]!.content;
    const toolResults = content.filter((part) => part.type === "tool-result");

    expect(toolResults).toHaveLength(2);
    expect(
      toolResults.every((part) => part.type === "tool-result" && part.isError),
    ).toBe(true);
    expect(
      toolResults.every(
        (part) =>
          part.type === "tool-result" &&
          typeof part.content === "string" &&
          part.content.includes("Its outcome is UNKNOWN"),
      ),
    ).toBe(true);
    expect(content.at(-1)).toMatchObject({ type: "text" });
  });

  it("pairs identical legacy calls and results one to one in order", () => {
    const messages: EngineMessage[] = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "duplicate-call-id",
            name: "create-record",
            input: { title: "Same" },
          },
          {
            type: "tool-call",
            id: "duplicate-call-id",
            name: "create-record",
            input: { title: "Same" },
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "duplicate-call-id",
            toolName: "create-record",
            toolInput: '{"title":"Same"}',
            content: "First created",
          },
          {
            type: "tool-result",
            toolCallId: "duplicate-call-id",
            toolName: "create-record",
            toolInput: '{"title":"Same"}',
            content: "Second created",
          },
        ],
      },
    ];

    const result = backfillEngineMessagesToolResults(messages);
    const toolResults = result[1]!.content.filter(
      (part) => part.type === "tool-result",
    );

    expect(
      toolResults.map((part) =>
        part.type === "tool-result" ? [part.toolCallId, part.content] : [],
      ),
    ).toEqual([
      ["duplicate-call-id", "First created"],
      ["duplicate-call-id-2", "Second created"],
    ]);
  });

  it("pairs reused identical calls by execution step identity", () => {
    const messages: EngineMessage[] = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "shared-call-id",
            name: "create-record",
            input: { title: "Same" },
            executionStepId: "step-one",
          },
          {
            type: "tool-call",
            id: "shared-call-id",
            name: "create-record",
            input: { title: "Same" },
            executionStepId: "step-two",
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "shared-call-id",
            toolName: "create-record",
            toolInput: '{"title":"Same"}',
            executionStepId: "step-two",
            content: "Second created",
          },
          {
            type: "tool-result",
            toolCallId: "shared-call-id",
            toolName: "create-record",
            toolInput: '{"title":"Same"}',
            executionStepId: "step-one",
            content: "First created",
          },
        ],
      },
    ];

    const result = engineMessagesToAnthropic(messages);
    const toolUses = (result[0]!.content as any[]).filter(
      (part: any) => part.type === "tool_use",
    );
    const toolResults = (result[1]!.content as any[]).filter(
      (part: any) => part.type === "tool_result",
    );

    expect(toolUses.map((part: any) => [part.id, part.input.title])).toEqual([
      ["shared-call-id", "Same"],
      ["shared-call-id-2", "Same"],
    ]);
    expect(
      toolResults.map((part: any) => [part.tool_use_id, part.content]),
    ).toEqual([
      ["shared-call-id", "First created"],
      ["shared-call-id-2", "Second created"],
    ]);
    expect(JSON.stringify(result)).not.toContain("Its outcome is UNKNOWN");
  });

  it("does not fall back to a different identified call when a result step is unknown", () => {
    const messages: EngineMessage[] = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "known-call-id",
            name: "create-record",
            input: { title: "Same" },
            executionStepId: "known-step",
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "known-call-id",
            toolName: "create-record",
            toolInput: '{"title":"Same"}',
            executionStepId: "unknown-step",
            content: "Unmatched result",
          },
        ],
      },
    ];

    const result = backfillEngineMessagesToolResults(messages);
    const content = result[1]!.content;

    expect(content).toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        toolCallId: "known-call-id",
        isError: true,
        content: expect.stringContaining("Its outcome is UNKNOWN"),
      }),
    );
    expect(content).toContainEqual(
      expect.objectContaining({
        type: "text",
        text: expect.stringContaining("Unmatched result"),
      }),
    );
  });

  it("does not use a legacy call for an unknown result step when inputs differ", () => {
    const messages: EngineMessage[] = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "legacy-call-id",
            name: "create-record",
            input: { title: "Original" },
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "legacy-call-id",
            toolName: "create-record",
            toolInput: '{"title":"Different"}',
            executionStepId: "unknown-step",
            content: "Unmatched result",
          },
        ],
      },
    ];

    const result = backfillEngineMessagesToolResults(messages);
    const content = result[1]!.content;

    expect(content).toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        toolCallId: "legacy-call-id",
        isError: true,
        content: expect.stringContaining("Its outcome is UNKNOWN"),
      }),
    );
    expect(content).toContainEqual(
      expect.objectContaining({
        type: "text",
        text: expect.stringContaining("Unmatched result"),
      }),
    );
  });

  it("does not use a legacy call for an unknown result step when inputs match", () => {
    const messages: EngineMessage[] = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "legacy-call-id",
            name: "create-record",
            input: { title: "Same" },
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "legacy-call-id",
            toolName: "create-record",
            toolInput: '{"title":"Same"}',
            executionStepId: "unknown-step",
            content: "Unmatched result",
          },
        ],
      },
    ];

    const result = backfillEngineMessagesToolResults(messages);
    const content = result[1]!.content;

    expect(content).toContainEqual(
      expect.objectContaining({
        type: "tool-result",
        toolCallId: "legacy-call-id",
        isError: true,
        content: expect.stringContaining("Its outcome is UNKNOWN"),
      }),
    );
    expect(content).toContainEqual(
      expect.objectContaining({
        type: "text",
        text: expect.stringContaining("Unmatched result"),
      }),
    );
  });

  it("backfills tool_name and tool_input from the matching tool_use when omitted", () => {
    const messages: EngineMessage[] = [
      { role: "user", content: [{ type: "text", text: "ping" }] },
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "t1",
            name: "generate-image-batch",
            input: { slots: ["a"] },
          },
        ],
      },
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "t1",
            toolName: "",
            toolInput: "",
            content: "ok",
          },
        ],
      },
    ];

    const filled = backfillEngineMessagesToolResults(messages);
    const tr = (filled[2] as any).content[0];
    expect(tr.toolName).toBe("generate-image-batch");
    expect(JSON.parse(tr.toolInput)).toEqual({ slots: ["a"] });

    const anthropic = engineMessagesToBuilderGatewayAnthropic(messages);
    const trWire = (anthropic[2].content as any[]).find(
      (p: any) => p.type === "tool_result",
    );
    expect(trWire.tool_name).toBe("generate-image-batch");
    expect(JSON.parse(trWire.tool_input)).toEqual({ slots: ["a"] });
  });

  it("adds missing tool_results before the next user content for Builder gateway history replay", () => {
    const messages: EngineMessage[] = [
      { role: "user", content: [{ type: "text", text: "search first" }] },
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "history_tc_1",
            name: "chat-history",
            input: { action: "search" },
          },
        ],
      },
      {
        role: "user",
        content: [{ type: "text", text: "Actually, try another route." }],
      },
    ];

    const anthropic = engineMessagesToBuilderGatewayAnthropic(messages);
    const replay = anthropic[2].content as any[];
    const backfilled = backfillEngineMessagesToolResults(messages);

    expect(backfilled[2]?.content[0]).toMatchObject({ isError: true });

    expect(replay[0]).toMatchObject({
      type: "tool_result",
      tool_use_id: "history_tc_1",
      tool_name: "chat-history",
      tool_input: '{"action":"search"}',
      content: expect.stringContaining("Its outcome is UNKNOWN"),
      is_error: true,
    });
    expect(replay[1]).toMatchObject({
      type: "text",
      text: "Actually, try another route.",
    });
  });

  it("turns orphan tool_result blocks into replay text when no tool_use matches", () => {
    const messages: EngineMessage[] = [
      {
        role: "user",
        content: [
          {
            type: "tool-result",
            toolCallId: "ghost",
            toolName: "",
            toolInput: "",
            content: "orphan",
          },
        ],
      },
    ];

    const out = backfillEngineMessagesToolResults(messages);
    expect(out[0].content[0]).toMatchObject({
      type: "text",
      text: expect.stringMatching(
        /\(Omitted unmatched tool results from replayed history\.\) \[tool_use_id=ghost\] orphan/,
      ),
    });
  });
});

describe("tool-result images", () => {
  const withImages = (
    images: import("./types.js").EngineToolResultImagePart[] | undefined,
    extra?: Partial<
      Extract<import("./types.js").EngineContentPart, { type: "tool-result" }>
    >,
  ): EngineMessage[] => [
    { role: "user", content: [{ type: "text", text: "go" }] },
    {
      role: "assistant",
      content: [
        { type: "tool-call", id: "tc-1", name: "screenshot", input: {} },
      ],
    },
    {
      role: "user",
      content: [
        {
          type: "tool-result",
          toolCallId: "tc-1",
          toolName: "screenshot",
          toolInput: "{}",
          content: "Captured the dashboard",
          ...(images ? { images } : {}),
          ...extra,
        },
      ],
    },
  ];

  it("emits a text + image content array for url images on the native API", () => {
    const result = engineMessagesToAnthropic(
      withImages([{ url: "https://cdn.example.com/shot.png" }]),
    );
    const tr = (result[2].content as any[]).find(
      (p: any) => p.type === "tool_result",
    );
    expect(tr.content).toEqual([
      { type: "text", text: "Captured the dashboard" },
      {
        type: "image",
        source: { type: "url", url: "https://cdn.example.com/shot.png" },
      },
    ]);
  });

  it("emits base64 image blocks with media_type on the native API", () => {
    const result = engineMessagesToAnthropic(
      withImages([{ data: "aGVsbG8=", mediaType: "image/png" }]),
    );
    const tr = (result[2].content as any[]).find(
      (p: any) => p.type === "tool_result",
    );
    expect(tr.content[1]).toEqual({
      type: "image",
      source: { type: "base64", media_type: "image/png", data: "aGVsbG8=" },
    });
  });

  it("keeps plain string content when there are no images", () => {
    const result = engineMessagesToAnthropic(withImages(undefined));
    const tr = (result[2].content as any[]).find(
      (p: any) => p.type === "tool_result",
    );
    expect(tr.content).toBe("Captured the dashboard");
  });

  it("keeps plain string content when image entries are malformed", () => {
    const result = engineMessagesToAnthropic(
      withImages([{ label: "no url or data" } as any]),
    );
    const tr = (result[2].content as any[]).find(
      (p: any) => p.type === "tool_result",
    );
    expect(tr.content).toBe("Captured the dashboard");
  });

  it("keeps plain string content for error results even with images", () => {
    const result = engineMessagesToAnthropic(
      withImages([{ url: "https://cdn.example.com/shot.png" }], {
        isError: true,
      }),
    );
    const tr = (result[2].content as any[]).find(
      (p: any) => p.type === "tool_result",
    );
    expect(tr.content).toBe("Captured the dashboard");
    expect(tr.is_error).toBe(true);
  });

  it("preserves image content on the Builder gateway path", () => {
    const result = engineMessagesToBuilderGatewayAnthropic(
      withImages([
        { url: "https://cdn.example.com/shot.png" },
        { data: "aGVsbG8=", mediaType: "image/jpeg" },
      ]),
    );
    const tr = (result[2].content as any[]).find(
      (p: any) => p.type === "tool_result",
    );
    expect(tr.content).toEqual([
      { type: "text", text: "Captured the dashboard" },
      {
        type: "image",
        source: { type: "url", url: "https://cdn.example.com/shot.png" },
      },
      {
        type: "image",
        source: { type: "base64", media_type: "image/jpeg", data: "aGVsbG8=" },
      },
    ]);
  });

  it("preserves images through the tool-result backfill", () => {
    const messages = withImages([
      { url: "https://cdn.example.com/shot.png", label: "tab" },
    ]);
    (messages[2].content[0] as any).toolName = "";
    (messages[2].content[0] as any).toolInput = "";
    const filled = backfillEngineMessagesToolResults(messages);
    const tr = (filled[2] as any).content[0];
    expect(tr.toolName).toBe("screenshot");
    expect(tr.images).toEqual([
      { url: "https://cdn.example.com/shot.png", label: "tab" },
    ]);
  });
});

describe("tool-result tool references", () => {
  const withReferences = (
    extra: Partial<
      Extract<import("./types.js").EngineContentPart, { type: "tool-result" }>
    >,
  ): EngineMessage[] => [
    { role: "user", content: [{ type: "text", text: "go" }] },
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
          ...extra,
        },
      ],
    },
  ];
  const resultContent = (
    messages: EngineMessage[],
    toolNameMap?: ProviderToolNameMap,
  ) => {
    const content = engineMessagesToAnthropic(messages, toolNameMap)[2]
      ?.content;
    if (!Array.isArray(content)) return undefined;
    return content.find(
      (part): part is Anthropic.ToolResultBlockParam =>
        part.type === "tool_result",
    )?.content;
  };

  it("emits tool_reference blocks after the readable result text", () => {
    expect(
      resultContent(withReferences({ toolReferences: ["alpha", "beta"] })),
    ).toEqual([
      { type: "text", text: "Loaded matching tool schemas" },
      { type: "tool_reference", tool_name: "alpha" },
      { type: "tool_reference", tool_name: "beta" },
    ]);
  });

  it("uses the provider name a long tool is sent under when names collide", () => {
    const inputSchema: EngineTool["inputSchema"] = { type: "object" };
    const longName = `${"x".repeat(PROVIDER_TOOL_NAME_MAX_LENGTH)}-tool`;
    const alias = createProviderToolNameMap([
      { name: longName, description: "d", inputSchema },
    ]).toProvider.get(longName);
    if (alias === undefined) throw new Error("expected a long-name alias");
    const catalog: EngineTool[] = [
      { name: alias, description: "short", inputSchema },
      { name: longName, description: "long", inputSchema },
    ];
    const toolNameMap = createProviderToolNameMap(catalog);
    const sentLong = engineToolsToAnthropic(catalog, toolNameMap).at(1);
    expect(sentLong?.name).not.toBe(alias);
    expect(
      resultContent(
        withReferences({ toolReferences: [longName] }),
        toolNameMap,
      ),
    ).toEqual([
      { type: "text", text: "Loaded matching tool schemas" },
      { type: "tool_reference", tool_name: sentLong?.name },
    ]);
  });

  it("keeps plain string content without references or on an error", () => {
    expect(resultContent(withReferences({ toolReferences: [] }))).toBe(
      "Loaded matching tool schemas",
    );
    expect(
      resultContent(
        withReferences({ toolReferences: ["alpha"], isError: true }),
      ),
    ).toBe("Loaded matching tool schemas");
  });
});

describe("anthropicContentToEngine", () => {
  it("converts text block", () => {
    const result = anthropicContentToEngine([{ type: "text", text: "hello" }]);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ type: "text", text: "hello" });
  });

  it("converts tool_use block", () => {
    const result = anthropicContentToEngine([
      { type: "tool_use", id: "tu-1", name: "my-tool", input: { x: 1 } },
    ]);
    expect(result[0]).toMatchObject({
      type: "tool-call",
      id: "tu-1",
      name: "my-tool",
      input: { x: 1 },
    });
  });
});

describe("anthropicChunkToEngineEvents", () => {
  it("emits tool input progress with id and name across streamed chunks", () => {
    const state = createAnthropicChunkStreamState();

    expect(
      anthropicChunkToEngineEvents(
        {
          type: "content_block_start",
          index: 1,
          content_block: {
            type: "tool_use",
            id: "toolu_1",
            name: "create-extension",
          },
        },
        state,
      ),
    ).toEqual([
      {
        type: "tool-input-start",
        id: "toolu_1",
        name: "create-extension",
      },
    ]);

    expect(
      anthropicChunkToEngineEvents(
        {
          type: "content_block_delta",
          index: 1,
          delta: {
            type: "input_json_delta",
            partial_json: '{"html":"<div',
          },
        },
        state,
      ),
    ).toEqual([
      {
        type: "tool-input-delta",
        id: "toolu_1",
        name: "create-extension",
        text: '{"html":"<div',
      },
    ]);
  });
});

describe("redacted thinking blocks survive the round trip", () => {
  it("keeps a redacted_thinking block and replays it verbatim", () => {
    const parts = anthropicContentToEngine([
      { type: "redacted_thinking", data: "ENCRYPTED_PAYLOAD" },
      { type: "text", text: "Done." },
    ] as any);
    expect(parts).toEqual([
      { type: "thinking", text: "", redactedData: "ENCRYPTED_PAYLOAD" },
      { type: "text", text: "Done." },
    ]);

    const replayed = engineMessagesToAnthropic([
      { role: "assistant", content: parts },
    ]);
    expect(replayed[0].content).toEqual([
      { type: "redacted_thinking", data: "ENCRYPTED_PAYLOAD" },
      { type: "text", text: "Done." },
    ]);
  });

  it("still replays an ordinary thinking block with its signature", () => {
    const parts = anthropicContentToEngine([
      { type: "thinking", thinking: "step one", signature: "sig-1" },
    ] as any);
    expect(parts).toEqual([
      { type: "thinking", text: "step one", signature: "sig-1" },
    ]);
    expect(
      engineMessagesToAnthropic([{ role: "assistant", content: parts }])[0]
        .content,
    ).toEqual([{ type: "thinking", thinking: "step one", signature: "sig-1" }]);
  });
});
describe("unsendable thinking blocks", () => {
  it("drops an unsigned thinking block rather than sending an empty signature", () => {
    const replayed = engineMessagesToAnthropic([
      {
        role: "assistant",
        content: [
          { type: "thinking", text: "unsigned reasoning" },
          { type: "text", text: "Answer." },
        ],
      },
    ]);
    expect(replayed[0].content).toEqual([{ type: "text", text: "Answer." }]);
    expect(JSON.stringify(replayed)).not.toContain('"signature":""');
  });

  it("omits a thinking-only message after dropping its unsigned block", () => {
    const replayed = engineMessagesToAnthropic([
      {
        role: "assistant",
        content: [{ type: "thinking", text: "unsigned reasoning" }],
      },
    ]);

    expect(replayed).toEqual([]);
  });

  it("keeps the Builder gateway path unchanged", () => {
    const replayed = engineMessagesToBuilderGatewayAnthropic([
      {
        role: "assistant",
        content: [{ type: "thinking", text: "unsigned reasoning" }],
      },
    ]);
    expect(replayed[0].content).toHaveLength(1);
  });
});
