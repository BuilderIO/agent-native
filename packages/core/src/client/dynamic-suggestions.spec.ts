// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildDynamicAgentSuggestions,
  mergeAgentSuggestions,
  normalizeAgentDynamicSuggestionsConfig,
  useAgentDynamicSuggestionsResult,
} from "./dynamic-suggestions.js";
import {
  reportStreamConnected,
  resetStreamConnectedForTests,
} from "./sync-stream-state.js";
import {
  _resetChangeVersionStoreForTests,
  bumpChangeVersion,
} from "./use-change-version.js";
import type { ChatThreadScope } from "./use-chat-threads.js";

describe("buildDynamicAgentSuggestions", () => {
  it("prioritizes selection-aware suggestions", () => {
    expect(
      buildDynamicAgentSuggestions({
        navigation: { view: "document", documentId: "doc-1" },
        selection: { text: "Selected paragraph" },
        pendingSelection: null,
        url: null,
      }).slice(0, 2),
    ).toEqual(["Summarize this selection", "Rewrite this selection"]);
  });

  it("uses slide navigation details when present", () => {
    expect(
      buildDynamicAgentSuggestions({
        navigation: { view: "editor", deckId: "deck-1", slideNumber: 3 },
        selection: null,
        pendingSelection: null,
        url: null,
      }),
    ).toContain("Improve slide 3");
  });

  it("handles zero-based slide indexes", () => {
    expect(
      buildDynamicAgentSuggestions({
        navigation: { view: "editor", deckId: "deck-1", slideIndex: 0 },
        selection: null,
        pendingSelection: null,
        url: null,
      }),
    ).toContain("Improve slide 1");
  });

  it("uses chat scope labels for scoped resources", () => {
    expect(
      buildDynamicAgentSuggestions({
        navigation: { view: "editor", deckId: "deck-1" },
        selection: null,
        pendingSelection: null,
        url: null,
        scope: { type: "deck", id: "deck-1", label: "Q3 Board Update" },
      }),
    ).toEqual(
      expect.arrayContaining([
        "Summarize this Q3 Board Update",
        "Improve this Q3 Board Update",
      ]),
    );
  });

  it("does not add generic suggestions without screen context", () => {
    expect(
      buildDynamicAgentSuggestions({
        navigation: null,
        selection: null,
        pendingSelection: null,
        url: null,
      }),
    ).toEqual([]);
  });
});

describe("mergeAgentSuggestions", () => {
  it("dedupes dynamic and static suggestions before applying the max", () => {
    expect(
      mergeAgentSuggestions({
        dynamicSuggestions: ["Draft a reply", "Summarize this thread"],
        staticSuggestions: ["Draft a reply", "Search my inbox"],
        includeStatic: true,
        max: 3,
      }),
    ).toEqual(["Draft a reply", "Summarize this thread", "Search my inbox"]);
  });

  it("caps the static list when no dynamic suggestions are available", () => {
    expect(
      mergeAgentSuggestions({
        dynamicSuggestions: [],
        staticSuggestions: [
          "Summarize my inbox",
          "Draft a reply",
          "Search my inbox",
          "Plan my day",
          "Find action items",
        ],
        includeStatic: true,
        max: 3,
      }),
    ).toEqual(["Summarize my inbox", "Draft a reply", "Search my inbox"]);
  });
});

describe("normalizeAgentDynamicSuggestionsConfig", () => {
  it("keeps dynamic suggestions enabled by default", () => {
    expect(normalizeAgentDynamicSuggestionsConfig()).toMatchObject({
      enabled: true,
      max: 3,
      includeStatic: true,
    });
  });

  it("supports disabling dynamic suggestions", () => {
    expect(normalizeAgentDynamicSuggestionsConfig(false)).toMatchObject({
      enabled: false,
      includeStatic: true,
    });
  });
});

function SuggestionsProbe() {
  const result = useAgentDynamicSuggestionsResult({
    staticSuggestions: ["Static prompt"],
  });
  return React.createElement("div", {
    "data-testid": "suggestions-probe",
    "data-loading": String(result.isLoading),
    "data-suggestions": (result.suggestions ?? []).join("|"),
  });
}

function ScopedSuggestionsProbe({ scope }: { scope: ChatThreadScope }) {
  const result = useAgentDynamicSuggestionsResult({
    dynamicSuggestions: {
      getSuggestions: ({ scope: currentScope }) =>
        currentScope?.contextVersion
          ? [`Current ${currentScope.contextVersion}`]
          : [],
    },
    scope,
  });
  return React.createElement("div", {
    "data-testid": "scoped-suggestions-probe",
    "data-suggestions": (result.suggestions ?? []).join("|"),
  });
}

type SuggestionsRender = {
  version: string | undefined;
  loading: boolean;
  suggestions: string;
};

const recordingSuggestionsConfig = {
  getSuggestions: ({ scope }: { scope?: ChatThreadScope | null }) =>
    scope?.contextVersion ? [`Current ${scope.contextVersion}`] : [],
};

function RecordingScopedSuggestionsProbe({
  scope,
  renders,
}: {
  scope: ChatThreadScope;
  renders: SuggestionsRender[];
}) {
  const result = useAgentDynamicSuggestionsResult({
    dynamicSuggestions: recordingSuggestionsConfig,
    scope,
  });
  renders.push({
    version: scope.contextVersion,
    loading: result.isLoading,
    suggestions: (result.suggestions ?? []).join("|"),
  });
  return null;
}

describe("useAgentDynamicSuggestionsResult", () => {
  let container: HTMLDivElement;
  let root: Root;
  let releaseFetches: () => void;
  let fetchGate: Promise<void>;

  beforeEach(() => {
    _resetChangeVersionStoreForTests();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    fetchGate = new Promise((resolve) => {
      releaseFetches = resolve;
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(() => fetchGate.then(() => new Response("", { status: 204 }))),
    );
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    releaseFetches();
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  function probe() {
    const node = container.querySelector("[data-testid='suggestions-probe']");
    if (!(node instanceof HTMLElement)) {
      throw new Error("suggestions probe did not render");
    }
    return node;
  }

  it("reports loading until the initial app-state suggestion read finishes", async () => {
    act(() => {
      root.render(React.createElement(SuggestionsProbe));
    });

    expect(probe().dataset.loading).toBe("true");
    expect(probe().dataset.suggestions).toBe("");

    await act(async () => {
      releaseFetches();
      await fetchGate;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(probe().dataset.loading).toBe("false");
    expect(probe().dataset.suggestions).toBe("Static prompt");
  });

  it("reloads for this tab's context keys, not for other app-state writes", async () => {
    let loading = true;
    function TabProbe() {
      loading = useAgentDynamicSuggestionsResult({
        browserTabId: "tab-1",
      }).isLoading;
      return null;
    }
    // A keyed write bumps both the source and its key, as the sync stream does.
    const write = (key: string, version: number) =>
      act(() => {
        bumpChangeVersion("app-state", version);
        bumpChangeVersion(`app-state:${key}`, version);
      });
    act(() => {
      root.render(React.createElement(TabProbe));
    });
    releaseFetches();
    await vi.waitFor(() => expect(loading).toBe(false));

    write("native-render-context:tab-1", 1);
    expect(loading).toBe(false);

    write("navigation:tab-1", 2);
    expect(loading).toBe(true);
    await vi.waitFor(() => expect(loading).toBe(false));
  });

  it("reloads on a timer only while no sync stream is connected", async () => {
    vi.useFakeTimers();
    const stream = {};
    try {
      reportStreamConnected(stream, true);
      act(() => {
        root.render(React.createElement(SuggestionsProbe));
      });
      releaseFetches();
      await act(() => vi.advanceTimersByTimeAsync(0));
      const reads = () => vi.mocked(fetch).mock.calls.length;
      const afterMount = reads();
      expect(afterMount).toBeGreaterThan(0);

      await act(() => vi.advanceTimersByTimeAsync(90_000));
      expect(reads()).toBe(afterMount);

      act(() => reportStreamConnected(stream, false));
      await act(() => vi.advanceTimersByTimeAsync(31_000));
      expect(reads()).toBeGreaterThan(afterMount);
    } finally {
      resetStreamConnectedForTests();
      act(() => root.unmount());
      root = createRoot(container);
      await vi.runAllTimersAsync();
      vi.useRealTimers();
    }
  });

  it("refreshes suggestions when scoped context changes", async () => {
    const scope = {
      type: "deck",
      id: "deck-1",
      contextVersion: "slide-1",
    } satisfies ChatThreadScope;
    act(() => {
      root.render(React.createElement(ScopedSuggestionsProbe, { scope }));
    });

    await act(async () => {
      releaseFetches();
      await fetchGate;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(
      container
        .querySelector("[data-testid='scoped-suggestions-probe']")
        ?.getAttribute("data-suggestions"),
    ).toBe("Current slide-1");

    act(() => {
      root.render(
        React.createElement(ScopedSuggestionsProbe, {
          scope: { ...scope, contextVersion: "slide-2" },
        }),
      );
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(
      container
        .querySelector("[data-testid='scoped-suggestions-probe']")
        ?.getAttribute("data-suggestions"),
    ).toBe("Current slide-2");
  });

  it("reports a scope change as loading until that scope's read finishes", async () => {
    const renders: SuggestionsRender[] = [];
    const scope = {
      type: "deck",
      id: "deck-1",
      contextVersion: "slide-1",
    } satisfies ChatThreadScope;
    act(() => {
      root.render(
        React.createElement(RecordingScopedSuggestionsProbe, {
          scope,
          renders,
        }),
      );
    });

    await act(async () => {
      releaseFetches();
      await fetchGate;
    });
    await vi.waitFor(() =>
      expect(renders[renders.length - 1]).toEqual({
        version: "slide-1",
        loading: false,
        suggestions: "Current slide-1",
      }),
    );

    renders.length = 0;
    act(() => {
      root.render(
        React.createElement(RecordingScopedSuggestionsProbe, {
          scope: { ...scope, contextVersion: "slide-2" },
          renders,
        }),
      );
    });

    await vi.waitFor(() =>
      expect(renders[renders.length - 1]).toEqual({
        version: "slide-2",
        loading: false,
        suggestions: "Current slide-2",
      }),
    );

    expect(renders[0]).toEqual({
      version: "slide-2",
      loading: true,
      suggestions: "Current slide-1",
    });
    expect(
      renders.filter(
        (render) => !render.loading && render.suggestions === "Current slide-1",
      ),
    ).toEqual([]);
  });
});
