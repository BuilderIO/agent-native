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

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";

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
  it("opens the storage prompt next to the font picker", () => {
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
    const picker = container.querySelector<HTMLButtonElement>(
      'button[aria-label="editPanel.labels.font"]',
    );
    if (!picker) throw new Error("missing font picker");
    act(() => picker.click());
    const upload = document.body.querySelector<HTMLButtonElement>(
      'button[aria-label="editPanel.fontPicker.uploadFont"]',
    );
    // oracle-change: the font upload now sits in the font picker menu, so the grid layout assertion no longer applies
    if (!upload) throw new Error("missing Add font button");
    act(() => upload.click());

    expect(popoverProps.current?.open).toBe(true);
    expect(popoverProps.current?.anchorRef?.current).toBe(picker);
    expect(popoverProps.current?.side).toBe("left");
  });
});
