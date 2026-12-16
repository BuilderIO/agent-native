import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

// @vitest-environment happy-dom
import { Button } from "../../ui/button";
import { HouseToolkitProvider } from "./toolkit";

it.each(["house", "plain"])(
  "%s controls preserve form submission and slotted links",
  (name) => {
    const host = document.createElement("div");
    document.body.append(host);
    const root = createRoot(host);
    const submit = vi.fn((event: SubmitEvent) => event.preventDefault());
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

    try {
      act(() => {
        root.render(
          <HouseToolkitProvider
            appId="test-app"
            appTheme="agent-native"
            designSystem={{ name }}
          >
            <form>
              <input name="title" defaultValue="A title" />
              <Button>Save</Button>
              <Button type="button">Preview</Button>
              <Button asChild>
                <a href="/help">Help</a>
              </Button>
            </form>
          </HouseToolkitProvider>,
        );
      });
      host.querySelector("form")?.addEventListener("submit", submit);
      const [save, preview] = host.querySelectorAll("button");
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
      expect(save?.classList.contains("button")).toBe(name === "house");
      expect(host.querySelector("a")?.getAttribute("href")).toBe("/help");
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
      save?.click();
      expect(submit).toHaveBeenCalledTimes(1);
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
      preview?.click();
      expect(submit).toHaveBeenCalledTimes(1);
    } finally {
      act(() => root.unmount());
      host.remove();
      vi.unstubAllGlobals();
    }
  },
);
