// @vitest-environment happy-dom

import { act } from "react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { agentContextMessagesByLocale } from "@/agent-context-messages";
import { renderUi } from "@/test-utils/render-ui";

import { AgentContextLine } from "./AgentContextLine";

const state = vi.hoisted(() => ({
  thread: {
    runs: {} as Record<string, unknown>,
    queuedMessages: [] as unknown[],
    messages: [] as unknown[],
  },
  listeners: new Set<() => void>(),
  leftOut: [] as string[],
  listRead: null as Promise<{ items: string[] }> | null,
  page: {} as Record<string, unknown>,
  mutate: vi.fn(),
  mutationOptions: {} as {
    onSuccess?: (saved: unknown, change: unknown) => unknown;
  },
}));

function updateThread(patch: Partial<typeof state.thread>) {
  state.thread = { ...state.thread, ...patch };
  act(() => state.listeners.forEach((listener) => listener()));
}

vi.mock("@agent-native/toolkit/app/agentkit/react", async () => {
  const { useSyncExternalStore } = await import("react");
  const subscribe = (listener: () => void) => {
    state.listeners.add(listener);
    return () => state.listeners.delete(listener);
  };
  return {
    useAgentKit: () => ({ threadId: "chat-1" }),
    useAgentKitSelector: <T,>(
      selector: (snapshot: {
        threads: Record<string, typeof state.thread>;
      }) => T,
    ) =>
      useSyncExternalStore(subscribe, () =>
        selector({ threads: { "chat-1": state.thread } }),
      ),
  };
});

vi.mock("@agent-native/core/client/hooks", async () => {
  const { useQuery } = await import("@tanstack/react-query");
  return {
    useActionQuery: (name: string, params: unknown) => {
      const leaveOutList = useQuery({
        queryKey: ["action", name, params],
        queryFn: async () => state.listRead ?? { items: state.leftOut },
        initialData: { items: state.leftOut },
        staleTime: Infinity,
        enabled: name === "context-leave-out-list",
      });
      if (name === "context-leave-out-list") return leaveOutList;
      return {
        data: {
          sections: [
            {
              provenance: "personal",
              tokenCount: 40,
              sourceRef: { scope: "personal", path: "AGENTS.md" },
              preview: "",
            },
            {
              provenance: "memory",
              tokenCount: 40,
              sourceRef: { scope: "personal", path: "memory/MEMORY.md" },
              preview: "Likes short posts.",
            },
          ],
        },
        refetch: vi.fn(),
      };
    },
    useActionMutation: (
      _name: string,
      options: typeof state.mutationOptions,
    ) => {
      state.mutationOptions = options;
      return { mutate: state.mutate, isPending: false };
    },
  };
});

vi.mock("@agent-native/core/client/org", () => ({
  useOrg: () => ({ data: { orgName: "Pinecone Planner" } }),
}));

vi.mock("@/hooks/use-documents", () => ({
  useDocument: () => ({ data: state.page }),
}));

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string, options?: Record<string, unknown>) => {
    const messages = new Map(
      Object.entries(agentContextMessagesByLocale["en-US"]),
    );
    const name = key.replace("agentContext.", "");
    const plural =
      typeof options?.count === "number"
        ? `${name}_${options.count === 1 ? "one" : "other"}`
        : name;
    const text = messages.get(plural) ?? messages.get(name) ?? key;
    return text.replace(/\{\{(\w+)\}\}/g, (_, field: string) =>
      String(options?.[field] ?? ""),
    );
  },
}));

const blogPost = {
  title: "Launch day",
  content: "We ship on Monday.",
  contextPath: [{ id: "blog", kind: "page", title: "Blog", description: "" }],
};

function found<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`No ${what}`);
  return value;
}

function renderLine() {
  const { container } = renderUi(
    <MemoryRouter initialEntries={["/page/post-1"]}>
      <div className="agentkit-composer">
        <AgentContextLine documentId="post-1" />
        <textarea aria-label="Message" />
      </div>
    </MemoryRouter>,
  );
  const toggle = () =>
    found(
      container.querySelector<HTMLButtonElement>(
        "[data-agent-context-line] > button",
      ),
      "line",
    );
  const button = (label: string) =>
    Array.from(container.querySelectorAll("button")).find(
      (candidate) =>
        candidate.textContent === label ||
        candidate.getAttribute("aria-label") === label,
    );
  const buttonNamed = (label: string) => found(button(label), label);
  const isOpen = () => toggle().getAttribute("aria-expanded") === "true";
  const open = () => {
    if (!isOpen()) act(() => toggle().click());
  };
  return { container, toggle, button, buttonNamed, isOpen, open };
}

function pressEscape(target: Element) {
  const event = new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

function listRow(container: HTMLElement, name: string) {
  return found(
    Array.from(container.querySelectorAll("li")).find((row) =>
      row.textContent.startsWith(name),
    ),
    `${name} line`,
  );
}

beforeEach(() => {
  state.thread = { runs: { "run-1": {} }, queuedMessages: [], messages: [] };
  state.leftOut = [];
  state.listRead = null;
  state.page = blogPost;
  state.mutate.mockReset();
  state.mutationOptions = {};
});

describe("AgentContextLine", () => {
  it("leaves a line out of this chat once it’s saved, and shows it struck out with Restore", async () => {
    const line = renderLine();
    line.open();
    expect(line.button("Leave Launch day out of this chat")).toBeUndefined();
    expect(
      line.button("Leave Pinecone Planner out of this chat"),
    ).toBeUndefined();
    act(() => line.buttonNamed("Leave Your memory out of this chat").click());
    const change = { threadId: "chat-1", item: "memory", leftOut: true };
    expect(state.mutate).toHaveBeenCalledWith(change);
    expect(line.button("Put Your memory back in this chat")).toBeUndefined();

    const saved = (items: string[], threadId = "chat-1") =>
      act(async () => {
        await state.mutationOptions.onSuccess?.(
          { items },
          { ...change, threadId },
        );
      });
    await saved(["personal-instructions"], "chat-2");
    expect(line.button("Put Your memory back in this chat")).toBeUndefined();
    await saved(["memory"]);
    act(() => line.toggle().click());
    expect(line.toggle().textContent).toContain("+ 3 more");
    expect(line.toggle().textContent).toContain("· 1 left out");
    line.open();
    const memory = line.buttonNamed("Put Your memory back in this chat");
    expect(memory.textContent).toBe("Restore");
    expect(memory.parentElement?.textContent).toContain(
      "left out of this chat",
    );
    act(() => memory.click());
    expect(state.mutate).toHaveBeenLastCalledWith({
      threadId: "chat-1",
      item: "memory",
      leftOut: false,
    });
  });

  it("keeps a saved Leave out when a list read from before it answers late", async () => {
    let answerRead = (_list: { items: string[] }) => {};
    state.listRead = new Promise((resolve) => {
      answerRead = resolve;
    });
    const line = renderLine();
    line.open();
    act(() => line.buttonNamed("Leave Your memory out of this chat").click());
    const change = { threadId: "chat-1", item: "memory", leftOut: true };
    await act(async () => {
      await state.mutationOptions.onSuccess?.({ items: ["memory"] }, change);
      // fixed-sleep-ok: React Query hands each result to React on a zero-delay timer, and nothing else marks that moment
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(line.button("Put Your memory back in this chat")).toBeDefined();
    await act(async () => {
      answerRead({ items: [] });
      // fixed-sleep-ok: a dropped late read leaves no signal, so this waits as long as a read that lands would take
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(
      line.buttonNamed("Put Your memory back in this chat").textContent,
    ).toBe("Restore");
  });

  it("warns before sending when the page it’s in isn’t shared, and locks that line", () => {
    state.page = { ...blogPost, contextPath: [], parentNotShared: true };
    const line = renderLine();
    expect(line.toggle().textContent).toContain("· its pages not read");
    line.open();
    const lockedRow = found(
      Array.from(line.container.querySelectorAll("li")).find((row) =>
        row.textContent.startsWith("Pages it’s in"),
      ),
      "locked line",
    );
    expect(lockedRow.textContent).toContain(
      "not read: one isn’t shared with you",
    );
    expect(lockedRow.querySelectorAll("button")).toHaveLength(1);
    expect(line.container.textContent).not.toContain("Blog");
  });

  it("lists the titles of your pages with no Leave out", () => {
    const line = renderLine();
    line.open();
    const row = listRow(line.container, "Your pages");
    expect(row.textContent).toContain("titles only");
    expect(row.querySelectorAll("button")).toHaveLength(1);
    act(() => found(row.querySelector("button"), "Your pages").click());
    const opened = listRow(line.container, "Your pages").textContent;
    expect(opened).toContain(
      "The titles of the pages you can open, as in your sidebar",
    );
    expect(opened).not.toContain("The pages it’s in are left out of it too.");
  });

  it("says the pages it’s in are out of your pages’ titles once this chat left them out", () => {
    state.leftOut = ["pages-above"];
    const line = renderLine();
    expect(line.toggle().textContent).toContain("+ 3 more");
    expect(line.toggle().textContent).toContain("· 1 left out");
    line.open();
    const row = listRow(line.container, "Your pages");
    act(() => found(row.querySelector("button"), "Your pages").click());
    expect(listRow(line.container, "Your pages").textContent).toContain(
      "The pages it’s in are left out of it too.",
    );
  });

  it("folds when a send starts a run, and stays open when it fails", () => {
    const line = renderLine();
    line.open();
    updateThread({
      messages: [{ id: "message-1", role: "user", status: "error" }],
    });
    expect(line.isOpen()).toBe(true);

    updateThread({ runs: { ...state.thread.runs, "run-2": {} } });
    expect(line.isOpen()).toBe(false);

    line.open();
    updateThread({ queuedMessages: [{ id: "message-3" }] });
    expect(line.isOpen()).toBe(true);
    updateThread({ queuedMessages: [] });
    expect(line.isOpen()).toBe(true);
    updateThread({
      queuedMessages: [{ id: "message-4" }],
    });
    updateThread({
      runs: { ...state.thread.runs, "run-4": {} },
      queuedMessages: [],
    });
    expect(line.isOpen()).toBe(false);
  });

  it("folds the list on Escape in the message box before the panel sees it", () => {
    const panelEscape = vi.fn();
    document.addEventListener("keydown", panelEscape, true);
    try {
      const line = renderLine();
      const editor = found(line.container.querySelector("textarea"), "editor");
      line.open();
      editor.focus();

      const first = pressEscape(editor);
      expect(line.isOpen()).toBe(false);
      expect(first.defaultPrevented).toBe(true);
      expect(panelEscape).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(editor);

      pressEscape(editor);
      expect(panelEscape).toHaveBeenCalledTimes(1);
    } finally {
      document.removeEventListener("keydown", panelEscape, true);
    }
  });

  it("puts focus back on the line when Escape comes from the list", () => {
    const line = renderLine();
    line.open();
    const memory = line.buttonNamed("Leave Your memory out of this chat");
    memory.focus();
    pressEscape(memory);
    expect(line.isOpen()).toBe(false);
    expect(document.activeElement).toBe(line.toggle());
  });
});
