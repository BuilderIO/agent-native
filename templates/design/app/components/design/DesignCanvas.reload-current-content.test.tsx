// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import { DesignCanvas } from "./DesignCanvas";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const page = (text: string) =>
  `<!doctype html><html><head><title>Screen</title></head><body data-agent-native-node-id="an-body"><h1 data-agent-native-node-id="an-h1">${text}</h1></body></html>`;

it("reloads a frame with its current content, not the document it first mounted with", async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const view = (content: string, previewReloadNonce = 0) => (
    <DesignCanvas
      content={content}
      contentKey="screen:inline-overview"
      runtimeReplacementContent={content}
      runtimeReplacementKey="screen:inline-overview"
      screenId="screen"
      zoom={100}
      deviceFrame="none"
      interactMode={false}
      onElementSelect={() => {}}
      onElementHover={() => {}}
      tweakValues={{}}
      previewReloadNonce={previewReloadNonce}
      editMode
    />
  );
  const srcdoc = () =>
    container.querySelector<HTMLIFrameElement>(
      "iframe[data-design-preview-iframe]",
    )?.srcdoc ?? "";
  try {
    await act(async () => root.render(view(page("Fresh Powder Today"))));
    await act(async () => root.render(view(page("Deep Powder"))));
    await act(async () => root.render(view(page("Deep Powder"), 1)));

    expect(srcdoc()).toContain("Deep Powder");
    expect(srcdoc()).not.toContain("Fresh Powder Today");
  } finally {
    await act(async () => root.unmount());
    container.remove();
  }
});
