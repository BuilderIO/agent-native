// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ImagePanel } from "./image-panel.js";

afterEach(cleanup);

function drop(target: Element, files: File[]) {
  fireEvent.drop(target, { dataTransfer: { files } });
}
const png = new File(["x"], "a.png", { type: "image/png" });
const text = new File(["x"], "a.txt", { type: "text/plain" });

describe("ImagePanel", () => {
  it("is a named group with an upload button and an optional make button", () => {
    const { rerender } = render(<ImagePanel />);
    expect(screen.getByRole("group", { name: "Image" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Upload image" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Make an image" })).toBeNull();
    rerender(<ImagePanel onMake={() => {}} labels={{ make: "Create" }} />);
    expect(screen.getByRole("button", { name: "Create" })).toBeTruthy();
  });

  it("passes only accepted dropped files and takes the first unless multiple", () => {
    const onFiles = vi.fn();
    render(<ImagePanel onFiles={onFiles} />);
    const panel = screen.getByRole("group");
    drop(panel, [text]);
    expect(onFiles).not.toHaveBeenCalled();
    drop(panel, [text, png, png]);
    expect(onFiles).toHaveBeenCalledWith([png]);
  });

  it("opens the picker unless onUploadClick prevents it", () => {
    const onUploadClick = vi.fn((event: { preventDefault: () => void }) =>
      event.preventDefault(),
    );
    const { container } = render(<ImagePanel onUploadClick={onUploadClick} />);
    const click = vi.spyOn(
      container.querySelector("input[type=file]") as HTMLInputElement,
      "click",
    );
    fireEvent.click(screen.getByRole("button", { name: "Upload image" }));
    expect(onUploadClick).toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
  });

  it("ignores drops while loading or disabled", () => {
    const onFiles = vi.fn();
    const { rerender } = render(<ImagePanel onFiles={onFiles} loading />);
    drop(screen.getByRole("group"), [png]);
    rerender(<ImagePanel onFiles={onFiles} disabled />);
    drop(screen.getByRole("group"), [png]);
    expect(onFiles).not.toHaveBeenCalled();
  });

  it("marks a dragged-over panel", () => {
    render(<ImagePanel />);
    const panel = screen.getByRole("group");
    fireEvent.dragEnter(panel);
    expect(panel.hasAttribute("data-dragging")).toBe(true);
    fireEvent.drop(panel, { dataTransfer: { files: [] } });
    expect(panel.hasAttribute("data-dragging")).toBe(false);
  });
});
