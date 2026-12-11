// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  adminQuery: {
    data: undefined as { isAdmin: boolean } | undefined,
    isError: false,
    refetch: vi.fn(),
  },
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));
vi.mock("@agent-native/core/client/hooks", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/client/hooks")>();
  return {
    ...actual,
    useActionQuery: (name: string) => ({
      data:
        name === "get-brain-settings"
          ? { settings: { companyName: "Acme" } }
          : name === "get-brain-admin-status"
            ? fixture.adminQuery.data
            : undefined,
      isError: name === "get-brain-admin-status" && fixture.adminQuery.isError,
      refetch:
        name === "get-brain-admin-status"
          ? fixture.adminQuery.refetch
          : vi.fn(),
    }),
    useActionMutation: () => ({ mutateAsync: vi.fn() }),
  };
});

import { useBrainSettingsAreas } from "./BrainSettingsAreas";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root | undefined;
let client: QueryClient | undefined;

afterEach(async () => {
  if (root) await act(async () => root?.unmount());
  root = undefined;
  client?.clear();
  client = undefined;
  document.body.replaceChildren();
});

it("makes every Brain setting read-only for non-admins", async () => {
  function SettingsAreas() {
    const areas = useBrainSettingsAreas();
    return (
      <>
        {areas.map((area) =>
          createElement("div", { key: area.id }, area.content),
        )}
      </>
    );
  }

  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const queryClient = new QueryClient();
  client = queryClient;
  const render = () =>
    root?.render(
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(SettingsAreas),
      ),
    );

  await act(async () => render());
  expect(host.textContent).not.toContain("settings.area.adminOnly");
  expect(host.querySelector("fieldset")).toBeNull();

  fixture.adminQuery.data = { isAdmin: false };
  await act(async () => render());

  expect(host.textContent).toContain("settings.area.adminOnly");
  const selectors = [
    "#company-name input",
    "#assistant-tone button",
    "#auto-archive-resolved button",
    "#capture-sanitization button",
    "#privacy-classifier-choice button",
    "#distillation-instructions button",
  ];
  for (const selector of selectors) {
    const control = host.querySelector<HTMLButtonElement | HTMLInputElement>(
      selector,
    );
    expect(control).not.toBeNull();
    expect(control?.closest("fieldset")?.disabled).toBe(true);
  }

  fixture.adminQuery.data = undefined;
  fixture.adminQuery.isError = true;
  await act(async () => render());
  expect(host.textContent).toContain("settings.area.adminStatusFailed");
  expect(host.querySelector("fieldset")).toBeNull();
  const retryButton = host.querySelector<HTMLButtonElement>("button");
  expect(retryButton?.textContent).toContain("settings.area.retry");
  await act(async () => retryButton?.click());
  expect(fixture.adminQuery.refetch).toHaveBeenCalledOnce();

  fixture.adminQuery.data = { isAdmin: true };
  fixture.adminQuery.isError = false;
  await act(async () => render());
  expect(host.textContent).not.toContain("settings.area.adminOnly");
  expect(host.textContent).not.toContain("settings.area.adminStatusFailed");
  for (const selector of selectors) {
    expect(
      host
        .querySelector<HTMLButtonElement | HTMLInputElement>(selector)
        ?.closest("fieldset")?.disabled,
    ).toBe(false);
  }

  fixture.adminQuery.isError = true;
  await act(async () => render());
  expect(host.textContent).toContain("settings.area.adminStatusFailed");
  expect(host.querySelector("fieldset")?.disabled).toBe(true);
  for (const selector of selectors) {
    expect(
      host
        .querySelector<HTMLButtonElement | HTMLInputElement>(selector)
        ?.closest("fieldset")?.disabled,
    ).toBe(true);
  }

  fixture.adminQuery.isError = false;
  await act(async () => render());
  expect(host.textContent).not.toContain("settings.area.adminStatusFailed");
  for (const selector of selectors) {
    expect(
      host
        .querySelector<HTMLButtonElement | HTMLInputElement>(selector)
        ?.closest("fieldset")?.disabled,
    ).toBe(false);
  }
});
