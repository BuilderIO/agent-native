// @vitest-environment happy-dom

import type { RuntimeConfigReport } from "@agent-native/core/shared/runtime-config";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RuntimeConfigNotice } from "./RuntimeConfigNotice.js";

const session = vi.hoisted(() => ({
  status: "loading" as string,
  reads: 0,
}));

vi.mock("@agent-native/core/client/use-session", () => ({
  useSession: () => {
    session.reads += 1;
    return {
      session:
        session.status === "authenticated" ? { email: "a@b.test" } : null,
      isLoading: session.status === "loading",
      status: session.status,
      error: null,
      retry: () => {},
    };
  },
}));

const failingReport: RuntimeConfigReport = {
  ok: false,
  status: "error",
  environment: "production",
  phase: "runtime",
  issues: [
    {
      code: "missing-required-env",
      severity: "error",
      title: "NOTION_API_KEY is not configured",
      message: "Set it.",
      envKeys: ["NOTION_API_KEY"],
    },
  ],
  prompt: "Fix this Agent-Native deployment configuration issue.",
};

describe("RuntimeConfigNotice", () => {
  let container: HTMLDivElement;
  let root: Root;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    session.status = "loading";
    session.reads = 0;
    fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ configuration: failingReport }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  async function mount() {
    await act(async () => root.render(<RuntimeConfigNotice />));
  }

  function notice() {
    return container.querySelector('[data-testid="runtime-config-notice"]');
  }

  it.each(["loading", "unauthenticated", "unavailable"])(
    "shows a production visitor whose session is %s nothing",
    async (status) => {
      vi.stubEnv("DEV", false);
      session.status = status;
      await mount();

      await vi.waitFor(() => expect(session.reads).toBeGreaterThan(0));
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(notice()).toBeNull();
      expect(container.textContent).not.toContain("NOTION_API_KEY");
    },
  );

  it("shows a signed-in production user the notice", async () => {
    vi.stubEnv("DEV", false);
    session.status = "authenticated";
    await mount();

    await vi.waitFor(() => expect(notice()).not.toBeNull());
  });

  it("shows the notice in dev without a session", async () => {
    vi.stubEnv("DEV", true);
    session.status = "unauthenticated";
    await mount();

    await vi.waitFor(() => expect(notice()).not.toBeNull());
  });
});
