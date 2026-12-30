// @vitest-environment happy-dom

import React, { act } from "react";
import { createRoot, type Root as ReactRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";

import { i18nCatalog } from "./i18n";
import Root from "./root";

vi.mock("@agent-native/toolkit/app/providers", () => ({
  AppProviders: ({
    toaster,
    children,
  }: {
    toaster?: React.ReactNode;
    children: React.ReactNode;
  }) => (
    <>
      {children}
      {toaster}
    </>
  ),
}));

vi.mock("@agent-native/core/client/use-session", () => ({
  useSession: () => ({ status: "unauthenticated", session: null }),
}));

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

describe("Clips root toaster", () => {
  let container: HTMLDivElement | undefined;
  let reactRoot: ReactRoot | undefined;

  afterEach(() => {
    act(() => {
      toast.dismiss();
      reactRoot?.unmount();
    });
    container?.remove();
  });

  it("renders stacked success/action toasts expanded with actions and close controls", async () => {
    const router = createMemoryRouter(
      [
        {
          id: "root",
          path: "/",
          Component: Root,
          loader: () => ({
            locale: "en-US",
            preference: { locale: "system" },
            dir: "ltr",
            messages: i18nCatalog.messages,
          }),
          children: [{ path: "share/:id", Component: () => null }],
        },
      ],
      { initialEntries: ["/share/test"] },
    );

    container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    reactRoot = root;
    await act(async () => {
      root.render(<RouterProvider router={router} />);
    });

    await act(async () => {
      toast.success("First saved", {
        duration: Infinity,
        action: { label: "Undo first", onClick: () => {} },
      });
      toast.success("Second saved", {
        duration: Infinity,
        action: { label: "Undo second", onClick: () => {} },
      });
    });

    await vi.waitFor(() =>
      expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(2),
    );
    const list = document.querySelector("[data-sonner-toaster]");
    expect(list?.getAttribute("data-y-position")).toBe("top");
    const cards = Array.from(
      document.querySelectorAll<HTMLElement>("[data-sonner-toast]"),
    );
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(card.getAttribute("data-expanded")).toBe("true");
      expect(card.querySelector("[data-button]")).not.toBeNull();
      expect(card.querySelector("[data-close-button]")).not.toBeNull();
    }
    expect(document.body.textContent).toContain("Undo first");
    expect(document.body.textContent).toContain("Undo second");
  });
});
