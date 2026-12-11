// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({ isAdmin: false }));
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
            ? { isAdmin: fixture.isAdmin }
            : undefined,
      isError: false,
      refetch: vi.fn(),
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
  client = new QueryClient();
  const render = () =>
    root?.render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(SettingsAreas),
      ),
    );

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

  fixture.isAdmin = true;
  await act(async () => render());
  expect(host.textContent).not.toContain("settings.area.adminOnly");
  for (const selector of selectors) {
    expect(
      host
        .querySelector<HTMLButtonElement | HTMLInputElement>(selector)
        ?.closest("fieldset")?.disabled,
    ).toBe(false);
  }
});
