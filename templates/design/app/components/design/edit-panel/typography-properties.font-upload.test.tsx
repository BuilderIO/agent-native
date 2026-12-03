// @vitest-environment happy-dom

import type { FileStorageSetupPopoverProps } from "@agent-native/toolkit/app/chat/FileStorageSetupPopover";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const popoverProps = vi.hoisted(() => ({
  current: null as FileStorageSetupPopoverProps | null,
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/core/client/uploads", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/uploads")
  >()),
  useFileUploadStatus: () => ({
    isSuccess: true,
    isError: false,
    data: { configured: false },
    refetch: vi.fn(),
  }),
}));

vi.mock("../design-canvas/native-public-worker-preview", () => ({}));

vi.mock("@agent-native/toolkit/app/chat/FileStorageSetupPopover", () => ({
  FileStorageSetupPopover: (props: FileStorageSetupPopoverProps) => {
    popoverProps.current = props;
    return null;
  },
}));

import { TooltipProvider } from "@/components/ui/tooltip";

import type { ElementInfo } from "../types";
import { TypographyProperties } from "./typography-properties";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  popoverProps.current = null;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const textElement: ElementInfo = {
  tagName: "P",
  classes: [],
  primitiveKind: "text",
  hasOwnText: true,
  textContent: "Hello",
  computedStyles: { color: "rgb(0, 0, 0)", fontSize: "16px" },
  boundingRect: { x: 0, y: 0, width: 80, height: 20 },
  parentBoundingRect: { x: 0, y: 0, width: 800, height: 600 },
  isFlexChild: false,
  isFlexContainer: false,
  childElementCount: 0,
  sourceId: "text-1",
};

describe("typography font upload", () => {
  it("opens the storage prompt next to the Upload font button", () => {
    act(() =>
      root.render(
        <TooltipProvider>
          <TypographyProperties
            element={textElement}
            onStyleChange={vi.fn()}
            designId="design-1"
            onFontUploaded={vi.fn()}
          />
        </TooltipProvider>,
      ),
    );
    const button = container.querySelector<HTMLButtonElement>(
      'button[aria-label="editPanel.fontPicker.uploadFont"]',
    );
    if (!button) throw new Error("missing Upload font button");
    expect(
      button
        .closest("[data-inspector-grid]")
        ?.getAttribute("data-inspector-layout"),
    ).toBe("field-action");

    act(() => button.click());

    expect(popoverProps.current?.open).toBe(true);
    expect(popoverProps.current?.anchorRef?.current).toBe(button);
    expect(popoverProps.current?.side).toBe("left");
  });
});
