// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { usePollLoop } from "@agent-native/core/client/use-poll-loop";
import {
  WRITE_FAILURE_EVENT,
  type WriteFailureDetail,
} from "@agent-native/core/client/write-failure";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createToolkitI18nCatalog } from "../i18n.js";
import { NotificationsBell } from "./NotificationsBell.js";

vi.mock("@agent-native/core/client/use-poll-loop", () => ({
  usePollLoop: vi.fn(),
}));

function withLocale(node: ReactNode, locale = "en-US") {
  return (
    <AgentNativeI18nProvider
      catalog={createToolkitI18nCatalog({ messages: {} })}
      initialLocale={locale}
      initialPreference={locale}
      persistPreference={false}
    >
      {node}
    </AgentNativeI18nProvider>
  );
}

const archived = () =>
  new Response(
    JSON.stringify({ id: "n-1", archivedAt: "2026-12-01T00:00:00.000Z" }),
    { status: 200, headers: { "content-type": "application/json" } },
  );

const ROW = {
  id: "n-1",
  owner: "user@example.com",
  severity: "critical",
  title: "Chat is failing",
  createdAt: "2026-09-19T00:00:00Z",
  readAt: null,
  deliveredChannels: ["inbox"],
};

describe("NotificationsBell", () => {
  let container: HTMLDivElement;
  let root: Root;

  async function openMenu(node: ReactNode) {
    await act(async () => root.render(node));
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(".an-notifications-bell__trigger")
        ?.click();
    });
  }

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => [
          {
            id: "n-1",
            owner: "user@example.com",
            severity: "critical",
            title: "Chat is failing",
            body: "First line\nFull command and stack trace",
            createdAt: "2026-09-19T00:00:00Z",
            readAt: null,
            deliveredChannels: ["inbox"],
          },
        ],
      })),
    );
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.mocked(usePollLoop).mockReset();
  });

  it("reveals the full stored body when a notification has no link", async () => {
    await act(async () =>
      root.render(withLocale(<NotificationsBell pollMs={0} />)),
    );
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(".an-notifications-bell__trigger")
        ?.click();
    });
    const row = [...document.body.querySelectorAll("button")].find((button) =>
      button.textContent?.includes("Chat is failing"),
    );
    expect(row?.getAttribute("aria-expanded")).toBe("false");
    expect(row?.querySelector(".line-clamp-2")).not.toBeNull();

    await act(async () => row?.click());
    expect(row?.getAttribute("aria-expanded")).toBe("true");
    expect(row?.querySelector(".line-clamp-2")).toBeNull();
    expect(row?.querySelector(".whitespace-pre-wrap")?.textContent).toBe(
      "First line\nFull command and stack trace",
    );
  });

  it("reports a dismiss the server rejected and keeps the notification", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
      init?.method === "POST"
        ? new Response(JSON.stringify({ error: "boom" }), {
            status: 500,
            headers: { "content-type": "application/json" },
          })
        : {
            ok: true,
            json: async () => [
              {
                id: "n-1",
                owner: "user@example.com",
                severity: "critical",
                title: "Chat is failing",
                createdAt: "2026-09-19T00:00:00Z",
                readAt: null,
                deliveredChannels: ["inbox"],
              },
            ],
          },
    );
    vi.stubGlobal("fetch", fetchMock);
    const failures: WriteFailureDetail[] = [];
    const onFailure = (event: Event) =>
      failures.push((event as CustomEvent<WriteFailureDetail>).detail);
    window.addEventListener(WRITE_FAILURE_EVENT, onFailure);

    await act(async () =>
      root.render(withLocale(<NotificationsBell pollMs={0} />)),
    );
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(".an-notifications-bell__trigger")
        ?.click();
    });
    await act(async () => {
      document.body
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Dismiss notification"]',
        )
        ?.click();
    });
    window.removeEventListener(WRITE_FAILURE_EVENT, onFailure);

    expect(failures).toHaveLength(1);
    expect((failures[0]?.error as { status?: number }).status).toBe(500);
    expect(document.body.textContent).toContain("Chat is failing");
  });

  it("archives a dismissed notification, removing it before the server answers", async () => {
    let answer: (() => void) | undefined;
    const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
      init?.method === "POST"
        ? new Promise<Response>((resolve) => {
            answer = () => resolve(archived());
          })
        : Promise.resolve({ ok: true, json: async () => [ROW] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await openMenu(withLocale(<NotificationsBell pollMs={0} />));
    await act(async () => {
      document.body
        .querySelector<HTMLButtonElement>(
          'button[aria-label="Dismiss notification"]',
        )
        ?.click();
    });
    expect(document.body.textContent).not.toContain("Chat is failing");
    await act(async () => answer?.());

    const writes = fetchMock.mock.calls.filter(
      ([, init]) => init?.method && init.method !== "GET",
    );
    expect(writes).toHaveLength(1);
    expect(String(writes[0]?.[0])).toMatch(
      /\/_agent-native\/actions\/archive-notification$/,
    );
    expect(JSON.parse(String(writes[0]?.[1]?.body))).toEqual({ id: "n-1" });
    expect(document.body.textContent).not.toContain("Chat is failing");
  });

  it("shows the menu's words in the reader's language", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => ({
        ok: true,
        json: async () =>
          String(url).endsWith("/count") ? { count: 1 } : [ROW],
      })),
    );

    await openMenu(withLocale(<NotificationsBell pollMs={0} />, "fr-FR"));

    await vi.waitFor(() => {
      expect(document.body.textContent).toContain("Critique");
    });
    expect(document.body.textContent).not.toContain("critical");
    expect(
      document.body.querySelector(
        'button[aria-label="Ignorer la notification"]',
      ),
    ).not.toBeNull();
  });

  it("pluralizes the unread count in the reader's language", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ count: 1 }) })),
    );
    vi.mocked(usePollLoop).mockImplementation((refresh) => {
      void refresh();
    });

    await act(async () =>
      root.render(withLocale(<NotificationsBell pollMs={1} />, "fr-FR")),
    );

    await vi.waitFor(() => {
      expect(
        container
          .querySelector(".an-notifications-bell__trigger")
          ?.getAttribute("aria-label"),
      ).toBe("Notifications, 1 non lue");
    });
  });

  it("labels the collapsed sidebar bell with a tooltip", async () => {
    await act(async () =>
      root.render(
        withLocale(
          <NotificationsBell pollMs={0} variant="sidebar" collapsed />,
        ),
      ),
    );
    const trigger = container.querySelector<HTMLButtonElement>(
      ".an-notifications-bell__trigger",
    );
    expect(trigger?.textContent).toBe("");

    await act(async () => {
      trigger?.focus();
    });
    await vi.waitFor(() => {
      expect(document.body.querySelector('[role="tooltip"]')?.textContent).toBe(
        "Notifications",
      );
    });
  });

  it("keeps the notification timestamp at full opacity so 10px text can meet 4.5:1", async () => {
    await act(async () =>
      root.render(withLocale(<NotificationsBell pollMs={0} />)),
    );
    await act(async () => {
      container
        .querySelector<HTMLButtonElement>(".an-notifications-bell__trigger")
        ?.click();
    });
    const stamp = [...document.body.querySelectorAll("span")].find(
      (span) =>
        /text-\[10px\]/.test(span.className) &&
        /text-muted-foreground/.test(span.className),
    );
    expect(stamp).toBeTruthy();
    expect(stamp?.className).not.toMatch(/text-muted-foreground\/\d+/);
  });
});
