// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import englishMessages from "../../i18n/catalogs/en-US.js";
import type { SettingsPageContext } from "../shell/registry.js";
import type { UsageMetricsData } from "./usage-model.js";

const state = vi.hoisted(() => ({
  metrics: undefined as unknown,
  creditUsage: null as unknown,
  creditQuery: {} as Record<string, unknown>,
  alerts: [] as unknown[],
  chatgpt: undefined as unknown,
  calls: [] as Array<{ name: string; params: unknown }>,
  mutations: [] as Array<{ name: string; input: unknown }>,
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  getBrowserTabId: () => "test-tab",
  useActionQuery: (name: string, params: unknown) => {
    state.calls.push({ name, params });
    if (name === "get-usage-metrics") {
      return {
        data: state.metrics,
        isError: false,
        isLoading: false,
        isFetching: false,
        isPlaceholderData: false,
        refetch: vi.fn(),
      };
    }
    if (name === "get-builder-credit-usage") {
      return {
        data: state.creditUsage,
        isError: false,
        isLoading: false,
        isFetching: false,
        isSuccess: true,
        refetch: vi.fn(),
        ...state.creditQuery,
      };
    }
    return {
      data:
        name === "get-usage-alerts"
          ? state.alerts
          : name === "get-chatgpt-subscription-status"
            ? state.chatgpt
            : undefined,
      isError: false,
      isLoading: false,
      isFetching: false,
      refetch: vi.fn(),
    };
  },
  useActionMutation: (name: string) => ({
    mutate: (input: unknown) => state.mutations.push({ name, input }),
    isPending: false,
  }),
}));

vi.mock("@agent-native/core/client/use-action", async () =>
  vi.importMock("@agent-native/core/client/hooks"),
);

vi.mock("@agent-native/core/client/i18n", () => ({
  useT:
    () =>
    (key: string, options?: Record<string, unknown>): string => {
      const flat = englishMessages as Record<string, string>;
      const base = key.replace(/^agentChat\./, "");
      const count = options?.count;
      const plural =
        typeof count === "number"
          ? flat[`${base}_${count === 1 ? "one" : "other"}`]
          : undefined;
      const template = plural ?? flat[base] ?? key;
      return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
        String(options?.[name] ?? ""),
      );
    },
  useFormatters: () => ({
    formatNumber: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat("en-US", options).format(value),
    formatDate: (
      value: Date | number | string,
      options?: Intl.DateTimeFormatOptions,
    ) => new Intl.DateTimeFormat("en-US", options).format(new Date(value)),
  }),
}));

const { UsagePage } = await import("./UsagePage.js");

const NOW = Date.UTC(2026, 8, 25, 12);

function metrics(overrides: Partial<UsageMetricsData> = {}): UsageMetricsData {
  return {
    billing: { unit: "usd" },
    appScope: "all",
    appKey: null,
    currentAppKey: "clips",
    apps: [
      { key: "clips", calls: 2 },
      { key: "mail", calls: 1 },
    ],
    viewScope: "me",
    selectedUserEmail: "member@example.com",
    sinceDays: 30,
    generatedAt: NOW,
    access: { viewerEmail: "member@example.com", canViewWorkspace: false },
    totals: {
      costCents: 150,
      calls: 3,
      inputTokens: 1_000,
      outputTokens: 200,
      activeUsers: 1,
    },
    byApp: [],
    byUser: [],
    daily: [{ date: "2026-09-25", costCents: 150, calls: 3, tokens: 1_200 }],
    dailyBy: {
      feature: [
        {
          date: "2026-09-25",
          key: "chat",
          costCents: 150,
          calls: 3,
          tokens: 1_200,
        },
      ],
      app: [],
      model: [],
      surface: [],
    },
    topChats: [
      {
        threadId: "thread-1",
        title: "Q3 planning recap",
        titleSource: "thread",
        ownerEmail: "member@example.com",
        app: "clips",
        lastActiveAt: NOW,
        calls: 2,
        costCents: 100,
      },
    ],
    toolCalls: { status: "ok", daily: [] },
    recent: [],
    ...overrides,
  };
}

const member: SettingsPageContext = {
  role: "member",
  isOwner: false,
  isAdmin: false,
  hasOrganization: true,
  soloDeploymentAdmin: false,
  appId: "clips",
  labs: {},
  flags: {},
};
const admin: SettingsPageContext = { ...member, role: "admin", isAdmin: true };

let root: Root | null = null;
let container: HTMLDivElement;

function render(context: SettingsPageContext) {
  act(() => {
    root = createRoot(container);
    root.render(<UsagePage context={context} />);
  });
}

function button(label: string, scope: ParentNode = document.body) {
  const match = [...scope.querySelectorAll("button")].find(
    (element) => element.textContent?.trim() === label,
  );
  if (!match) throw new Error(`No "${label}" button`);
  return match;
}

function metricsParams() {
  return state.calls.filter((call) => call.name === "get-usage-metrics").at(-1)
    ?.params;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  state.calls = [];
  state.alerts = [];
  state.chatgpt = undefined;
  state.creditUsage = null;
  state.creditQuery = {};
  state.mutations = [];
  container = document.createElement("div");
  document.body.appendChild(container);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("UsagePage", () => {
  it("links to ChatGPT plan usage beside the filters only while a plan is connected", () => {
    state.metrics = metrics();
    render(member);
    expect(container.textContent).not.toContain("ChatGPT plan usage");
    act(() => root?.unmount());

    state.chatgpt = { connected: true };
    render(member);
    const link = container.querySelector<HTMLAnchorElement>(
      'a[href="https://chatgpt.com/settings/usage"]',
    );
    expect(link?.textContent).toBe("ChatGPT plan usage");
    expect(
      link?.closest("div")?.querySelector('[role="combobox"]'),
    ).not.toBeNull();
  });

  it("shows a member only their own usage across all apps, in dollars", () => {
    state.metrics = metrics();
    render(member);

    expect(metricsParams()).toEqual({
      sinceDays: 30,
      scope: "me",
      app: "all",
    });
    expect(container.querySelector('[aria-label="People"]')).toBeNull();
    expect(container.textContent).toContain("Your estimated spend");
    expect(container.textContent).toContain("$1.50");
    expect(container.textContent).not.toContain("Active people");
    expect(container.textContent).toContain("Q3 planning recap");
    expect(container.textContent).not.toContain("Top people");
  });

  it.each([
    {
      name: "all-known",
      unavailableCalls: 0,
      costCents: 150,
      expected: ["$1.50"],
      absent: ["Unavailable", "At least", "no known price"],
    },
    {
      name: "partially unpriced",
      unavailableCalls: 1,
      costCents: 150,
      expected: ["At least $1.50", "no known price"],
      absent: ["Unavailable"],
    },
    {
      name: "all unpriced",
      unavailableCalls: 3,
      costCents: 0,
      expected: ["Unavailable", "no known price"],
      absent: ["$0.00", "At least"],
    },
    {
      name: "all calls partially priced",
      unavailableCalls: 3,
      costCents: 150,
      expected: ["At least $1.50", "no known price"],
      absent: ["Unavailable"],
    },
  ])(
    "shows $name spend without implying a complete amount",
    ({ unavailableCalls, costCents, expected, absent }) => {
      const base = metrics();
      state.metrics = metrics({
        totals: { ...base.totals, costCents, unavailableCalls },
        daily: [
          {
            date: "2026-09-25",
            costCents,
            unavailableCalls,
            calls: 3,
            tokens: 1_200,
          },
        ],
        dailyBy: {
          ...base.dailyBy,
          feature: [
            {
              date: "2026-09-25",
              key: "chat",
              costCents,
              unavailableCalls,
              calls: 3,
              tokens: 1_200,
            },
          ],
        },
        recent: [
          {
            id: 1,
            createdAt: NOW,
            ownerEmail: "member@example.com",
            app: "clips",
            label: "chat",
            model: "unlisted-model",
            prompt: "Summarize the doc",
            promptSource: "thread",
            costCents,
            costUnavailable: unavailableCalls > 0,
          },
        ],
      });
      render(member);

      const text = container.textContent;
      for (const value of expected) expect(text).toContain(value);
      for (const value of absent) expect(text).not.toContain(value);
    },
  );

  it("opens owners and admins on Everyone with the people switch", () => {
    state.metrics = metrics({
      viewScope: "workspace",
      selectedUserEmail: null,
      access: { viewerEmail: "admin@example.com", canViewWorkspace: true },
      totals: {
        costCents: 900,
        calls: 9,
        inputTokens: 1_000,
        outputTokens: 200,
        activeUsers: 3,
      },
      byUser: [
        {
          key: "member@example.com",
          costCents: 600,
          calls: 6,
          inputTokens: 0,
          outputTokens: 0,
          activeUsers: 1,
        },
        {
          key: "admin@example.com",
          costCents: 300,
          calls: 3,
          inputTokens: 0,
          outputTokens: 0,
          activeUsers: 1,
        },
      ],
    });
    render(admin);

    expect(metricsParams()).toEqual({
      sinceDays: 30,
      scope: "workspace",
      app: "all",
    });
    expect(container.querySelector('[aria-label="People"]')).not.toBeNull();
    expect(container.textContent).toContain("Estimated spend");
    expect(container.textContent).not.toContain("Your estimated spend");
    expect(container.textContent).toContain("Active people");
    expect(container.textContent).toContain("Top people");
    expect(container.textContent).toContain("member@example.com");
  });

  it("shows the connected Builder workspace balance to admins", () => {
    state.metrics = metrics({
      access: { viewerEmail: "admin@example.com", canViewWorkspace: true },
    });
    state.creditUsage = {
      plan: "paid",
      balance: 50,
      quota: { period: "monthly", limit: 100, used: 50, remaining: 50 },
    };
    render(admin);

    expect(
      state.calls.some((call) => call.name === "get-builder-credit-usage"),
    ).toBe(true);
    expect(container.textContent).toContain("Workspace balance");
    expect(container.textContent).toContain("50");
  });

  it("shows no workspace credit balance where commercial surfaces are hidden", () => {
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      billing: { commercialSurfaces: "hide" },
    });
    state.metrics = metrics({
      access: { viewerEmail: "admin@example.com", canViewWorkspace: true },
    });
    state.creditUsage = {
      plan: "paid",
      balance: 50,
      quota: { period: "monthly", limit: 100, used: 50, remaining: 50 },
    };
    render(admin);

    expect(container.textContent).not.toContain("Workspace balance");
    expect(container.textContent).not.toMatch(/credits?\b/i);
  });

  const creditSkeleton = () =>
    container.querySelector('section[aria-hidden="true"]');

  it("shows the Builder balance skeleton only while the balance is loading", () => {
    state.metrics = metrics({
      access: { viewerEmail: "admin@example.com", canViewWorkspace: true },
    });
    state.creditUsage = undefined;
    state.creditQuery = { isSuccess: false, isLoading: true, isFetching: true };
    render(admin);

    expect(creditSkeleton()).not.toBeNull();
  });

  it("shows no Builder balance skeleton for a balance read that is not running", () => {
    state.metrics = metrics({
      access: { viewerEmail: "admin@example.com", canViewWorkspace: true },
    });
    state.creditUsage = undefined;
    state.creditQuery = { isSuccess: false, isLoading: false };
    render(admin);

    expect(creditSkeleton()).toBeNull();
    expect(container.textContent).not.toContain("Workspace balance");
  });

  it("hides the Builder balance panel when the workspace is not connected", () => {
    state.metrics = metrics({
      access: { viewerEmail: "admin@example.com", canViewWorkspace: true },
    });
    render(admin);

    expect(container.textContent).not.toContain("Workspace balance");
    expect(container.textContent).not.toContain(
      "Builder credit usage couldn’t be loaded.",
    );
  });

  it("shows Builder.io credits when the agent runs on Builder.io", () => {
    state.metrics = metrics({
      billing: {
        unit: "builder-credits",
        hardCostMarginMultiplier: 1.25,
        creditsPerUsd: 20,
      },
    });
    render(member);

    expect(container.textContent).toContain("Your Builder.io credit spend");
    expect(container.textContent).toContain("38 credits");
    expect(container.textContent).not.toContain("$1.50");
  });

  it("keeps provider spend separate from Builder credits for mixed usage", () => {
    state.metrics = metrics({
      billing: { unit: "mixed" },
      totals: {
        costCents: 1_500,
        builderCredits: 38,
        otherCostCents: 1_500,
        calls: 3,
        inputTokens: 1_000,
        outputTokens: 200,
        activeUsers: 1,
      },
    });
    render(member);

    expect(container.textContent).toContain("Your Builder.io credit spend");
    expect(container.textContent).toContain("38 credits");
    expect(container.textContent).toContain("Other or unclassified USD spend");
    expect(container.textContent).toContain("$15.00");
  });

  it("does not assign a unit to historical usage without engine metadata", () => {
    state.metrics = metrics({
      billing: { unit: "unknown" },
      totals: {
        costCents: 1_500,
        calls: 3,
        inputTokens: 1_000,
        outputTokens: 200,
        activeUsers: 1,
      },
    });
    render(member);

    expect(container.textContent).toContain("Unclassified usage");
    expect(container.textContent).not.toContain("$15.00");
    expect(container.textContent).not.toContain("375 credits");
  });

  it("tells a failed chat read apart from a missing title or prompt", () => {
    const chat = metrics().topChats[0]!;
    state.metrics = metrics({
      topChats: [
        { ...chat, threadId: "a", title: null, titleSource: "unavailable" },
        { ...chat, threadId: "b", title: null, titleSource: "not-captured" },
      ],
      recent: [
        {
          id: 1,
          createdAt: NOW,
          ownerEmail: "member@example.com",
          app: "clips",
          model: "model-a",
          prompt: null,
          promptSource: "unavailable",
          costCents: 10,
        },
        {
          id: 2,
          createdAt: NOW,
          ownerEmail: "member@example.com",
          app: "clips",
          model: "model-a",
          prompt: null,
          promptSource: "not-captured",
          costCents: 10,
        },
      ],
    });
    render(member);

    expect(container.textContent).toContain("Title couldn't be loaded");
    expect(container.textContent).toContain("Untitled chat");

    act(() => {
      button("Activity").dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, button: 0 }),
      );
    });
    expect(container.textContent).toContain("Prompt couldn't be loaded");
    expect(container.textContent).toContain("Prompt not captured");
  });

  it("keeps an app rule's app when its alert is saved", () => {
    state.metrics = metrics();
    state.alerts = [
      {
        id: "rule-mail-month",
        appId: "mail",
        unit: "usd",
        period: "month",
        limit: 50,
        channels: ["in-app"],
        enabled: true,
        isDefault: false,
        status: "ok",
        current: 5,
      },
    ];
    render(member);

    const row = container.querySelector("#usage-alert-rule-mail-month");
    expect(row).not.toBeNull();
    act(() => button("Edit", row!).click());
    const form = button("Save").closest("form");
    act(() => {
      form?.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });

    expect(state.mutations).toEqual([
      {
        name: "manage-usage-alert",
        input: {
          operation: "save",
          scope: "user",
          ruleId: "rule-mail-month",
          appId: "mail",
          unit: "usd",
          period: "month",
          limit: 50,
          channels: ["in-app"],
          enabled: true,
        },
      },
    ]);
  });
});
