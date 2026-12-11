// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Button } from "./button.js";
import {
  Popover,
  PopoverPopup,
  PopoverDescription,
  PopoverArrow,
  PopoverBody,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "./popover.js";

afterEach(cleanup);

function press(element: Element) {
  fireEvent.pointerDown(element, { pointerType: "mouse", button: 0 });
  fireEvent.mouseDown(element, { button: 0 });
  fireEvent.pointerUp(element, { pointerType: "mouse", button: 0 });
  fireEvent.mouseUp(element, { button: 0 });
  fireEvent.click(element, { button: 0 });
}

describe("Popover", () => {
  it("renders the popover part's classes and labels the popup", async () => {
    render(
      <Popover>
        <PopoverTrigger render={<Button variant="outline" />}>
          Open
        </PopoverTrigger>
        <PopoverPopup className="w-auto">
          <PopoverArrow
            className={({ open }) => (open ? "active-arrow" : undefined)}
          />
          <PopoverTitle>Dimensions</PopoverTitle>
          <PopoverDescription>Set the size.</PopoverDescription>
        </PopoverPopup>
      </Popover>,
    );
    await act(async () => press(screen.getByRole("button", { name: "Open" })));

    const popup = await screen.findByRole("dialog");
    expect(popup.classList.contains("popover-popup")).toBe(true);
    expect(popup.classList.contains("w-auto")).toBe(true);
    expect(popup.querySelector(".popover-arrow.active-arrow")).not.toBeNull();
    expect(popup.parentElement?.classList.contains("popover-positioner")).toBe(
      true,
    );
    expect(screen.getByText("Dimensions").className).toContain("popover-title");
    expect(screen.getByText("Set the size.").className).toContain(
      "popover-description",
    );
  });

  it("renders the header with icon, title, accessory and actions regions", async () => {
    render(
      <Popover defaultOpen>
        <PopoverPopup>
          <PopoverHeader
            icon={<svg data-testid="glyph" />}
            accessory={<i>acc</i>}
            actions={<button type="button">Close</button>}
          >
            <PopoverTitle>Effects</PopoverTitle>
          </PopoverHeader>
          <PopoverBody>Body</PopoverBody>
        </PopoverPopup>
      </Popover>,
    );
    const popup = await screen.findByRole("dialog");
    const header = popup.querySelector(".popover-header");
    expect(header?.querySelector(".popover-header-icon > svg")).not.toBeNull();
    const title = header?.querySelector(".popover-header-title");
    expect(title?.querySelector(".popover-title")?.textContent).toBe("Effects");
    expect(title?.querySelector("i")?.textContent).toBe("acc");
    expect(
      header?.querySelector(".popover-header-actions button"),
    ).not.toBeNull();
    expect(popup.querySelector(".popover-body")?.textContent).toBe("Body");
  });

  it("composes the trigger through render, keeping the Button part", () => {
    render(
      <Popover>
        <PopoverTrigger render={<Button variant="outline" />}>
          Open
        </PopoverTrigger>
        <PopoverPopup>Body</PopoverPopup>
      </Popover>,
    );
    const trigger = screen.getByRole("button", { name: "Open" });
    expect(trigger.classList.contains("button")).toBe(true);
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
  });

  it("reports why it closed and lets the caller veto the dismissal", async () => {
    const reasons: string[] = [];
    render(
      <Popover
        defaultOpen
        onOpenChange={(open, details) => {
          if (!open) {
            reasons.push(details.reason);
            if (details.reason === "escape-key") details.cancel();
          }
        }}
      >
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverPopup>Body</PopoverPopup>
      </Popover>,
    );
    await screen.findByRole("dialog");

    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(reasons).toContain("escape-key");
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });

  it("anchors to an element other than the trigger", async () => {
    const anchor = document.createElement("div");
    document.body.append(anchor);
    const spy = vi.spyOn(anchor, "getBoundingClientRect");
    render(
      <Popover open>
        <PopoverPopup anchor={anchor}>Body</PopoverPopup>
      </Popover>,
    );
    await screen.findByRole("dialog");
    expect(spy).toHaveBeenCalled();
    anchor.remove();
  });

  it("moves focus where initialFocus says", async () => {
    function Sample() {
      const field = React.useRef<HTMLInputElement>(null);
      return (
        <Popover defaultOpen>
          <PopoverTrigger>Open</PopoverTrigger>
          <PopoverPopup initialFocus={field}>
            <button type="button">First</button>
            <input aria-label="Second" ref={field} />
          </PopoverPopup>
        </Popover>
      );
    }
    render(<Sample />);
    await screen.findByRole("dialog");
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByLabelText("Second")),
    );
  });

  it("sets its padding and width from props instead of utility classes", async () => {
    render(
      <Popover defaultOpen>
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverPopup padding="none" width={272}>
          Body
        </PopoverPopup>
      </Popover>,
    );
    const popup = await screen.findByRole("dialog");
    expect(popup.dataset.padding).toBe("none");
    expect(popup.style.getPropertyValue("--popover-width")).toBe("272px");
  });

  it("takes the 4px padding step", async () => {
    render(
      <Popover defaultOpen>
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverPopup padding="1">Body</PopoverPopup>
      </Popover>,
    );
    expect((await screen.findByRole("dialog")).dataset.padding).toBe("1");
  });

  it("defaults to the 16px padding and takes a CSS length for its width", async () => {
    render(
      <Popover defaultOpen>
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverPopup width="var(--anchor-width)">Body</PopoverPopup>
      </Popover>,
    );
    const popup = await screen.findByRole("dialog");
    expect(popup.dataset.padding).toBe("4");
    expect(popup.style.getPropertyValue("--popover-width")).toBe(
      "var(--anchor-width)",
    );
  });
});
