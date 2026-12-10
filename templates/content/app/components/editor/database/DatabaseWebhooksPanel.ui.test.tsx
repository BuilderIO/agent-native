// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { i18nCatalog } from "@/i18n";
import { click, renderUi, typeInto } from "@/test-utils/render-ui";

import {
  DatabaseWebhooksPanel,
  type DatabaseWebhook,
} from "./DatabaseWebhooksPanel";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));

const SECRET = "test-signing-secret-shown-once";

const existing: DatabaseWebhook = {
  id: "wh-1",
  url: "https://hooks.example.com/rows",
  events: ["row.created", "source.synced"],
  description: null,
  createdBy: "owner@example.com",
  createdAt: "2026-12-08T12:00:00.000Z",
  recentDeliveries: [
    {
      id: "delivery-2",
      type: "source.synced",
      status: "failed",
      attempts: 9,
      lastStatusCode: 500,
      lastError: "Receiver answered 500",
      createdAt: "2026-12-08T12:05:00.000Z",
      deliveredAt: null,
    },
    {
      id: "delivery-1",
      type: "row.created",
      status: "delivered",
      attempts: 1,
      lastStatusCode: 200,
      lastError: null,
      createdAt: "2026-12-08T12:01:00.000Z",
      deliveredAt: "2026-12-08T12:01:01.000Z",
    },
  ],
};

let stored: DatabaseWebhook[] = [];
let createGate: Promise<void> = Promise.resolve();
let createRefusal: string | null = null;

const json = (body: unknown) =>
  new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
  });
const urlOf = (input: RequestInfo | URL) =>
  input instanceof Request ? input.url : input.toString();
const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = urlOf(input);
  const body = init?.body ? JSON.parse(init.body as string) : {};
  if (url.includes("list-content-webhooks")) return json({ webhooks: stored });
  if (url.includes("create-content-webhook")) {
    await createGate;
    if (createRefusal) {
      return new Response(
        JSON.stringify({ error: "Refused", errorCode: createRefusal }),
        { status: 400, headers: { "content-type": "application/json" } },
      );
    }
    const webhook: DatabaseWebhook = {
      ...existing,
      id: "wh-new",
      url: body.url,
      events: body.events,
      recentDeliveries: [],
    };
    stored = [webhook, ...stored];
    return json({ webhook, secret: SECRET });
  }
  if (url.includes("delete-content-webhook")) {
    stored = stored.filter((webhook) => webhook.id !== body.id);
    return json({ ok: true, id: body.id });
  }
  return json({});
});
const bodiesOf = (action: string) =>
  fetch.mock.calls
    .filter(([input]) => urlOf(input).includes(action))
    .map(([, init]) => JSON.parse((init?.body as string | undefined) ?? "{}"));

function byText(text: string, selector = "button") {
  const element = Array.from(
    document.body.querySelectorAll<HTMLElement>(selector),
  ).find((candidate) => candidate.textContent.trim() === text);
  if (!element) throw new Error(`No ${selector} with text "${text}"`);
  return element;
}

function controlFor(labelText: string) {
  const label = byText(labelText, "label") as HTMLLabelElement;
  const control = document.getElementById(label.htmlFor);
  if (!control) throw new Error(`No control for "${labelText}"`);
  return control;
}

function inEnglish(ui: ReactNode) {
  return (
    <AgentNativeI18nProvider
      initialLocale="en-US"
      persistPreference={false}
      catalog={i18nCatalog}
    >
      {ui}
    </AgentNativeI18nProvider>
  );
}

async function open(canManage = true) {
  const view = renderUi(
    inEnglish(
      <DatabaseWebhooksPanel databaseId="db-1" canManage={canManage} />,
    ),
  );
  if (!canManage) return view;
  await vi.waitFor(() =>
    expect(document.body.textContent).not.toContain("Loading webhooks"),
  );
  return view;
}

beforeEach(() => {
  stored = [existing];
  createGate = Promise.resolve();
  createRefusal = null;
  vi.mocked(toast).mockClear();
  vi.mocked(toast.error).mockClear();
  vi.stubGlobal("fetch", fetch);
  fetch.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DatabaseWebhooksPanel", () => {
  it("lists the collection's webhooks with what they send and how their last events went", async () => {
    await open();
    const row = document.querySelector("[data-database-webhook='wh-1']");
    expect(row?.textContent).toContain("https://hooks.example.com/rows");
    expect(row?.textContent).toContain(
      "A row is added · A source syncs changed rows",
    );
    expect(row?.textContent).toContain("Failed (500)");
    expect(row?.textContent).toContain("Sent");
    expect(
      fetch.mock.calls.some(([input]) =>
        urlOf(input).includes("databaseId=db-1"),
      ),
    ).toBe(true);
  });

  it("adds a webhook for new rows and the chosen events, and shows its secret once", async () => {
    const view = await open();
    await click(byText("Add webhook"));
    const save = byText("Add webhook") as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    await typeInto(
      controlFor("URL") as HTMLInputElement,
      "https://hooks.example.com/new",
    );
    await click(controlFor("A comment is added"));
    await click(save);

    await vi.waitFor(() =>
      expect(document.querySelector("[data-webhook-secret]")).not.toBeNull(),
    );
    expect(bodiesOf("create-content-webhook")).toEqual([
      {
        databaseId: "db-1",
        url: "https://hooks.example.com/new",
        events: ["row.created", "comment.created"],
      },
    ]);
    expect(
      document.querySelector("[data-webhook-secret] code")?.textContent,
    ).toBe(SECRET);
    expect(
      document.querySelector("[data-database-webhook='wh-new']"),
    ).not.toBeNull();
    expect(document.body.textContent).not.toContain("No webhooks yet.");

    await click(byText("Done"));
    expect(document.querySelector("[data-webhook-secret]")).toBeNull();
    expect(document.body.textContent).not.toContain(SECRET);

    view.rerender(inEnglish(null));
    expect(toast).not.toHaveBeenCalled();
  });

  it("says why an address was refused and puts the cursor back in it", async () => {
    createRefusal = "WEBHOOK_URL_NOT_ALLOWED";
    await open();
    await click(byText("Add webhook"));
    const field = controlFor("URL") as HTMLInputElement;
    await typeInto(field, "https://10.0.0.5/hooks");
    await click(byText("Add webhook"));

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Couldn't add the webhook", {
        description:
          "Content only sends to a public HTTPS address with no username or password in it.",
      }),
    );
    await vi.waitFor(() => expect(document.activeElement).toBe(field));
    expect(document.querySelector("[data-webhook-secret]")).toBeNull();
  });

  it("keeps keyboard focus on the secret, then returns it to Add webhook", async () => {
    await open();
    await click(byText("Add webhook"));
    await typeInto(
      controlFor("URL") as HTMLInputElement,
      "https://hooks.example.com/keys",
    );
    await click(byText("Add webhook"));
    await vi.waitFor(() =>
      expect(document.activeElement?.getAttribute("aria-label")).toBe(
        "Copy signing secret",
      ),
    );

    await click(byText("Done"));
    expect(document.activeElement).toBe(byText("Add webhook"));

    await click(byText("Add webhook"));
    await click(byText("Cancel"));
    expect(document.activeElement).toBe(byText("Add webhook"));
  });

  it("removes a webhook only after the second click", async () => {
    await open();
    const remove = document.querySelector<HTMLButtonElement>(
      "[aria-label='Remove webhook https://hooks.example.com/rows']",
    );
    if (!remove) throw new Error("No remove button");
    await click(remove);
    expect(bodiesOf("delete-content-webhook")).toEqual([]);
    await click(byText("Remove"));
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain("No webhooks yet."),
    );
    expect(bodiesOf("delete-content-webhook")).toEqual([{ id: "wh-1" }]);
    expect(document.activeElement).toBe(byText("Add webhook"));
  });

  it("keeps the secret reachable when the panel closes before the webhook is added", async () => {
    let finishCreate: () => void = () => undefined;
    createGate = new Promise<void>((resolve) => {
      finishCreate = () => resolve();
    });
    const view = await open();
    await click(byText("Add webhook"));
    await typeInto(
      controlFor("URL") as HTMLInputElement,
      "https://hooks.example.com/slow",
    );
    await click(byText("Add webhook"));
    await vi.waitFor(() =>
      expect((byText("Cancel") as HTMLButtonElement).disabled).toBe(true),
    );

    view.rerender(inEnglish(null));
    finishCreate();

    await vi.waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        "Webhook added. Copy its signing secret now: it won't be shown again.",
        expect.objectContaining({ description: SECRET }),
      ),
    );
  });

  it("moves a secret nobody clicked Done on to a notice when the panel closes", async () => {
    const view = await open();
    await click(byText("Add webhook"));
    await typeInto(
      controlFor("URL") as HTMLInputElement,
      "https://hooks.example.com/closing",
    );
    await click(byText("Add webhook"));
    await vi.waitFor(() =>
      expect(document.querySelector("[data-webhook-secret]")).not.toBeNull(),
    );
    expect(toast).not.toHaveBeenCalled();

    view.rerender(inEnglish(null));

    expect(toast).toHaveBeenCalledWith(
      "Webhook added. Copy its signing secret now: it won't be shown again.",
      expect.objectContaining({ description: SECRET }),
    );
  });

  it("tells someone who isn't an admin and asks for nothing", async () => {
    await open(false);
    expect(document.body.textContent).toContain(
      "Only the collection's admins can add or remove webhooks.",
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});
