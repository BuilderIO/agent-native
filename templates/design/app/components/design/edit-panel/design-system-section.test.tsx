// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import { DesignSystemSection } from "./design-system-section";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

async function render(props: Parameters<typeof DesignSystemSection>[0]) {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => {
    createRoot(host).render(<DesignSystemSection {...props} />);
  });
  return host;
}

const noop = () => {};

describe("DesignSystemSection", () => {
  it("offers the element's variant and the tokens it reads by name", async () => {
    const host = await render({
      variant: "soft",
      tokens: { "background-color": "--brand-3" },
      onVariantChange: noop,
      onTokenChange: noop,
    });
    expect(host.textContent).toContain("designEditor.designSystem.variant");
    expect(host.textContent).toContain("--brand-3");
  });

  it("shows nothing for an element with no variant or tokens", async () => {
    const host = await render({ onVariantChange: noop, onTokenChange: noop });
    expect(host.querySelector('[data-testid="design-system-section"]')).toBe(
      null,
    );
  });
});
