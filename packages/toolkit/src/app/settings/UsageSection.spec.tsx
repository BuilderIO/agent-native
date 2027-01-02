// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  queries: [] as Array<{ name: string; enabled: boolean | undefined }>,
  metrics: null as unknown,
}));

const baseMetrics = {
  billing: { unit: "usd", label: "Estimated spend", shortLabel: "Cost" },
  app: "mail",
  viewScope: "me",
  selectedUserEmail: null,
  availableUsers: [],
  access: { canViewWorkspace: true, totalUsers: 1 },
  totals: {
    costCents: 150,
    calls: 3,
    inputTokens: 100,
    outputTokens: 50,
    activeUsers: 1,
  },
  currentDay: { costCents: 0, credits: 0, calls: 0, tokens: 0 },
  byLabel: [],
  byModel: [],
  daily: [],
  recent: [],
};

const creditUsage = {
  plan: "paid",
  balance: 50,
  quota: { period: "monthly", limit: 100, used: 50, remaining: 50 },
};

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (
    name: string,
    _params: unknown,
    options?: { enabled?: boolean },
  ) => {
    state.queries.push({ name, enabled: options?.enabled });
    const enabled = options?.enabled ?? true;
    const data =
      name === "get-usage-metrics"
        ? state.metrics
        : name === "get-builder-credit-usage" && enabled
          ? creditUsage
          : name === "get-usage-alerts"
            ? { rules: [] }
            : undefined;
    return {
      data,
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    };
  },
  useActionMutation: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) =>
    String(options?.defaultValue ?? key).replace(
      /\{\{\s*(\w+)\s*\}\}/g,
      (_, name: string) => String(options?.[name] ?? ""),
    ),
}));

vi.mock("../chat/index.js", () => ({
  BuilderReferralInviteRow: () => null,
}));

import { UsageSection } from "./UsageSection.js";

let container: HTMLDivElement;
let root: Root;

function render() {
  act(() =>
    root.render(
      <MemoryRouter>
        <UsageSection />
      </MemoryRouter>,
    ),
  );
}

function creditQuery() {
  return state.queries.filter(
    (query) => query.name === "get-builder-credit-usage",
  );
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  state.queries = [];
  state.metrics = baseMetrics;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("UsageSection credit panel", () => {
  it("shows the workspace credit balance to admins by default", () => {
    render();

    expect(creditQuery().at(-1)?.enabled).toBe(true);
    expect(container.textContent).toContain("Builder credits");
  });

  it("does not read or show credits where commercial surfaces are hidden", () => {
    vi.stubGlobal("__AGENT_NATIVE_APP_CONFIG__", {
      billing: { commercialSurfaces: "hide" },
    });
    render();

    expect(creditQuery().every((query) => query.enabled === false)).toBe(true);
    expect(container.textContent).not.toMatch(/credits?\b/i);
    expect(container.textContent).toContain("$1.50");
  });
});

describe("UsageSection unpriced spend", () => {
  const bucket = {
    key: "unlisted-model",
    label: "unlisted-model",
    costCents: 0,
    calls: 3,
    inputTokens: 100,
    outputTokens: 50,
    activeUsers: 1,
  };

  it.each([
    {
      name: "all-known",
      unavailableCalls: 0,
      costCents: 150,
      expected: ["$1.50"],
      absent: ["costUnavailable", "costAtLeast", "unpricedNote"],
    },
    {
      name: "partially unpriced",
      unavailableCalls: 1,
      costCents: 150,
      expected: ["agentChat.usage.costAtLeast", "agentChat.usage.unpricedNote"],
      absent: ["observability.insights.costUnavailable"],
    },
    {
      name: "all unpriced",
      unavailableCalls: 3,
      costCents: 0,
      expected: [
        "agentChat.observability.insights.costUnavailable",
        "agentChat.usage.unpricedNote",
      ],
      absent: ["$0.00", "costAtLeast"],
    },
    {
      name: "all calls partially priced",
      unavailableCalls: 3,
      costCents: 150,
      expected: ["agentChat.usage.costAtLeast", "agentChat.usage.unpricedNote"],
      absent: ["agentChat.observability.insights.costUnavailable"],
    },
  ])(
    "shows $name spend without implying a complete amount",
    ({ unavailableCalls, costCents, expected, absent }) => {
      state.metrics = {
        ...baseMetrics,
        totals: { ...baseMetrics.totals, costCents, unavailableCalls },
        currentDay: {
          ...baseMetrics.currentDay,
          costCents,
          unavailableCalls,
          calls: 3,
        },
        byModel: [{ ...bucket, costCents, unavailableCalls }],
        daily: [
          {
            date: "2026-09-25",
            costCents,
            unavailableCalls,
            calls: 3,
            tokens: 150,
          },
        ],
      };
      render();

      const text = container.textContent;
      for (const value of expected) expect(text).toContain(value);
      for (const value of absent) expect(text).not.toContain(value);
    },
  );
});
