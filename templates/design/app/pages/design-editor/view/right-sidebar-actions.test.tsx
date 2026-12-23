// oracle-change: the inspector actions row became the right column head; zoom moved to the bottom toolbar and presence no longer has its own leading row
// @vitest-environment happy-dom

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

import type { EditorCore } from "../domains/use-editor-core";
import type { EditorHistory } from "../domains/use-editor-history";
import { renderRightSidebarActions } from "./right-sidebar-actions";

function must<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("expected element is missing");
  return value;
}

type ActionsArgs = Parameters<typeof renderRightSidebarActions>[0];

function actionsArgs(overrides: Partial<ActionsArgs> = {}): ActionsArgs {
  return {
    editorCore: {
      t: (key: string) => key,
      hostEmbeddedEditor: false,
      sessionResolved: true,
      isSignedIn: true,
    } as unknown as EditorCore,
    editorHistory: {
      rightSidebarWidth: 280,
      commentsPanelOpen: false,
      setCommentsPanelOpen: vi.fn(),
    } as unknown as EditorHistory,
    renderPendingNodeRewriteControl: () => null,
    presenceControl: null,
    renderShareControl: () => <button data-slot="share">Share</button>,
    localPreviewRow: null,
    commentsPanel: <div data-slot="comments-panel" />,
    commentsInSheet: false,
    reviewUnreadCount: 0,
    ...overrides,
  };
}

async function mount(element: ReactElement) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<TooltipProvider>{element}</TooltipProvider>);
  });
  return {
    host,
    unmount: () => act(async () => root.unmount()).then(() => host.remove()),
  };
}

const slot = (host: HTMLElement, name: string) =>
  must(host.querySelector<HTMLElement>(`[data-slot="${name}"]`));

const headRow = (host: HTMLElement) =>
  must(
    host.querySelector('[data-design-chrome-region="right-toolbar-actions"]'),
  );

const follows = (a: Element, b: Element) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

describe("right column head", () => {
  // oracle-change: Apply feedback left the header strip; Figma 4930-29233 has only the stack, Comments and Share.
  it("puts presence at the start and Comments and Share at the end", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightSidebarActions(
          actionsArgs({
            presenceControl: <span data-slot="presence">AB</span>,
          }),
        )}
      </>,
    );
    const row = headRow(host);
    const comments = must(row.querySelector("[data-design-comments-toggle]"));
    expect(follows(slot(host, "presence"), comments)).toBe(true);
    expect(follows(comments, slot(host, "share"))).toBe(true);
    await unmount();
  });

  // oracle-change: the Play button was removed from the header strip; it is not used right now.
  it("names unread comments on the Comments button", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightSidebarActions(
          actionsArgs({
            reviewUnreadCount: 2,
          }),
        )}
      </>,
    );
    expect(
      must(host.querySelector("[data-design-comments-toggle]")).getAttribute(
        "aria-label",
      ),
    ).toBe(
      "designEditor.columnHead.comments, designEditor.columnHead.unreadComments",
    );
    await unmount();
  });

  // oracle-change: Comments is a popover anchored to the header button instead of a right-rail panel.
  it("opens the comments popover from the button and marks unread comments", async () => {
    const setCommentsPanelOpen = vi.fn();
    const { host, unmount } = await mount(
      <>
        {renderRightSidebarActions(
          actionsArgs({
            editorHistory: {
              rightSidebarWidth: 280,
              commentsPanelOpen: false,
              setCommentsPanelOpen,
            } as unknown as EditorHistory,
            reviewUnreadCount: 2,
          }),
        )}
      </>,
    );
    const toggle = must(
      host.querySelector<HTMLButtonElement>("[data-design-comments-toggle]"),
    );
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(
      toggle.querySelector("[data-design-comments-unread-dot]"),
    ).not.toBeNull();
    await act(async () => {
      toggle.click();
    });
    expect(setCommentsPanelOpen).toHaveBeenCalledWith(true);
    await unmount();
  });

  it("renders the comments panel in the popover while open", async () => {
    const { unmount } = await mount(
      <>
        {renderRightSidebarActions(
          actionsArgs({
            editorHistory: {
              rightSidebarWidth: 280,
              commentsPanelOpen: true,
              setCommentsPanelOpen: vi.fn(),
            } as unknown as EditorHistory,
          }),
        )}
      </>,
    );
    expect(
      document.body.querySelector(
        '[data-design-comments-panel] [data-slot="comments-panel"]',
      ),
    ).not.toBeNull();
    await unmount();
  });

  it("leaves the button out without a comments panel", async () => {
    const { host, unmount } = await mount(
      <>{renderRightSidebarActions(actionsArgs({ commentsPanel: null }))}</>,
    );
    expect(host.querySelector("[data-design-comments-toggle]")).toBeNull();
    await unmount();
  });

  it("puts a local preview row below the head", async () => {
    const { host, unmount } = await mount(
      <>
        {renderRightSidebarActions(
          actionsArgs({
            localPreviewRow: <div data-slot="preview">http://localhost</div>,
          }),
        )}
      </>,
    );
    expect(headRow(host).contains(slot(host, "preview"))).toBe(false);
    expect(follows(headRow(host), slot(host, "preview"))).toBe(true);
    await unmount();
  });
});
