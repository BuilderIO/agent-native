// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createToolkitI18nCatalog } from "../i18n.js";
import { CORE_SETTINGS_PAGES } from "../settings/shell/core-pages.js";
import ApprovalsSettingsPage from "../settings/shell/pages/approvals.js";
import { ApprovalsTab } from "./ApprovalsTab.js";

const catalog = createToolkitI18nCatalog({ messages: {} });

const NO_APPROVALS = "No approvals";
const ASK_BEFORE = "Ask before agents change rows";
const DESCRIPTION = "Agents ask you before they change rows in a collection.";
const OVERRIDDEN = "No approvals is on, so agents don't ask.";

type Stored = { enabled: unknown } | null;

let container: HTMLDivElement;
let root: Root;
let stored: Record<string, Stored>;
let failPut: boolean;
let puts: Array<{ key: string; body: unknown }>;
let capabilities: Record<string, unknown> | null;

function settingKey(url: string): string {
  return url.split("/_agent-native/settings/")[1] ?? "";
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  stored = {
    "no-approvals": null,
    "ask-before-reversible-writes": null,
  };
  failPut = false;
  puts = [];
  capabilities = {
    "x-agent-native-submission-deadlines": true,
    "x-agent-native-ask-before-row-changes": true,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      if (String(input).endsWith("/_agent-native/agent-chat/capabilities")) {
        return capabilities == null
          ? new Response("{}", { status: 500 })
          : new Response(JSON.stringify(capabilities), { status: 200 });
      }
      const key = settingKey(String(input));
      if (init?.method === "PUT") {
        if (failPut) return new Response("{}", { status: 500 });
        const body: unknown = JSON.parse(String(init.body));
        puts.push({ key, body });
        stored[key] = body as Stored;
        return new Response(JSON.stringify(body), { status: 200 });
      }
      const value = stored[key];
      return value == null
        ? new Response("{}", { status: 404 })
        : new Response(JSON.stringify(value), { status: 200 });
    }),
  );
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function settle() {
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
}

async function render(node: React.ReactNode = <ApprovalsTab />) {
  await act(async () => {
    root.render(
      <AgentNativeI18nProvider catalog={catalog} persistPreference={false}>
        {node}
      </AgentNativeI18nProvider>,
    );
  });
  await settle();
}

function switchNamed(name: string): HTMLButtonElement {
  const found = container.querySelector<HTMLButtonElement>(
    `[role="switch"][aria-label="${name}"]`,
  );
  if (!found) throw new Error(`No switch named ${name}`);
  return found;
}

function hasSwitchNamed(name: string): boolean {
  return (
    container.querySelector(`[role="switch"][aria-label="${name}"]`) !== null
  );
}

async function click(element: HTMLElement) {
  await act(async () => {
    element.click();
  });
  await settle();
}

describe("ApprovalsTab", () => {
  it("shows the row-changes switch off by default, described and focusable", async () => {
    await render();

    const askBefore = switchNamed(ASK_BEFORE);
    expect(askBefore.getAttribute("aria-checked")).toBe("false");
    expect(askBefore.disabled).toBe(false);
    const description = document.getElementById(
      askBefore.getAttribute("aria-describedby") ?? "",
    );
    expect(description?.textContent).toBe(DESCRIPTION);
    expect(container.textContent).not.toContain(OVERRIDDEN);

    askBefore.focus();
    expect(document.activeElement).toBe(askBefore);
  });

  it("saves the row-changes switch under its own setting", async () => {
    await render();

    await click(switchNamed(ASK_BEFORE));

    expect(puts).toEqual([
      { key: "ask-before-reversible-writes", body: { enabled: true } },
    ]);
    expect(switchNamed(ASK_BEFORE).getAttribute("aria-checked")).toBe("true");
    expect(switchNamed(NO_APPROVALS).getAttribute("aria-checked")).toBe(
      "false",
    );
  });

  it("disables the row-changes switch with a note while No approvals is on", async () => {
    stored["no-approvals"] = { enabled: true };
    stored["ask-before-reversible-writes"] = { enabled: true };
    await render();

    const askBefore = switchNamed(ASK_BEFORE);
    expect(askBefore.disabled).toBe(true);
    expect(askBefore.getAttribute("aria-checked")).toBe("true");
    expect(
      document.getElementById(askBefore.getAttribute("aria-describedby") ?? "")
        ?.textContent,
    ).toBe(`${DESCRIPTION}${OVERRIDDEN}`);

    await click(switchNamed(NO_APPROVALS));

    expect(puts).toEqual([{ key: "no-approvals", body: { enabled: false } }]);
    expect(switchNamed(ASK_BEFORE).disabled).toBe(false);
    expect(container.textContent).not.toContain(OVERRIDDEN);
  });

  it("shows the turned-on-then-off No approvals state as off without the note", async () => {
    stored["no-approvals"] = { enabled: false };
    await render();

    expect(switchNamed(NO_APPROVALS).getAttribute("aria-checked")).toBe(
      "false",
    );
    expect(switchNamed(ASK_BEFORE).getAttribute("aria-checked")).toBe("false");
    expect(switchNamed(ASK_BEFORE).disabled).toBe(false);
    expect(container.textContent).not.toContain(OVERRIDDEN);
  });

  it("rolls back and marks the switch invalid when a save fails", async () => {
    failPut = true;
    await render();

    await click(switchNamed(ASK_BEFORE));

    const askBefore = switchNamed(ASK_BEFORE);
    expect(askBefore.getAttribute("aria-checked")).toBe("false");
    expect(askBefore.getAttribute("aria-invalid")).toBe("true");
  });

  it("marks a stored value it cannot read as invalid instead of showing it as off", async () => {
    stored["ask-before-reversible-writes"] = { enabled: "yes" };
    await render();

    const askBefore = switchNamed(ASK_BEFORE);
    expect(askBefore.getAttribute("aria-invalid")).toBe("true");
    expect(switchNamed(NO_APPROVALS).getAttribute("aria-invalid")).toBe(
      "false",
    );
  });
  it("hides the row-changes switch in an app whose actions don't use it", async () => {
    capabilities = { "x-agent-native-submission-deadlines": true };
    await render();

    expect(hasSwitchNamed(NO_APPROVALS)).toBe(true);
    expect(hasSwitchNamed(ASK_BEFORE)).toBe(false);
    expect(container.textContent).not.toContain(DESCRIPTION);
  });

  it("hides the row-changes switch when the app's capabilities can't be read", async () => {
    capabilities = null;
    await render();

    expect(hasSwitchNamed(NO_APPROVALS)).toBe(true);
    expect(hasSwitchNamed(ASK_BEFORE)).toBe(false);
  });

  it("still shows the row-changes switch while it is on, so it can be turned off", async () => {
    capabilities = { "x-agent-native-submission-deadlines": true };
    stored["ask-before-reversible-writes"] = { enabled: true };
    await render();

    expect(switchNamed(ASK_BEFORE).getAttribute("aria-checked")).toBe("true");

    await click(switchNamed(ASK_BEFORE));

    expect(puts).toEqual([
      { key: "ask-before-reversible-writes", body: { enabled: false } },
    ]);
  });
});

describe("Settings → Approvals", () => {
  it("shows both approval switches on its own Settings page", async () => {
    await render(<ApprovalsSettingsPage />);

    expect(hasSwitchNamed(NO_APPROVALS)).toBe(true);
    expect(hasSwitchNamed(ASK_BEFORE)).toBe(true);
  });

  it("points Settings search at the switch every app shows", async () => {
    await render(<ApprovalsSettingsPage />);
    const page = CORE_SETTINGS_PAGES.find((entry) => entry.id === "approvals");
    const anchors = (page?.searchEntries ?? []).map((entry) => entry.anchor);

    expect(page?.group).toBe("agent");
    expect(anchors).toEqual(["no-approvals"]);
    expect(page?.keywords).toContain("ask before agents change rows");
    for (const anchor of anchors) {
      expect(container.querySelector(`#${anchor}`)).not.toBeNull();
    }
  });
});
