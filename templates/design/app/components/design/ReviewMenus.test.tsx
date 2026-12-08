// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReviewCommentMenu, ReviewThreadMenu } from "./ReviewMenus";

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

const trigger = () =>
  document.querySelector<HTMLButtonElement>("button[aria-label]");
const items = () =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].map(
    (item) => item.textContent,
  );
const item = (label: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    (candidate) => candidate.textContent === label,
  );
async function open() {
  await act(async () => trigger()?.click());
}

describe("ReviewThreadMenu", () => {
  const labels = {
    moreActionsLabel: "More",
    sendToAgentLabel: "Send",
    suggestChangesLabel: "Suggest",
    applyAndResolveLabel: "Apply",
    copyLinkLabel: "Copy",
    deleteLabel: "Delete",
  };

  it("renders nothing without a handler", async () => {
    await act(async () => root.render(<ReviewThreadMenu {...labels} />));
    expect(trigger()).toBeNull();
  });

  it("lists text-only items, marks the popup as review UI, and runs a choice", async () => {
    const onCopyLink = vi.fn();
    const onDelete = vi.fn();
    await act(async () =>
      root.render(
        <ReviewThreadMenu
          {...labels}
          onSendToAgent={() => {}}
          onCopyLink={onCopyLink}
          onDelete={onDelete}
        />,
      ),
    );
    await open();
    expect(items()).toEqual(["Send", "Copy", "Delete"]);
    expect(
      document
        .querySelector('[role="menu"]')
        ?.hasAttribute("data-review-popover"),
    ).toBe(true);
    expect(item("Delete")?.getAttribute("data-color")).toBe("danger");
    await act(async () => item("Copy")?.click());
    expect(onCopyLink).toHaveBeenCalledTimes(1);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("disables the agent items while one is being handed off, not Copy link", async () => {
    await act(async () =>
      root.render(
        <ReviewThreadMenu
          {...labels}
          agentActionsDisabled
          onSendToAgent={() => {}}
          onCopyLink={() => {}}
        />,
      ),
    );
    await open();
    expect(item("Send")?.getAttribute("aria-disabled")).toBe("true");
    expect(item("Copy")?.getAttribute("aria-disabled")).not.toBe("true");
  });
});

describe("ReviewCommentMenu", () => {
  const labels = {
    moreActionsLabel: "More",
    ariaLabel: "More for Ada",
    editLabel: "Edit",
    deleteLabel: "Delete",
  };

  it("names the trigger for the comment's author", async () => {
    await act(async () =>
      root.render(<ReviewCommentMenu {...labels} onEdit={() => {}} />),
    );
    expect(trigger()?.getAttribute("aria-label")).toBe("More for Ada");
  });

  it("runs Edit at once", async () => {
    const onEdit = vi.fn();
    await act(async () =>
      root.render(<ReviewCommentMenu {...labels} onEdit={onEdit} />),
    );
    await open();
    await act(async () => item("Edit")?.click());
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it("runs Delete only once the menu has closed", async () => {
    const onDelete = vi.fn();
    await act(async () =>
      root.render(
        <ReviewCommentMenu {...labels} onEdit={() => {}} onDelete={onDelete} />,
      ),
    );
    await open();
    expect(items()).toEqual(["Edit", "Delete"]);
    await act(async () => item("Delete")?.click());
    await vi.waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1));
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });
});
