// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FrameChangeMenu } from "./FrameChangeMenu";

const mocks = vi.hoisted(() => ({ mutate: vi.fn() }));
vi.mock("@agent-native/toolkit/ui/base-ui/toast", () => ({
  toast: { add: vi.fn() },
}));
vi.mock("@agent-native/core/client/hooks", () => ({
  useActionMutation: () => ({ mutate: mocks.mutate, isPending: false }),
}));
vi.mock("@/lib/an-studio-limit", () => ({
  useReportAnStudioLimit: () => () => false,
}));
vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

async function render(
  pending?: { count: number; designId: string; frameId: string },
  onRefresh?: () => void,
) {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <FrameChangeMenu
        unknown={false}
        pending={pending}
        onView={() => {}}
        onRefresh={onRefresh}
      />,
    );
  });
  return { host, root };
}

async function openAndClickBuild(host: HTMLElement) {
  const trigger = host.querySelector<HTMLElement>("[data-frame-pending-badge]");
  if (!trigger) throw new Error("pending trigger not rendered");
  await act(async () => {
    trigger.click();
  });
  const item = [
    ...document.querySelectorAll<HTMLElement>("[role=menuitem]"),
  ].find((el) => el.textContent === "designEditor.interactCapture.buildFrame");
  return item;
}

afterEach(() => {
  mocks.mutate.mockClear();
  document.body.innerHTML = "";
});

describe("FrameChangeMenu build item", () => {
  it("builds just this frame when it has pending changes", async () => {
    const { host, root } = await render({
      count: 2,
      designId: "d1",
      frameId: "f1",
    });
    const item = await openAndClickBuild(host);
    expect(item).toBeTruthy();
    await act(async () => {
      item?.click();
    });
    expect(mocks.mutate).toHaveBeenCalledWith(
      { designId: "d1", frameIds: ["f1"] },
      expect.anything(),
    );
    await act(async () => root.unmount());
  });

  it("offers no build item for a frame without pending changes", async () => {
    const { host, root } = await render();
    expect(host.querySelector("[data-frame-pending-badge]")).toBeNull();
    expect(host.textContent).toContain(
      "designEditor.interactCapture.codeChanged",
    );
    await act(async () => root.unmount());
  });

  it("keeps the refresh choices next to Build on a frame with both", async () => {
    const { host, root } = await render(
      { count: 1, designId: "d1", frameId: "f1" },
      () => {},
    );
    await openAndClickBuild(host);
    const items = [
      ...document.querySelectorAll<HTMLElement>("[role=menuitem]"),
    ].map((el) => el.textContent);
    expect(items).toEqual(
      expect.arrayContaining([
        "designEditor.interactCapture.buildFrame",
        "designEditor.interactCapture.refreshKeep",
        "designEditor.interactCapture.refreshReplace",
        "designEditor.interactCapture.refreshNew",
      ]),
    );
    await act(async () => root.unmount());
  });
});
