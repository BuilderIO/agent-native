import type { AgentThreadState } from "@agent-native/agentkit/client";
import { parseQueueMessageInput } from "@agent-native/agentkit/protocol";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { firstTaggedAppId } from "../lib/chat-app-marks";
import {
  appIdFromMentionIcon,
  appIdFromToolCall,
  appsUsedByReplyTo,
  isListedAppAgent,
  rankAppMentionItems,
  useDispatchAppMentionProps,
} from "./app-mentions";

vi.mock("./layout/Layout", () => ({
  useDispatchWorkspaceAppLauncher: () => ({
    workspaceApps: [{ id: "mail", name: "Mail", source: "workspace" }],
  }),
}));

vi.mock("@agent-native/core/client/i18n", () => ({ useT: () => String }));

function thread(overrides: Partial<AgentThreadState>): AgentThreadState {
  return {
    messages: [],
    runs: {},
    activeRunIds: [],
    tools: {},
    ...overrides,
  } as unknown as AgentThreadState;
}

const text = (id: string, role: "user" | "assistant") => ({
  id,
  role,
  parts: [],
});

describe("app mention tokens", () => {
  it("provides a path accepted by the submission protocol", () => {
    function Composer() {
      const item = useDispatchAppMentionProps().composerMentionItems?.[0];
      if (!item) throw new Error("Expected a workspace app mention");
      const message = { id: "message", threadId: "thread", text: "Check mail" };
      const reference = {
        type: "mention",
        path: item.refPath || "",
        name: item.label,
        source: item.source,
        refType: item.refType,
        refId: item.refId,
      };
      parseQueueMessageInput({
        ...message,
        submissionPayload: { ...message, references: [reference] },
      });
      return null;
    }
    expect(() => renderToStaticMarkup(createElement(Composer))).not.toThrow();
  });

  it("reads the app id from a mention icon and a sent message", () => {
    expect(appIdFromMentionIcon("app:calendar")).toBe("calendar");
    expect(appIdFromMentionIcon("file")).toBeNull();
    expect(appIdFromMentionIcon("app:Not Valid")).toBeNull();
    expect(
      firstTaggedAppId(
        "check @[Docs|file] and @[Mail|app:mail] @[Cal|app:calendar]",
      ),
    ).toBe("mail");
    expect(firstTaggedAppId("email @mail today")).toBeNull();
  });
});

describe("appIdFromToolCall", () => {
  it("reads the app of the tools that work in one, and skips Dispatch", () => {
    expect(
      appIdFromToolCall({ name: "call_app_action", input: { app: " Mail " } }),
    ).toBe("mail");
    expect(
      appIdFromToolCall({ name: "open_app", input: { app: "calendar" } }),
    ).toBe("calendar");
    expect(
      appIdFromToolCall({ name: "ask_app", input: { app: "dispatch" } }),
    ).toBeNull();
    expect(
      appIdFromToolCall({ name: "navigate", input: { app: "mail" } }),
    ).toBeNull();
  });
});

describe("appsUsedByReplyTo", () => {
  it("collects the apps of the reply's tools, not the next turn's", () => {
    const state = thread({
      messages: [
        text("u1", "user"),
        text("a1", "assistant"),
        text("u2", "user"),
        text("a2", "assistant"),
      ] as AgentThreadState["messages"],
      tools: {
        t1: {
          id: "t1",
          name: "call_app_action",
          input: { app: "calendar" },
          status: "completed",
          messageId: "a1",
        },
        t2: {
          id: "t2",
          name: "open_app",
          input: { app: "calendar" },
          status: "completed",
          messageId: "a1",
        },
        t3: {
          id: "t3",
          name: "ask_app",
          input: { app: "mail" },
          status: "completed",
          messageId: "a2",
        },
      },
    });
    expect(appsUsedByReplyTo(state, "u1")).toEqual(["calendar"]);
    expect(appsUsedByReplyTo(state, "u2")).toEqual(["mail"]);
  });

  it("counts a running turn's tools before its reply message exists", () => {
    const state = thread({
      messages: [text("u1", "user")] as AgentThreadState["messages"],
      activeRunIds: ["r1"],
      tools: {
        t1: {
          id: "t1",
          name: "call_app_action",
          input: { app: "mail" },
          status: "running",
          runId: "r1",
        },
      },
    });
    expect(appsUsedByReplyTo(state, "u1")).toEqual(["mail"]);
    expect(appsUsedByReplyTo(state, "missing")).toEqual([]);
  });
});

describe("rankAppMentionItems", () => {
  const item = (label: string, section: string) => ({
    id: label,
    label,
    source: "dispatch-app",
    refType: "app",
    section,
  });
  const items = [
    item("Analytics", "Labs"),
    item("Calendar", "Labs"),
    item("Clips", "Labs"),
    item("Team Chat", "Labs"),
    item("Content", "Builder.io"),
    item("Forms", "Builder.io"),
  ];
  const labels = (query: string) =>
    rankAppMentionItems(items, query).map((match) => match.label);

  it("keeps every app in order for an empty query", () => {
    expect(labels("  ")).toEqual(items.map((match) => match.label));
  });

  it("puts prefix matches before letters-in-order matches", () => {
    expect(labels("ca")).toEqual(["Calendar", "Team Chat"]);
    expect(labels("c")).toEqual([
      "Calendar",
      "Clips",
      "Content",
      "Analytics",
      "Team Chat",
    ]);
  });

  it("matches a spaced name and drops apps that do not match", () => {
    expect(labels("team c")).toEqual(["Team Chat"]);
    expect(labels("tmch")).toEqual(["Team Chat"]);
    expect(labels("zz")).toEqual([]);
  });
});

describe("listed app agents", () => {
  const agent = (refId: string, refPath: string) => ({
    id: `agent:${refId}`,
    label: refId,
    source: "agent",
    refType: "agent",
    refId,
    refPath,
  });
  const apps = [
    { id: "mail", url: "https://mail.example.test/inbox" },
    { id: "slides", url: null },
  ];

  it("drops an agent that is a listed app by id or by URL origin", () => {
    expect(isListedAppAgent(agent("mail", "https://other.test"), apps)).toBe(
      true,
    );
    expect(
      isListedAppAgent(agent("mail-v2", "https://mail.example.test"), apps),
    ).toBe(true);
    expect(isListedAppAgent(agent("slides", "not a url"), apps)).toBe(true);
  });

  it("keeps agents that aren't listed apps and non-agent items", () => {
    expect(
      isListedAppAgent(
        agent("calendar", "https://calendar.example.test"),
        apps,
      ),
    ).toBe(false);
    expect(
      isListedAppAgent(
        {
          id: "file:mail",
          label: "Mail",
          source: "file",
          refType: "file",
          refId: "mail",
        },
        apps,
      ),
    ).toBe(false);
  });
});
