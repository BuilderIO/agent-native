// @vitest-environment happy-dom

import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
} from "@agent-native/toolkit/ui/base-ui/menu";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  BOARD_POINTER_DOWN,
  useBoardOutsidePress,
} from "./use-board-outside-press";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function Harness() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  useBoardOutsidePress(iframeRef);
  return (
    <div>
      <iframe ref={iframeRef} title="board" />
      <Menu>
        <MenuTrigger>menu</MenuTrigger>
        <MenuPopup data-testid="menu-popup">
          <MenuItem>Rename</MenuItem>
        </MenuPopup>
      </Menu>
      <Popover>
        <PopoverTrigger>popover</PopoverTrigger>
        <PopoverPopup data-testid="popover-popup">body</PopoverPopup>
      </Popover>
    </div>
  );
}

function boardPress(source: Window | null, type = BOARD_POINTER_DOWN) {
  window.dispatchEvent(
    new MessageEvent("message", {
      data: { type, pointerType: "mouse" },
      source,
    }),
  );
}

describe("a press inside the board iframe", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    await act(async () => root.render(<Harness />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const click = async (label: string) => {
    const el = [...container.querySelectorAll("button")].find(
      (b) => b.textContent === label,
    );
    if (!el) throw new Error(`no button labelled ${label}`);
    await act(async () => {
      el.dispatchEvent(
        new MouseEvent("click", { bubbles: true, detail: 1, button: 0 }),
      );
    });
  };
  const frame = () => container.querySelector("iframe")?.contentWindow ?? null;
  const open = (id: string) => !!document.querySelector(`[data-testid=${id}]`);

  it("dismisses an open menu", async () => {
    await click("menu");
    expect(open("menu-popup")).toBe(true);
    await act(async () => boardPress(frame()));
    expect(open("menu-popup")).toBe(false);
  });

  it("dismisses an open popover", async () => {
    await click("popover");
    expect(open("popover-popup")).toBe(true);
    await act(async () => boardPress(frame()));
    expect(open("popover-popup")).toBe(false);
  });

  it("ignores messages from any other window", async () => {
    await click("menu");
    await act(async () => boardPress(window));
    expect(open("menu-popup")).toBe(true);
  });
});
