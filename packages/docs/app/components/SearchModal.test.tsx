// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AssistantReadyProvider } from "../shell-ready";

const state = vi.hoisted(() => ({
  toggleThemeMock: vi.fn(),
  selectedEngine: "auto",
  providerStatus: "configured" as
    | "configured"
    | "missing"
    | "unknown"
    | "unavailable",
  modelOptions: [] as unknown[],
  providerEnabled: [] as boolean[],
}));

vi.mock("@agent-native/toolkit/app/chat", () => ({
  chatModelSelectionStorageKey: (namespace?: string | null) =>
    namespace
      ? `agent-native:chat-models:selection:${namespace}`
      : "agent-native:chat-models:selection",
  focusAgentChat: vi.fn(),
  useAgentEngineConfigured: (enabled: boolean) => {
    state.providerEnabled.push(enabled);
    return { state: enabled ? state.providerStatus : "configured" };
  },
  useChatModels: (options: unknown) => {
    state.modelOptions.push(options);
    return { selectedEngine: state.selectedEngine };
  },
}));
vi.mock("@agent-native/toolkit/app/chat/composer", () => ({
  isLocalRuntimeEngine: (engine: string) => engine === "ollama",
}));

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/client/i18n")>();
  return {
    ...actual,
    useLocale: () => ({ locale: "en-US" }),
    useT:
      () =>
      (key: string, values?: { query?: string; defaultValue?: string }) => {
        const messages: Partial<Record<string, string>> = {
          "header.askAssistant": "Ask AI",
          "search.browseAllDocs": "Browse all docs",
          "search.dialogLabel": "Search",
          "search.empty": "Search apps, mods, and docs",
          "search.loadError": "Search couldn't load. Try again.",
          "search.noResults": `No results found for "${values?.query ?? ""}"`,
          "search.placeholder": "Search…",
          "search.retry": "Try again",
          "search.toggleChatSidebar": "Toggle chat sidebar",
          "theme.dark": "dark",
          "theme.light": "light",
          "theme.toggle": "Toggle theme",
        };
        return messages[key] ?? values?.defaultValue ?? key;
      },
  };
});

vi.mock("@agent-native/toolkit/app/shared", () => ({
  submitToAgent: vi.fn(),
}));

vi.mock("./ThemeToggle", () => ({
  useDocsTheme: () => ({ theme: "light", toggleTheme: state.toggleThemeMock }),
}));

vi.mock("./docs-content", () => ({
  buildSearchIndexAsync: vi.fn(),
}));

import { submitToAgent } from "@agent-native/toolkit/app/shared";

import { buildSearchIndexAsync } from "./docs-content";
import { SearchModal } from "./SearchModal";

const buildSearchIndexAsyncMock = vi.mocked(buildSearchIndexAsync);

describe("SearchModal", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    HTMLElement.prototype.scrollIntoView = vi.fn();
    state.selectedEngine = "auto";
    state.providerStatus = "configured";
    state.modelOptions = [];
    state.providerEnabled = [];
  });

  afterEach(() => {
    cleanup();
    consoleError.mockRestore();
    vi.clearAllMocks();
  });

  it("shows a retry state and can recover from a failed index load", async () => {
    buildSearchIndexAsyncMock
      .mockRejectedValueOnce(new Error("document chunk unavailable"))
      .mockResolvedValueOnce([
        {
          page: "Actions",
          path: "/docs/actions",
          section: "Actions",
          sectionId: "",
          text: "Actions are the single source of truth.",
          keywords: "actions",
        },
      ]);

    render(
      <MemoryRouter>
        <SearchModal open onClose={vi.fn()} />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "actions" },
    });
    expect(
      await screen.findByText("Search couldn't load. Try again."),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => {
      expect(buildSearchIndexAsyncMock).toHaveBeenCalledTimes(2);
    });
    expect((await screen.findAllByText("Actions")).length).toBeGreaterThan(0);
  });

  it("places theme and chat sidebar actions below the empty state", async () => {
    buildSearchIndexAsyncMock.mockResolvedValue([]);
    const toggleSidebar = vi.fn();
    window.addEventListener("agent-panel:toggle", toggleSidebar);

    try {
      render(
        <MemoryRouter>
          <SearchModal open onClose={vi.fn()} />
        </MemoryRouter>,
      );

      const emptyState = screen.getByText("Search apps, mods, and docs");
      const themeAction = screen.getByRole("button", {
        name: "Toggle theme",
      });
      const sidebarAction = screen.getByRole("button", {
        name: "Toggle chat sidebar",
      });

      expect(
        emptyState.compareDocumentPosition(themeAction) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        themeAction.compareDocumentPosition(sidebarAction) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();

      fireEvent.click(themeAction);
      fireEvent.click(sidebarAction);

      expect(state.toggleThemeMock).toHaveBeenCalledTimes(1);
      expect(toggleSidebar).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener("agent-panel:toggle", toggleSidebar);
    }
  });

  it("finds apps and mods before the documentation index resolves", () => {
    buildSearchIndexAsyncMock.mockReturnValue(new Promise(() => {}));
    render(
      <MemoryRouter initialEntries={["/apps/"]}>
        <SearchModal open onClose={vi.fn()} />
      </MemoryRouter>,
    );

    const search = screen.getByRole("textbox", { name: "Search" });
    fireEvent.change(search, { target: { value: "T3 Code" } });
    expect(
      screen.getByRole("link", { name: /T3 Code/ }).getAttribute("href"),
    ).toBe("/apps/store/t3/");

    for (const term of ["compact", "thread compaction"]) {
      fireEvent.change(search, { target: { value: term } });
      expect(
        screen
          .getByRole("link", { name: /Thread Compaction Mode/ })
          .getAttribute("href"),
      ).toBe("/apps/mods/thread-compaction/");
    }

    fireEvent.change(search, { target: { value: "Simple Sidebar" } });
    expect(
      screen.getByRole("link", { name: /Simple Sidebar/ }).getAttribute("href"),
    ).toBe("/apps/mods/simple-sidebar/");

    fireEvent.change(search, { target: { value: "Classic UI" } });
    expect(
      screen.getByRole("link", { name: /Classic UI/ }).getAttribute("href"),
    ).toBe("/apps/mods/figcraft-classic-tools/");
  });

  it("uses the docs chat selection to allow a configured local model", async () => {
    buildSearchIndexAsyncMock.mockResolvedValue([]);
    state.selectedEngine = "ollama";
    state.providerStatus = "missing";
    const onClose = vi.fn();

    render(
      <MemoryRouter>
        <SearchModal open onClose={onClose} />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "How do I configure chat?" },
    });
    const askButton = screen.getByRole("button", {
      name: /Ask AI/,
    });

    expect((askButton as HTMLButtonElement).disabled).toBe(false);
    expect(state.modelOptions).toContainEqual({
      enabled: false,
      storageKey: "agent-native:chat-models:selection:docs",
    });
    expect(state.providerEnabled).toContain(false);

    fireEvent.click(askButton);

    await waitFor(() =>
      expect(vi.mocked(submitToAgent)).toHaveBeenCalledWith(
        "How do I configure chat?",
      ),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps search available while an AI provider is missing", async () => {
    buildSearchIndexAsyncMock.mockResolvedValue([]);
    state.providerStatus = "missing";

    render(
      <MemoryRouter>
        <SearchModal open onClose={vi.fn()} />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "unmatched-search-zzzzz" },
    });
    expect(
      screen.queryByRole("button", { name: /Ask AI|Connect AI/ }),
    ).toBeNull();
    expect(await screen.findByText(/No results found/)).toBeTruthy();
  });

  it("keeps a first question pending beyond the submit buffer lifetime", async () => {
    buildSearchIndexAsyncMock.mockResolvedValue([]);
    let ready!: () => void;
    const pending = new Promise<void>((resolve) => {
      ready = resolve;
    });
    const onClose = vi.fn();
    const clock = vi.spyOn(Date, "now").mockReturnValue(0);
    render(
      <MemoryRouter>
        <AssistantReadyProvider value={() => pending}>
          <SearchModal open onClose={onClose} />
        </AssistantReadyProvider>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Keep this question" },
    });
    const askButton = screen.getByRole("button", { name: /Ask AI/ });
    fireEvent.click(askButton);
    clock.mockReturnValue(9_000);
    expect(submitToAgent).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect((askButton as HTMLButtonElement).disabled).toBe(true);
    ready();
    await waitFor(() =>
      expect(submitToAgent).toHaveBeenCalledWith("Keep this question"),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    clock.mockRestore();
  });

  it("cancels a pending question when its query changes", async () => {
    buildSearchIndexAsyncMock.mockResolvedValue([]);
    let ready!: () => void;
    const pending = new Promise<void>((resolve) => {
      ready = resolve;
    });
    const onClose = vi.fn();
    render(
      <MemoryRouter>
        <AssistantReadyProvider value={() => pending}>
          <SearchModal open onClose={onClose} />
        </AssistantReadyProvider>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Earlier question" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Ask AI/ }));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Revised question" },
    });
    await act(async () => ready());
    expect(submitToAgent).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Ask AI/ }));
    await waitFor(() =>
      expect(submitToAgent).toHaveBeenCalledWith("Revised question"),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("leaves a reopened search alone when an earlier request finishes loading", async () => {
    buildSearchIndexAsyncMock.mockResolvedValue([]);
    let ready!: () => void;
    const pending = new Promise<void>((resolve) => {
      ready = resolve;
    });
    const onClose = vi.fn();
    const modal = (open: boolean) => (
      <MemoryRouter>
        <AssistantReadyProvider value={() => pending}>
          <SearchModal open={open} onClose={onClose} />
        </AssistantReadyProvider>
      </MemoryRouter>
    );
    const { rerender } = render(modal(true));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Earlier question" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Ask AI/ }));
    rerender(modal(false));
    rerender(modal(true));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "New search" },
    });
    await act(async () => ready());
    expect(submitToAgent).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe(
      "New search",
    );
    expect(
      (screen.getByRole("button", { name: /Ask AI/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });
});
