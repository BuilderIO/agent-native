// @vitest-environment happy-dom

import type { AnalyticsChartData } from "@shared/analytics-chart-block";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ChatMediaContext, type ChatMedia } from "../chat-media";
import { analyticsChartBlock } from "./AnalyticsChartBlock";

function defined<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error("Missing value");
  return value;
}

const hooks = vi.hoisted(() => ({
  queries: {} as Record<string, unknown>,
  options: {} as Record<string, Record<string, unknown> | undefined>,
  callAction: vi.fn(),
}));

vi.mock("@agent-native/core/client/hooks", async () => {
  const { useRef } = await import("react");
  return {
    callAction: hooks.callAction,
    useActionQuery: (
      name: string,
      _params: unknown,
      options?: Record<string, unknown>,
    ) => {
      useRef(name);
      hooks.options[name] = options;
      return { data: hooks.queries[name] };
    },
  };
});

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string, options?: Record<string, unknown>) =>
    options ? `${key} ${JSON.stringify(options)}` : key,
  useLocale: () => ({ locale: "en-US" }),
  useFormatters: () => ({
    formatNumber: (value: number) => value.toLocaleString("en-US"),
  }),
}));

const tracked = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/client/analytics", () => ({
  trackEvent: tracked,
}));

const toasts = vi.hoisted(() => ({
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: toasts }));

function chart(
  type: AnalyticsChartData["panel"]["type"] = "line",
  overrides: Partial<AnalyticsChartData> = {},
): AnalyticsChartData {
  return {
    dashboard: {
      id: "growth",
      title: "Growth",
      url: "https://analytics.example.test/dashboards/growth",
      visibility: "org",
    },
    panel: {
      id: "wau",
      title: "Weekly active users",
      type,
      fingerprint: "0123456789ab",
      url: "https://analytics.example.test/dashboards/growth?tile=wau",
    },
    filters: { timeRange: "90d" },
    filterSummary: "Time range: Last 90 days",
    columns: ["week", "Users"],
    rows: [
      ["2026-10-05", 120],
      ["2026-10-12", 140],
    ],
    chart: { xKey: "week", yKeys: ["Users"] },
    truncated: false,
    capturedAt: "2026-11-07T16:40:00.000Z",
    ...overrides,
  };
}

let root: Root | null = null;
let container: HTMLDivElement;

function renderRead(data: AnalyticsChartData) {
  const Read = analyticsChartBlock.Read;
  act(() =>
    defined(root).render(
      <Read
        data={data}
        blockId="analytics-chart-1a2b3c4d"
        ctx={{ dialect: "nfm", documentId: "doc_1", canEdit: false } as never}
      />,
    ),
  );
}

// What a page shown in a chat hands its blocks.
const CHAT: ChatMedia = {
  src: (src) => src,
  iconUrl: () => undefined,
};

function renderInChat(data: AnalyticsChartData) {
  const Read = analyticsChartBlock.Read;
  act(() =>
    defined(root).render(
      <ChatMediaContext.Provider value={CHAT}>
        <Read
          data={data}
          blockId="analytics-chart-1a2b3c4d"
          ctx={{ dialect: "nfm", documentId: "doc_1", canEdit: false } as never}
        />
      </ChatMediaContext.Provider>,
    ),
  );
}

function renderEdit(
  data: AnalyticsChartData,
  onChange = vi.fn(),
  documentId = "doc_1",
  canEdit = true,
) {
  const Edit = defined(analyticsChartBlock.Edit);
  act(() =>
    defined(root).render(
      <Edit
        data={data}
        onChange={onChange}
        editable
        blockId="analytics-chart-1a2b3c4d"
        ctx={{ dialect: "nfm", documentId, canEdit } as never}
      />,
    ),
  );
  return onChange;
}

function panelStatus(fingerprint: string | null) {
  hooks.queries["get-analytics-chart-status"] = {
    dashboards: [
      {
        dashboardId: "growth",
        status: {
          dashboard: { id: "growth", title: "Growth", visibility: "org" },
          panels: [
            { id: "wau", fingerprint, type: fingerprint ? "line" : null },
          ],
        },
      },
    ],
  };
}

async function settle() {
  await act(async () => {
    for (let tick = 0; tick < 50; tick += 1) await Promise.resolve();
  });
}

const minutesAgo = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toISOString();

beforeEach(() => {
  hooks.queries = {};
  hooks.options = {};
  hooks.callAction.mockReset();
  hooks.callAction.mockResolvedValue({ status: "captured", chart: chart() });
  tracked.mockReset();
  for (const fn of Object.values(toasts)) fn.mockReset();
  // Recharts draws nothing into a box with no size.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    value: 640,
  });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    value: 320,
  });
  HTMLElement.prototype.getBoundingClientRect = () =>
    ({
      width: 640,
      height: 320,
      top: 0,
      left: 0,
      right: 640,
      bottom: 320,
    }) as DOMRect;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root?.unmount());
  container.remove();
  root = null;
  vi.unstubAllGlobals();
});

describe("AnalyticsChart for readers", () => {
  it("draws the kept rows with Analytics' chart, described for screen readers", () => {
    renderRead(chart());
    const figure = defined(container.querySelector("figure"));
    const titleId = defined(figure.getAttribute("aria-labelledby"));
    expect(document.getElementById(titleId)?.textContent).toBe(
      "Weekly active users",
    );
    expect(container.querySelector(".recharts-wrapper")).not.toBeNull();
    const body = defined(container.querySelector('[role="figure"]'));
    expect(body.getAttribute("aria-label")).toContain("Weekly active users");
    expect(body.getAttribute("aria-label")).toContain("Users 140");
    expect(container.textContent).toContain("Time range: Last 90 days");
  });

  it("marks the key dates kept with the chart", () => {
    renderRead(
      chart("line", {
        chart: {
          xKey: "week",
          yKeys: ["Users"],
          events: [{ date: "2026-10-12", label: "Launch" }],
        },
      }),
    );
    expect(container.querySelectorAll("[data-event-marker]")).toHaveLength(1);
  });

  it("draws a pivoted copy's series from its raw rows", () => {
    renderRead(
      chart("bar", {
        columns: ["week", "plan", "users"],
        rows: [
          ["2026-10-05", "Free", 100],
          ["2026-10-05", "Pro", 20],
          ["2026-10-12", "Free", 110],
        ],
        chart: {
          pivot: { xKey: "week", seriesKey: "plan", valueKey: "users" },
        },
      }),
    );
    const body = defined(container.querySelector('[role="figure"]'));
    expect(body.getAttribute("aria-label")).toContain("2 points");
    expect(body.getAttribute("aria-label")).toContain("Free 110");
  });

  it("fills a pivoted line's time range up to the day of the copy", () => {
    renderRead(
      chart("line", {
        columns: ["day", "plan", "users"],
        rows: [
          ["2026-11-05", "Free", 100],
          ["2026-11-06", "Free", 110],
        ],
        chart: {
          pivot: { xKey: "day", seriesKey: "plan", valueKey: "users" },
        },
        timeRange: 7,
      }),
    );
    const body = defined(container.querySelector('[role="figure"]'));
    expect(body.getAttribute("aria-label")).toContain(
      "7 points from 2026-11-01 to 2026-11-07",
    );
  });

  it("says a copy it can't read can't be drawn, and draws nothing", () => {
    renderRead(
      chart("line", {
        chart: { xKey: "week", yKeys: ["Users"], colors: ["url(#x)"] },
      }),
    );
    expect(container.textContent).toContain("analyticsChart.unreadable");
    expect(container.querySelector(".recharts-wrapper")).toBeNull();
  });

  it("links back to the panel in Analytics", () => {
    renderRead(chart());
    const link = defined(
      container.querySelector<HTMLAnchorElement>(
        'a[href="https://analytics.example.test/dashboards/growth?tile=wau"]',
      ),
    );
    // The test DOM would follow the link; only the open event matters here.
    link.addEventListener("click", (event) => event.preventDefault());
    act(() => link.click());
    expect(tracked).toHaveBeenCalledWith("analytics_chart_opened", {
      panel_type: "line",
    });
  });

  it("sends no event when a page shown in a chat opens the panel", () => {
    renderInChat(chart());
    tracked.mockClear();
    const link = defined(
      container.querySelector<HTMLAnchorElement>(
        'a[href="https://analytics.example.test/dashboards/growth?tile=wau"]',
      ),
    );
    link.addEventListener("click", (event) => event.preventDefault());
    act(() => link.click());
    expect(tracked).not.toHaveBeenCalled();
  });

  it("shows a metric as its value and comparison", () => {
    renderRead(
      chart("metric", {
        columns: ["Users"],
        rows: [[1234]],
        chart: {},
        display: { value: "1,234", comparison: "+12% vs previous period" },
      }),
    );
    expect(container.textContent).toContain("1,234");
    expect(
      container.querySelector('[role="figure"]')?.getAttribute("aria-label"),
    ).toContain("1,234, +12% vs previous period");
  });

  it("shows a table as a table, described for screen readers", () => {
    renderRead(
      chart("table", {
        columns: ["Account", "Seats"],
        rows: [
          ["Acme", 12],
          ["Globex", 1500],
        ],
        chart: {},
      }),
    );
    const table = defined(container.querySelector("table"));
    const head = defined(table.querySelector("thead")).textContent;
    expect(head).toContain("Account");
    expect(head).toContain("Seats");
    expect(table.textContent).toContain("Globex");
    expect(
      container.querySelector('[role="figure"]')?.getAttribute("aria-label"),
    ).toContain("2 rows of Account, Seats");
  });

  it("says when the panel returned more rows than the copy keeps", () => {
    renderRead(chart("line", { truncated: true }));
    expect(container.textContent).toContain("analyticsChart.truncated");
  });

  it("never asks Analytics anything for a reader", () => {
    renderRead(chart());
    expect(hooks.options).not.toHaveProperty("get-analytics-chart-status");
    expect(container.textContent).not.toContain("analyticsChart.refresh");
  });
});

describe("AnalyticsChart for editors", () => {
  it("says when the panel changed in Analytics since the copy", () => {
    hooks.queries["get-analytics-chart-status"] = {
      dashboards: [
        {
          dashboardId: "growth",
          status: {
            dashboard: { id: "growth", title: "Growth", visibility: "org" },
            panels: [{ id: "wau", fingerprint: "ba9876543210", type: "line" }],
          },
        },
      ],
    };
    renderEdit(chart());
    expect(container.textContent).toContain("analyticsChart.changedRefresh");
    expect(hooks.options["get-analytics-chart-status"]).toMatchObject({
      method: "POST",
      enabled: true,
      retry: false,
    });
  });

  it("says when the panel is gone from its dashboard, and offers no refresh", () => {
    hooks.queries["get-analytics-chart-status"] = {
      dashboards: [
        {
          dashboardId: "growth",
          status: {
            dashboard: { id: "growth", title: "Growth", visibility: "org" },
            panels: [{ id: "wau", fingerprint: null, type: null }],
          },
        },
      ],
    };
    renderEdit(chart());
    expect(container.textContent).toContain("analyticsChart.panelGone");
    expect(container.textContent).not.toContain("analyticsChart.refresh");
  });

  it("stays quiet when the panel is unchanged or Analytics won't say", () => {
    hooks.queries["get-analytics-chart-status"] = {
      dashboards: [
        {
          dashboardId: "growth",
          status: {
            dashboard: { id: "growth", title: "Growth", visibility: "org" },
            panels: [{ id: "wau", fingerprint: "0123456789ab", type: "line" }],
          },
        },
      ],
    };
    renderEdit(chart());
    expect(container.textContent).not.toContain(
      "analyticsChart.changedRefresh",
    );
    hooks.queries["get-analytics-chart-status"] = {
      dashboards: [{ dashboardId: "growth", error: "Dashboard not found" }],
    };
    renderEdit(chart());
    expect(container.textContent).not.toContain(
      "analyticsChart.changedRefresh",
    );
  });

  it("refreshes the copy in place as the editor", async () => {
    const fresh = chart("line", {
      rows: [
        ["2026-10-05", 120],
        ["2026-10-12", 160],
      ],
      capturedAt: "2026-11-08T09:00:00.000Z",
    });
    hooks.callAction.mockResolvedValue({ status: "captured", chart: fresh });
    const onChange = renderEdit(chart());
    const refresh = defined(
      [...container.querySelectorAll("button")].find(
        (button) => button.textContent === "analyticsChart.refresh",
      ),
    );
    await act(async () => refresh.click());
    expect(hooks.callAction).toHaveBeenCalledWith("capture-analytics-chart", {
      documentId: "doc_1",
      dashboardId: "growth",
      panelId: "wau",
      filters: { timeRange: "90d" },
      purpose: "refresh",
      blockId: "analytics-chart-1a2b3c4d",
    });
    expect(onChange).toHaveBeenCalledWith(fresh);
    expect(toasts.success).toHaveBeenCalled();
  });

  it("asks before a refresh that would show numbers to more people", async () => {
    hooks.callAction.mockResolvedValueOnce({
      status: "needs_confirmation",
      chart: chart("line", {
        dashboard: { ...chart().dashboard, visibility: "private" },
      }),
    });
    const onChange = renderEdit(chart());
    const refresh = defined(
      [...container.querySelectorAll("button")].find(
        (button) => button.textContent === "analyticsChart.refresh",
      ),
    );
    await act(async () => refresh.click());
    expect(onChange).not.toHaveBeenCalled();
    expect(toasts.warning).toHaveBeenCalledTimes(1);

    hooks.callAction.mockResolvedValueOnce({
      status: "captured",
      chart: chart(),
    });
    const [, options] = toasts.warning.mock.calls[0] as [
      string,
      { action: { onClick: () => void } },
    ];
    await act(async () => options.action.onClick());
    expect(hooks.callAction).toHaveBeenLastCalledWith(
      "capture-analytics-chart",
      expect.objectContaining({ acknowledgeWiderAudience: true }),
    );
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("shows a copy it can't read without asking Analytics about it", () => {
    renderEdit(
      chart("line", {
        chart: { xKey: "week", yKeys: ["Users"], colors: ["url(#x)"] },
      }),
    );
    expect(container.textContent).toContain("analyticsChart.unreadable");
    expect(hooks.options).not.toHaveProperty("get-analytics-chart-status");
  });

  it("keeps the copy and says why when a refresh fails", async () => {
    hooks.callAction.mockRejectedValue(new Error("Dashboard not found"));
    const onChange = renderEdit(chart());
    const refresh = defined(
      [...container.querySelectorAll("button")].find(
        (button) => button.textContent === "analyticsChart.refresh",
      ),
    );
    await act(async () => refresh.click());
    expect(onChange).not.toHaveBeenCalled();
    expect(toasts.error).toHaveBeenCalledWith("analyticsChart.refreshFailed", {
      description: "Dashboard not found",
    });
  });
});

describe("AnalyticsChart refreshing itself for editors", () => {
  it("redraws a copy over an hour old with the panel's new numbers, with no click or pop-up", async () => {
    panelStatus("0123456789ab");
    const fresh = chart("line", {
      rows: [
        ["2026-10-05", 120],
        ["2026-10-12", 175],
      ],
      capturedAt: new Date().toISOString(),
    });
    hooks.callAction.mockResolvedValue({ status: "captured", chart: fresh });
    const onChange = renderEdit(chart(), vi.fn(), "doc_auto_new_numbers");
    await settle();
    expect(hooks.callAction).toHaveBeenCalledWith("capture-analytics-chart", {
      documentId: "doc_auto_new_numbers",
      dashboardId: "growth",
      panelId: "wau",
      filters: { timeRange: "90d" },
      purpose: "refresh",
      blockId: "analytics-chart-1a2b3c4d",
    });
    expect(onChange).toHaveBeenCalledWith(fresh);
    expect(toasts.success).not.toHaveBeenCalled();
    expect(toasts.warning).not.toHaveBeenCalled();
    expect(toasts.error).not.toHaveBeenCalled();
  });

  it("refreshes a copy whose panel changed in Analytics", async () => {
    panelStatus("ba9876543210");
    const fresh = chart("line", {
      panel: { ...chart().panel, fingerprint: "ba9876543210" },
      capturedAt: new Date().toISOString(),
    });
    hooks.callAction.mockResolvedValue({ status: "captured", chart: fresh });
    const onChange = renderEdit(chart(), vi.fn(), "doc_auto_changed_panel");
    await settle();
    expect(onChange).toHaveBeenCalledWith(fresh);
  });

  it("leaves the page as it is when the numbers haven't changed that day", async () => {
    const now = vi
      .spyOn(Date, "now")
      .mockReturnValue(Date.parse("2026-12-07T20:00:00.000Z"));
    try {
      panelStatus("0123456789ab");
      hooks.callAction.mockResolvedValue({
        status: "captured",
        chart: chart("line", { capturedAt: "2026-12-07T19:59:00.000Z" }),
      });
      const onChange = renderEdit(
        chart("line", { capturedAt: "2026-12-07T08:00:00.000Z" }),
        vi.fn(),
        "doc_auto_same_numbers",
      );
      await settle();
      expect(hooks.callAction).toHaveBeenCalledTimes(1);
      expect(onChange).not.toHaveBeenCalled();
    } finally {
      now.mockRestore();
    }
  });

  it("saves the same numbers on a later day, so the copy's date and date range move on", async () => {
    panelStatus("0123456789ab");
    const fresh = chart("line", { capturedAt: new Date().toISOString() });
    hooks.callAction.mockResolvedValue({ status: "captured", chart: fresh });
    const onChange = renderEdit(chart(), vi.fn(), "doc_auto_new_day");
    await settle();
    expect(onChange).toHaveBeenCalledWith(fresh);
  });

  it("asks Analytics at most once an hour for each chart", async () => {
    panelStatus("0123456789ab");
    renderEdit(chart(), vi.fn(), "doc_auto_hourly");
    await settle();
    act(() => defined(root).render(<div />));
    renderEdit(chart(), vi.fn(), "doc_auto_hourly");
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(1);

    renderEdit(
      chart("line", { capturedAt: minutesAgo(50) }),
      vi.fn(),
      "doc_auto_recent_copy",
    );
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(1);

    const anHourOn = Date.now() + 61 * 60_000;
    const now = vi.spyOn(Date, "now").mockReturnValue(anHourOn);
    try {
      act(() => defined(root).render(<div />));
      renderEdit(chart(), vi.fn(), "doc_auto_hourly");
      await settle();
      expect(hooks.callAction).toHaveBeenCalledTimes(2);
    } finally {
      now.mockRestore();
    }
  });

  it("counts an ask made in another tab of the same browser", async () => {
    panelStatus("0123456789ab");
    window.localStorage.setItem(
      "content:analytics-chart-refresh-asked",
      JSON.stringify({
        "doc_auto_other_tab:analytics-chart-1a2b3c4d": Date.now() - 10 * 60_000,
      }),
    );
    renderEdit(chart(), vi.fn(), "doc_auto_other_tab");
    await settle();
    expect(hooks.callAction).not.toHaveBeenCalled();
  });

  it("keeps other charts' asks when it records its own", async () => {
    panelStatus("0123456789ab");
    const otherAsk = Date.now() - 5 * 60_000;
    window.localStorage.setItem(
      "content:analytics-chart-refresh-asked",
      JSON.stringify({ "doc_other_tab:analytics-chart-99999999": otherAsk }),
    );
    renderEdit(chart(), vi.fn(), "doc_auto_keeps_others");
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(1);
    const saved = JSON.parse(
      window.localStorage.getItem("content:analytics-chart-refresh-asked") ??
        "{}",
    ) as Record<string, number>;
    expect(saved["doc_other_tab:analytics-chart-99999999"]).toBe(otherAsk);
    expect(saved["doc_auto_keeps_others:analytics-chart-1a2b3c4d"]).toEqual(
      expect.any(Number),
    );
  });

  it("asks once, not on every open, after the clock was set back", async () => {
    panelStatus("0123456789ab");
    window.localStorage.setItem(
      "content:analytics-chart-refresh-asked",
      JSON.stringify({
        "doc_auto_clock_back:analytics-chart-1a2b3c4d":
          Date.now() + 2 * 60 * 60_000,
      }),
    );
    renderEdit(chart(), vi.fn(), "doc_auto_clock_back");
    await settle();
    act(() => defined(root).render(<div />));
    renderEdit(chart(), vi.fn(), "doc_auto_clock_back");
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(1);
  });

  it("never asks while the editor is suggesting, where the page itself can't change", async () => {
    panelStatus("0123456789ab");
    renderEdit(chart(), vi.fn(), "doc_auto_suggesting", false);
    await settle();
    expect(hooks.callAction).not.toHaveBeenCalled();
  });

  it("drops an answer for a chart someone changed while Analytics was asked", async () => {
    panelStatus("0123456789ab");
    let answer: (value: unknown) => void = () => undefined;
    hooks.callAction.mockImplementation(
      () => new Promise((resolve) => (answer = resolve)),
    );
    const onChange = renderEdit(chart(), vi.fn(), "doc_auto_edited_meanwhile");
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(1);
    renderEdit(
      chart("line", { filters: { timeRange: "7d" } }),
      onChange,
      "doc_auto_edited_meanwhile",
    );
    await act(async () =>
      answer({
        status: "captured",
        chart: chart("line", {
          rows: [["2026-10-05", 999]],
          capturedAt: new Date().toISOString(),
        }),
      }),
    );
    await settle();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("asks for a view that can refresh when a later view of the chart can't", async () => {
    panelStatus("0123456789ab");
    const fresh = chart("line", {
      rows: [["2026-10-05", 999]],
      capturedAt: new Date().toISOString(),
    });
    hooks.callAction.mockResolvedValue({ status: "captured", chart: fresh });
    const Edit = defined(analyticsChartBlock.Edit);
    const editing = vi.fn();
    const suggesting = vi.fn();
    act(() =>
      defined(root).render(
        <>
          <Edit
            data={chart()}
            onChange={editing}
            editable
            blockId="analytics-chart-1a2b3c4d"
            ctx={
              {
                dialect: "nfm",
                documentId: "doc_auto_one_view_suggesting",
                canEdit: true,
              } as never
            }
          />
          <Edit
            data={chart()}
            onChange={suggesting}
            editable
            blockId="analytics-chart-1a2b3c4d"
            ctx={
              {
                dialect: "nfm",
                documentId: "doc_auto_one_view_suggesting",
                canEdit: false,
              } as never
            }
          />
        </>,
      ),
    );
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(1);
    expect(editing).toHaveBeenCalledWith(fresh);
    expect(suggesting).not.toHaveBeenCalled();
  });

  it("gives the answer to the view still open when another view of the page closes", async () => {
    panelStatus("0123456789ab");
    let answer: (value: unknown) => void = () => undefined;
    hooks.callAction.mockImplementation(
      () => new Promise((resolve) => (answer = resolve)),
    );
    const Edit = defined(analyticsChartBlock.Edit);
    const ctx = {
      dialect: "nfm",
      documentId: "doc_auto_two_views",
      canEdit: true,
    } as never;
    const stillOpen = vi.fn();
    const closed = vi.fn();
    const view = (onChange: typeof stillOpen) => (
      <Edit
        data={chart()}
        onChange={onChange}
        editable
        blockId="analytics-chart-1a2b3c4d"
        ctx={ctx}
      />
    );
    act(() =>
      defined(root).render(
        <>
          {view(stillOpen)}
          {view(closed)}
        </>,
      ),
    );
    await settle();
    act(() => defined(root).render(<>{view(stillOpen)}</>));
    const fresh = chart("line", {
      rows: [["2026-10-05", 999]],
      capturedAt: new Date().toISOString(),
    });
    await act(async () => answer({ status: "captured", chart: fresh }));
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(1);
    expect(stillOpen).toHaveBeenCalledWith(fresh);
    expect(closed).not.toHaveBeenCalled();
  });

  it("never asks for a reader", async () => {
    panelStatus("0123456789ab");
    renderRead(chart());
    await settle();
    expect(hooks.callAction).not.toHaveBeenCalled();
  });

  it("keeps the copy when Analytics won't say, or the panel is gone", async () => {
    hooks.queries["get-analytics-chart-status"] = {
      dashboards: [{ dashboardId: "growth", error: "Dashboard not found" }],
    };
    renderEdit(chart(), vi.fn(), "doc_auto_no_access");
    await settle();
    panelStatus(null);
    renderEdit(chart(), vi.fn(), "doc_auto_gone");
    await settle();
    hooks.queries = {};
    renderEdit(chart(), vi.fn(), "doc_auto_status_loading");
    await settle();
    expect(hooks.callAction).not.toHaveBeenCalled();
  });

  it("keeps the copy, with no pop-up, when the refresh would reach more people or fails", async () => {
    panelStatus("0123456789ab");
    hooks.callAction.mockResolvedValueOnce({
      status: "needs_confirmation",
      chart: chart("line", {
        rows: [["2026-10-05", 999]],
        capturedAt: new Date().toISOString(),
      }),
    });
    const widerChange = renderEdit(chart(), vi.fn(), "doc_auto_wider");
    await settle();
    hooks.callAction.mockRejectedValueOnce(new Error("Over today's limit"));
    const failedChange = renderEdit(chart(), vi.fn(), "doc_auto_refused");
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(2);
    expect(widerChange).not.toHaveBeenCalled();
    expect(failedChange).not.toHaveBeenCalled();
    expect(toasts.warning).not.toHaveBeenCalled();
    expect(toasts.error).not.toHaveBeenCalled();
  });

  it("refreshes the charts in a page one after the other", async () => {
    panelStatus("0123456789ab");
    const answers: Array<(value: unknown) => void> = [];
    hooks.callAction.mockImplementation(
      () => new Promise((resolve) => answers.push(resolve)),
    );
    const Edit = defined(analyticsChartBlock.Edit);
    const ctx = {
      dialect: "nfm",
      documentId: "doc_auto_two_charts",
      canEdit: true,
    } as never;
    act(() =>
      defined(root).render(
        <>
          <Edit
            data={chart()}
            onChange={vi.fn()}
            editable
            blockId="analytics-chart-11111111"
            ctx={ctx}
          />
          <Edit
            data={chart()}
            onChange={vi.fn()}
            editable
            blockId="analytics-chart-22222222"
            ctx={ctx}
          />
        </>,
      ),
    );
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(1);
    expect(hooks.callAction).toHaveBeenLastCalledWith(
      "capture-analytics-chart",
      expect.objectContaining({ blockId: "analytics-chart-11111111" }),
    );
    await act(async () =>
      defined(answers[0])({ status: "captured", chart: chart() }),
    );
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(2);
    expect(hooks.callAction).toHaveBeenLastCalledWith(
      "capture-analytics-chart",
      expect.objectContaining({ blockId: "analytics-chart-22222222" }),
    );
    await act(async () =>
      defined(answers[1])({ status: "captured", chart: chart() }),
    );
    await settle();
  });

  it("doesn't hold up one page's charts for another page's", async () => {
    panelStatus("0123456789ab");
    const answers: Array<(value: unknown) => void> = [];
    hooks.callAction.mockImplementation(
      () => new Promise((resolve) => answers.push(resolve)),
    );
    const Edit = defined(analyticsChartBlock.Edit);
    const onPage = (documentId: string) => (
      <Edit
        data={chart()}
        onChange={vi.fn()}
        editable
        blockId="analytics-chart-1a2b3c4d"
        ctx={{ dialect: "nfm", documentId, canEdit: true } as never}
      />
    );
    act(() =>
      defined(root).render(
        <>
          {onPage("doc_auto_page_one")}
          {onPage("doc_auto_page_two")}
        </>,
      ),
    );
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(2);
    await act(async () => {
      for (const answer of answers)
        answer({ status: "captured", chart: chart() });
    });
    await settle();
  });

  it("skips a chart refreshed by hand while it waited its turn", async () => {
    panelStatus("0123456789ab");
    const answers: Array<(value: unknown) => void> = [];
    hooks.callAction.mockImplementation(
      () => new Promise((resolve) => answers.push(resolve)),
    );
    const Edit = defined(analyticsChartBlock.Edit);
    const ctx = {
      dialect: "nfm",
      documentId: "doc_auto_refreshed_while_waiting",
      canEdit: true,
    } as never;
    const page = (second: AnalyticsChartData) => (
      <>
        <Edit
          data={chart()}
          onChange={vi.fn()}
          editable
          blockId="analytics-chart-11111111"
          ctx={ctx}
        />
        <Edit
          data={second}
          onChange={vi.fn()}
          editable
          blockId="analytics-chart-22222222"
          ctx={ctx}
        />
      </>
    );
    act(() => defined(root).render(page(chart())));
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(1);
    act(() =>
      defined(root).render(
        page(chart("line", { capturedAt: new Date().toISOString() })),
      ),
    );
    await act(async () =>
      defined(answers[0])({ status: "captured", chart: chart() }),
    );
    await settle();
    expect(hooks.callAction).toHaveBeenCalledTimes(1);
  });
});
