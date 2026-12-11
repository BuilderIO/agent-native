// @vitest-environment happy-dom

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { EditorCore } from "../domains/use-editor-core";
import { ShareControl } from "./share-control";

const open = vi.fn();
const writeClipboardText = vi.fn();

vi.mock("../../../components/design/share/DesignShare", async () => {
  const React = await import("react");
  return {
    DesignShare: ({ trigger }: { trigger: React.ReactElement }) =>
      React.cloneElement(
        trigger as React.ReactElement<{ onClick: () => void }>,
        {
          onClick: () => open(),
        },
      ),
  };
});
vi.mock("@agent-native/toolkit/clipboard", () => ({
  writeClipboardText: (text: string) => writeClipboardText(text),
}));
vi.mock("@agent-native/core/client/analytics", () => ({
  trackEvent: vi.fn(),
}));

const editorCore = {
  t: (key: string) => key,
} as unknown as EditorCore;

async function mount(shareUrl: string | undefined) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(
      <TooltipProvider>
        <ShareControl
          editorCore={editorCore}
          resourceType="design"
          resourceId="d1"
          shareUrl={shareUrl}
        />
      </TooltipProvider>,
    );
  });
  return host;
}

describe("ShareControl", () => {
  beforeEach(() => {
    open.mockClear();
    writeClipboardText.mockReset();
    document.body.innerHTML = "";
  });

  // oracle-change: the copy-link icon left the header strip per Figma 4930-30673; Share is the only button.
  it("renders Share as the only button", async () => {
    const host = await mount("https://x.test/d1");
    const buttons = host.querySelectorAll("button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.textContent).toBe("designEditor.share");
  });

  it("opens the share panel from Share without copying", async () => {
    const host = await mount("https://x.test/d1");
    await act(async () => host.querySelectorAll("button")[0]?.click());
    expect(open).toHaveBeenCalledTimes(1);
    expect(writeClipboardText).not.toHaveBeenCalled();
  });
});
