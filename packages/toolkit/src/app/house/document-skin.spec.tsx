// @vitest-environment happy-dom
import { act, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import { HouseKitProvider } from "./index";

it("writes the skin name to the document and restores it on unmount", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = createRoot(document.createElement("div"));
  const html = document.documentElement;
  const attribute = "data-an-skin";

  function render(skinName?: string, nested = false) {
    act(() =>
      root.render(
        <StrictMode>
          <HouseKitProvider
            appId="test-app"
            {...(skinName ? { skinName } : {})}
            documentSlot={<i data-testid="slot" />}
          >
            {nested && (
              <HouseKitProvider appId="nested-app" skinName="nested">
                {null}
              </HouseKitProvider>
            )}
          </HouseKitProvider>
        </StrictMode>,
      ),
    );
  }

  let restored: string | null;
  html.setAttribute(attribute, "previous");
  try {
    render();
    expect(html.getAttribute(attribute)).toBe("house");
    render("custom", true);
    expect(html.getAttribute(attribute)).toBe("custom");
    expect(document.querySelectorAll("[data-testid=slot]").length).toBe(0);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
    restored = html.getAttribute(attribute);
    html.removeAttribute(attribute);
  }
  expect(restored).toBe("previous");
});
