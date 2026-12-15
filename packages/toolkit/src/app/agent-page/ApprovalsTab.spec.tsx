// @vitest-environment happy-dom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  callAction: vi.fn(),
  listActions: vi.fn(),
  queryOptions: [] as unknown[],
}));

vi.mock("@agent-native/core/client/hooks", async () => {
  const { useQuery } = await import("@tanstack/react-query");
  return {
    callAction: mocks.callAction,
    useActionQuery: (name: string, params: unknown, options?: unknown) => {
      mocks.queryOptions.push(options);
      return useQuery({
        queryKey: ["action", name, params],
        queryFn: () => mocks.listActions(),
      });
    },
  };
});

vi.mock("@agent-native/core/client/api-path", () => ({
  agentNativePath: (path: string) => path,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT:
    () =>
    (key: string, options?: Record<string, string | undefined>): string => {
      let result = key;
      for (const [name, value] of Object.entries(options ?? {})) {
        result = `${result} ${name}=${value}`;
      }
      return result;
    },
}));

import {
  ApprovalsTab,
  type ApprovalActionList,
  type ApprovalActionRow,
} from "./ApprovalsTab.js";

interface Server {
  noApprovals: boolean;
  choices: Record<string, ApprovalActionRow["choice"]>;
  settings: Record<string, unknown>;
  capabilities: Record<string, unknown> | null;
  puts: Array<{ key: string; body: unknown }>;
}

const ROW_CHANGES_CAPABILITY = "x-agent-native-ask-before-row-changes";
const ASK_BEFORE = "agentChat.approvalsTab.askBeforeRowChanges";
const ASK_BEFORE_DESCRIPTION =
  "agentChat.approvalsTab.askBeforeRowChangesDescription";
const ASK_BEFORE_OVERRIDDEN =
  "agentChat.approvalsTab.askBeforeRowChangesOverridden";

const rows: Omit<ApprovalActionRow, "choice">[] = [
  {
    toolName: "delete-account",
    title: "Delete account",
    description: "Delete the account.",
    asks: "always",
    locked: true,
  },
  {
    toolName: "save-note",
    title: "Save note",
    description: "Save a note.",
    asks: "some-calls",
    locked: true,
  },
  {
    toolName: "send-email",
    title: "Send email",
    description: "Send an email.",
    asks: "always",
    locked: false,
  },
  {
    toolName: "update-page",
    title: "Update page",
    description: "Update a page.",
    asks: "some-calls",
    locked: false,
  },
];

function required<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`No ${what}`);
  return value;
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("ApprovalsTab", () => {
  let container: HTMLDivElement;
  let root: Root;
  let server: Server;

  const snapshot = (): ApprovalActionList => ({
    noApprovals: server.noApprovals,
    actions: rows.map((row) => ({
      ...row,
      choice: server.choices[row.toolName] ?? "ask",
    })),
  });

  async function serve(
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> {
    const path = String(input);
    if (path.endsWith("/_agent-native/agent-chat/capabilities")) {
      return server.capabilities === null
        ? new Response("{}", { status: 500 })
        : Response.json(server.capabilities);
    }
    const key = path.split("/_agent-native/settings/")[1] ?? "";
    if (init?.method === "PUT") {
      const body = JSON.parse(String(init.body)) as { enabled: boolean };
      server.puts.push({ key, body });
      if (key === "no-approvals") server.noApprovals = body.enabled;
      else server.settings[key] = body;
      return Response.json(body);
    }
    const value = server.settings[key];
    return value === undefined
      ? new Response("{}", { status: 404 })
      : Response.json(value);
  }

  const row = (toolName: string) =>
    required(
      container.querySelector<HTMLElement>(`#approval-${toolName}`),
      `row for ${toolName}`,
    );
  const askSwitch = (toolName: string) =>
    required(
      row(toolName).querySelector<HTMLButtonElement>('[role="switch"]'),
      `switch for ${toolName}`,
    );
  const noApprovalsSwitch = () =>
    required(
      container.querySelector<HTMLButtonElement>(
        '#no-approvals [role="switch"]',
      ),
      "No approvals switch",
    );
  const checked = (toolName: string) =>
    askSwitch(toolName).getAttribute("aria-checked");

  const newClient = () =>
    new QueryClient({ defaultOptions: { queries: { retry: false } } });

  async function render(
    ready: () => void = () => {
      expect(noApprovalsSwitch().disabled).toBe(false);
      row("update-page");
    },
    client: QueryClient = newClient(),
  ) {
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <ApprovalsTab />
        </QueryClientProvider>,
      );
    });
    await vi.waitFor(ready);
  }

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    server = {
      noApprovals: false,
      choices: { "update-page": "dont-ask" },
      settings: {},
      capabilities: { [ROW_CHANGES_CAPABILITY]: true },
      puts: [],
    };
    vi.stubGlobal("fetch", vi.fn(serve));
    mocks.queryOptions.length = 0;
    mocks.callAction.mockReset();
    mocks.callAction.mockImplementation(
      async (_name: string, args: { toolName: string; enabled: boolean }) => {
        server.choices[args.toolName] = args.enabled ? "dont-ask" : "ask";
        return { ok: true };
      },
    );
    mocks.listActions.mockReset();
    mocks.listActions.mockImplementation(async () => snapshot());
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("reads the list as the page's own UI", async () => {
    await render();

    expect(mocks.queryOptions).toContainEqual({ uiOnly: true });
  });

  it("lists each action with its plain name, what it does, and whether it asks", async () => {
    await render();

    expect(row("send-email").textContent).toContain("Send email");
    expect(row("send-email").textContent).toContain("Send an email.");
    expect(checked("send-email")).toBe("true");
    expect(askSwitch("send-email").getAttribute("aria-label")).toBe(
      "agentChat.approvals.askLabel action=Send email",
    );
    expect(checked("update-page")).toBe("false");
    expect(row("update-page").textContent).toContain(
      "agentChat.approvals.dontAsk",
    );
    expect(row("update-page").textContent).toContain(
      "agentChat.approvals.someCalls",
    );
  });

  it("shows a locked action as asking, with the reason, and won't flip it", async () => {
    await render();

    expect(row("delete-account").textContent).toContain(
      "agentChat.approvals.locked",
    );
    expect(row("delete-account").textContent).toContain(
      "agentChat.approvals.lockedReason",
    );
    expect(checked("delete-account")).toBe("true");
    expect(askSwitch("delete-account").disabled).toBe(true);
    expect(row("save-note").textContent).toContain(
      "agentChat.approvals.locked",
    );
    expect(row("save-note").textContent).toContain(
      "agentChat.approvals.someCalls",
    );
  });

  it("saves Don't ask and undoes it from the same row", async () => {
    await render();

    await act(async () => askSwitch("send-email").click());
    await vi.waitFor(() => {
      expect(checked("send-email")).toBe("false");
      expect(askSwitch("send-email").disabled).toBe(false);
    });
    expect(mocks.callAction).toHaveBeenLastCalledWith(
      "set-tool-approval-policy",
      { toolName: "send-email", enabled: true },
    );

    await act(async () => askSwitch("send-email").click());
    await vi.waitFor(() => {
      expect(checked("send-email")).toBe("true");
      expect(askSwitch("send-email").disabled).toBe(false);
    });
    expect(mocks.callAction).toHaveBeenLastCalledWith(
      "set-tool-approval-policy",
      { toolName: "send-email", enabled: false },
    );
    expect(server.choices["send-email"]).toBe("ask");
  });

  it("holds a row's switch while its choice saves, showing the new choice", async () => {
    const pending = deferred();
    mocks.callAction.mockImplementation(async () => pending.promise);
    await render();

    await act(async () => askSwitch("send-email").click());
    await vi.waitFor(() => {
      expect(askSwitch("send-email").disabled).toBe(true);
      expect(checked("send-email")).toBe("false");
    });
    expect(askSwitch("update-page").disabled).toBe(false);

    await act(async () => pending.resolve());
    await vi.waitFor(() =>
      expect(askSwitch("send-email").disabled).toBe(false),
    );
  });

  it("puts the switch back and says so when a choice can't be saved", async () => {
    mocks.callAction.mockRejectedValue(new Error("offline"));
    await render();

    await act(async () => askSwitch("update-page").click());
    await vi.waitFor(() =>
      expect(
        row("update-page").querySelector('[role="alert"]')?.textContent,
      ).toBe("agentChat.approvals.saveError"),
    );
    expect(checked("update-page")).toBe("false");
    expect(mocks.callAction).toHaveBeenCalledWith("set-tool-approval-policy", {
      toolName: "update-page",
      enabled: false,
    });
  });

  it("covers every unlocked action while No approvals is on, and leaves locked ones asking", async () => {
    server.noApprovals = true;
    await render(() => expect(askSwitch("send-email").disabled).toBe(true));

    expect(noApprovalsSwitch().getAttribute("aria-checked")).toBe("true");
    expect(checked("send-email")).toBe("false");
    expect(row("send-email").textContent).toContain(
      "agentChat.approvals.coveredByNoApprovals",
    );
    expect(checked("delete-account")).toBe("true");
    expect(row("delete-account").textContent).not.toContain(
      "agentChat.approvals.coveredByNoApprovals",
    );
    expect(container.textContent).toContain(
      "agentChat.approvals.noApprovalsDescription",
    );
  });

  it("turns No approvals on and off with the rows in step", async () => {
    await render();

    await act(async () => noApprovalsSwitch().click());
    await vi.waitFor(() => {
      expect(noApprovalsSwitch().getAttribute("aria-checked")).toBe("true");
      expect(noApprovalsSwitch().disabled).toBe(false);
    });
    expect(server.noApprovals).toBe(true);
    expect(checked("send-email")).toBe("false");
    expect(askSwitch("send-email").disabled).toBe(true);
    expect(checked("delete-account")).toBe("true");

    await act(async () => noApprovalsSwitch().click());
    await vi.waitFor(() => {
      expect(noApprovalsSwitch().getAttribute("aria-checked")).toBe("false");
      expect(noApprovalsSwitch().disabled).toBe(false);
    });
    expect(server.noApprovals).toBe(false);
    expect(checked("send-email")).toBe("true");
    expect(checked("update-page")).toBe("false");
  });

  it("puts No approvals back and says so when it can't be saved", async () => {
    vi.mocked(fetch).mockImplementation(async (input, init) =>
      init?.method === "PUT"
        ? new Response(null, { status: 500 })
        : serve(input, init),
    );
    await render();

    await act(async () => noApprovalsSwitch().click());
    await vi.waitFor(() =>
      expect(
        container.querySelector('#no-approvals [role="alert"]')?.textContent,
      ).toBe("agentChat.approvals.saveError"),
    );
    expect(noApprovalsSwitch().getAttribute("aria-checked")).toBe("false");
    expect(server.noApprovals).toBe(false);
  });

  it("keeps No approvals held after leaving the page mid-save", async () => {
    const pending = deferred();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (init?.method === "PUT") await pending.promise;
      return serve(input, init);
    });
    const client = newClient();
    await render(undefined, client);

    await act(async () => noApprovalsSwitch().click());
    await vi.waitFor(() => expect(noApprovalsSwitch().disabled).toBe(true));
    act(() => root.unmount());
    root = createRoot(container);
    await render(() => row("update-page"), client);
    expect(noApprovalsSwitch().disabled).toBe(true);
    expect(askSwitch("send-email").disabled).toBe(true);

    await act(async () => pending.resolve());
    await vi.waitFor(() => {
      expect(noApprovalsSwitch().disabled).toBe(false);
      expect(noApprovalsSwitch().getAttribute("aria-checked")).toBe("true");
    });
    expect(server.noApprovals).toBe(true);
  });

  it("waits for the list before No approvals can change", async () => {
    const pending = deferred();
    mocks.listActions.mockImplementation(async () => {
      await pending.promise;
      return snapshot();
    });
    await render(() => noApprovalsSwitch());

    expect(noApprovalsSwitch().disabled).toBe(true);
    await act(async () => pending.resolve());
    await vi.waitFor(() => expect(noApprovalsSwitch().disabled).toBe(false));
  });

  it("offers a retry when the list can't load", async () => {
    mocks.listActions.mockRejectedValue(new Error("down"));
    await render(() =>
      expect(container.textContent).toContain("agentChat.approvals.loadError"),
    );

    mocks.listActions.mockImplementation(async () => snapshot());
    const retry = required(
      [...container.querySelectorAll("button")].find(
        (button) => button.textContent === "agentChat.approvals.retry",
      ),
      "Retry button",
    );
    await act(async () => retry.click());
    await vi.waitFor(() => row("send-email"));
  });
  describe("Ask before row changes", () => {
    const askBefore = () =>
      required(
        container.querySelector<HTMLButtonElement>(
          `[role="switch"][aria-label="${ASK_BEFORE}"]`,
        ),
        "Ask before row changes switch",
      );
    const hasAskBefore = () =>
      container.querySelector(`[role="switch"][aria-label="${ASK_BEFORE}"]`) !==
      null;
    const askBeforeDescription = () =>
      document.getElementById(
        askBefore().getAttribute("aria-describedby") ?? "",
      )?.textContent;
    const loaded = () => {
      expect(noApprovalsSwitch().disabled).toBe(false);
      expect(askBefore().disabled).toBe(false);
    };
    const settle = () =>
      act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    it("shows the switch off by default, described and focusable", async () => {
      await render(loaded);

      expect(askBefore().getAttribute("aria-checked")).toBe("false");
      expect(askBeforeDescription()).toBe(ASK_BEFORE_DESCRIPTION);
      expect(container.textContent).not.toContain(ASK_BEFORE_OVERRIDDEN);

      askBefore().focus();
      expect(document.activeElement).toBe(askBefore());
    });

    it("saves the switch under its own setting", async () => {
      await render(loaded);

      await act(async () => askBefore().click());
      await vi.waitFor(() =>
        expect(askBefore().getAttribute("aria-checked")).toBe("true"),
      );
      expect(server.puts).toEqual([
        { key: "ask-before-reversible-writes", body: { enabled: true } },
      ]);
      expect(noApprovalsSwitch().getAttribute("aria-checked")).toBe("false");
    });

    it("disables the switch with a note while No approvals is on", async () => {
      server.noApprovals = true;
      server.settings["ask-before-reversible-writes"] = { enabled: true };
      await render(() => {
        expect(noApprovalsSwitch().disabled).toBe(false);
        expect(askBefore().getAttribute("aria-checked")).toBe("true");
      });

      expect(askBefore().disabled).toBe(true);
      expect(askBeforeDescription()).toBe(
        `${ASK_BEFORE_DESCRIPTION}${ASK_BEFORE_OVERRIDDEN}`,
      );

      await act(async () => noApprovalsSwitch().click());
      await vi.waitFor(() => {
        expect(noApprovalsSwitch().getAttribute("aria-checked")).toBe("false");
        expect(askBefore().disabled).toBe(false);
      });
      expect(server.puts).toEqual([
        { key: "no-approvals", body: { enabled: false } },
      ]);
      expect(container.textContent).not.toContain(ASK_BEFORE_OVERRIDDEN);
    });

    it("puts the switch back and marks it invalid when it can't be saved", async () => {
      vi.mocked(fetch).mockImplementation(async (input, init) =>
        init?.method === "PUT"
          ? new Response("{}", { status: 500 })
          : serve(input, init),
      );
      await render(loaded);

      await act(async () => askBefore().click());
      await vi.waitFor(() =>
        expect(askBefore().getAttribute("aria-invalid")).toBe("true"),
      );
      expect(askBefore().getAttribute("aria-checked")).toBe("false");
    });

    it("marks a stored value it can't read as invalid instead of showing it as off", async () => {
      server.settings["ask-before-reversible-writes"] = { enabled: "yes" };
      await render(() =>
        expect(askBefore().getAttribute("aria-invalid")).toBe("true"),
      );

      expect(noApprovalsSwitch().getAttribute("aria-invalid")).not.toBe("true");
    });

    it("hides the switch in an app whose actions don't use it", async () => {
      server.capabilities = { "x-agent-native-submission-deadlines": true };
      await render();
      await settle();

      expect(hasAskBefore()).toBe(false);
      expect(container.textContent).not.toContain(ASK_BEFORE_DESCRIPTION);
    });

    it("hides the switch when the app's capabilities can't be read", async () => {
      server.capabilities = null;
      await render();
      await settle();

      expect(hasAskBefore()).toBe(false);
    });

    it("still shows the switch while it is on, so it can be turned off", async () => {
      server.capabilities = { "x-agent-native-submission-deadlines": true };
      server.settings["ask-before-reversible-writes"] = { enabled: true };
      await render(() =>
        expect(askBefore().getAttribute("aria-checked")).toBe("true"),
      );

      await act(async () => askBefore().click());
      await vi.waitFor(() =>
        expect(server.puts).toEqual([
          { key: "ask-before-reversible-writes", body: { enabled: false } },
        ]),
      );
    });
  });
});
