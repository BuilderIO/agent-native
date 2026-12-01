// @vitest-environment happy-dom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createToolkitI18nCatalog } from "../i18n.js";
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
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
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

async function render() {
  await act(async () => {
    root.render(
      <AgentNativeI18nProvider catalog={catalog} persistPreference={false}>
        <ApprovalsTab />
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
});
