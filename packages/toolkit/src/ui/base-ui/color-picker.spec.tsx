// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ColorPicker } from "./color-picker.js";

beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 200, 200),
  );
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => true);
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
    callback(0);
    return 1;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ColorPicker", () => {
  it("shows the hex field, the full oklch value and both swatches", () => {
    render(<ColorPicker defaultValue="#0a6bd6" eyeDropper />);
    expect((screen.getByLabelText("Hex color") as HTMLInputElement).value).toBe(
      "0A6BD6",
    );
    expect(
      (screen.getByLabelText("Color value") as HTMLInputElement).value,
    ).toMatch(/^oklch\(54\.\d% 0\.183 256\.\d\)$/);
    expect(screen.getByRole("img", { name: "New color" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Previous color" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pick color" })).toBeTruthy();
  });

  it("omits the eyedropper when unavailable", () => {
    render(<ColorPicker defaultValue="#0a6bd6" eyeDropper={false} />);
    expect(screen.queryByRole("button", { name: "Pick color" })).toBeNull();
  });

  it("commits a typed hex on Enter and rejects an invalid one", () => {
    const onValueChange = vi.fn();
    render(
      <ColorPicker defaultValue="#0a6bd6" onValueChange={onValueChange} />,
    );
    const hex = screen.getByLabelText("Hex color");
    fireEvent.change(hex, { target: { value: "ff0000" } });
    fireEvent.blur(hex);
    expect(onValueChange).toHaveBeenLastCalledWith(
      "#ff0000",
      expect.objectContaining({ phase: "commit" }),
    );
    fireEvent.change(hex, { target: { value: "nope" } });
    fireEvent.blur(hex);
    expect(hex.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("alert").textContent).toBe("Enter a valid color.");
  });

  it("accepts a pasted color in any syntax in the complete value field", () => {
    const onValueChange = vi.fn();
    render(
      <ColorPicker defaultValue="#000000" onValueChange={onValueChange} />,
    );
    const field = screen.getByLabelText("Color value");
    fireEvent.change(field, { target: { value: "rgb(255 0 0 / 50%)" } });
    fireEvent.blur(field);
    expect(onValueChange).toHaveBeenLastCalledWith(
      "rgba(255, 0, 0, 0.5)",
      expect.objectContaining({ phase: "commit" }),
    );
  });

  it("edits through the area with the keyboard and the pointer", () => {
    const onValueChange = vi.fn();
    render(
      <ColorPicker defaultValue="#ff0000" onValueChange={onValueChange} />,
    );
    const area = screen.getByRole("slider", { name: "Color area" });
    fireEvent.keyDown(area, { key: "ArrowLeft", shiftKey: true });
    expect(onValueChange).toHaveBeenLastCalledWith(
      "#ff1919",
      expect.objectContaining({ phase: "commit" }),
    );
    fireEvent.pointerDown(area, {
      pointerId: 1,
      button: 0,
      clientX: 0,
      clientY: 200,
    });
    fireEvent.pointerUp(area, { pointerId: 1, clientX: 0, clientY: 200 });
    expect(onValueChange).toHaveBeenLastCalledWith(
      "#000000",
      expect.objectContaining({ phase: "commit" }),
    );
  });

  it("keeps the hue of a color that has none", () => {
    const onValueChange = vi.fn();
    render(
      <ColorPicker defaultValue="#ff0000" onValueChange={onValueChange} />,
    );
    const area = screen.getByRole("slider", { name: "Color area" });
    fireEvent.keyDown(area, { key: "Home" });
    fireEvent.keyDown(area, { key: "End" });
    expect(onValueChange).toHaveBeenLastCalledWith(
      "#ff0000",
      expect.anything(),
    );
  });

  it("follows a controlled value from outside", () => {
    const { rerender } = render(<ColorPicker value="#0a6bd6" />);
    rerender(<ColorPicker value="#00ff00" />);
    expect((screen.getByLabelText("Hex color") as HTMLInputElement).value).toBe(
      "00FF00",
    );
  });

  it("lists the six formats and switches the channel fields", async () => {
    render(<ColorPicker defaultValue="#0a6bd6" defaultFormat="rgb" />);
    expect(screen.getByRole("textbox", { name: "Red" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Blue" })).toBeTruthy();
    expect(screen.queryByLabelText("Hex color")).toBeNull();
    cleanup();
    render(<ColorPicker defaultValue="#0a6bd6" defaultFormat="oklch" />);
    expect(screen.getByRole("textbox", { name: "Chroma" })).toBeTruthy();
    expect(
      (screen.getByRole("textbox", { name: "Lightness" }) as HTMLInputElement)
        .value,
    ).toBe("54.1");
    await act(async () => {});
  });

  it("copies the color", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    render(<ColorPicker defaultValue="#0a6bd6" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy color" }));
    });
    expect(writeText).toHaveBeenCalledWith("#0a6bd6");
  });

  it("changes opacity from the field", () => {
    const onValueChange = vi.fn();
    render(
      <ColorPicker defaultValue="#0a6bd6" onValueChange={onValueChange} />,
    );
    const opacity = screen.getByRole("textbox", { name: "Opacity" });
    fireEvent.change(opacity, { target: { value: "50" } });
    fireEvent.blur(opacity);
    expect(onValueChange).toHaveBeenLastCalledWith(
      "rgba(10, 107, 214, 0.5)",
      expect.objectContaining({ phase: "commit" }),
    );
  });
});

describe("ColorPicker hooks", () => {
  it("hides opacity when opaque", () => {
    render(<ColorPicker defaultValue="#0a6bd6" opaque eyeDropper={false} />);
    expect(screen.queryByRole("slider", { name: "Opacity" })).toBeNull();
  });

  it("makes the previous color a button that restores it", () => {
    const onRestorePrevious = vi.fn();
    render(
      <ColorPicker
        defaultValue="#0a6bd6"
        onRestorePrevious={onRestorePrevious}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Previous color" }));
    expect(onRestorePrevious).toHaveBeenCalledOnce();
  });

  it("draws an overlay inside the color area", () => {
    render(
      <ColorPicker
        defaultValue="#0a6bd6"
        areaOverlay={<i data-testid="overlay" />}
      />,
    );
    expect(screen.getByTestId("overlay")).toBeTruthy();
  });

  it("keeps an authored Display P3 color's digits and reports it as authored CSS", () => {
    const onValueChange = vi.fn();
    render(
      <ColorPicker
        defaultValue="color(display-p3 0.1234 0.5 0.9)"
        onValueChange={onValueChange}
      />,
    );
    const red = screen.getByLabelText("Red") as HTMLInputElement;
    expect(red.value).toBe("0.123");
    fireEvent.change(red, { target: { value: "0.25" } });
    fireEvent.blur(red);
    expect(onValueChange).toHaveBeenLastCalledWith(
      "color(display-p3 0.25 0.5 0.9)",
      expect.objectContaining({ notation: "display-p3" }),
    );
  });

  it("reports an OKLCH edit as oklch() and notes a color outside sRGB", async () => {
    const onValueChange = vi.fn();
    render(
      <ColorPicker
        defaultValue="oklch(70% 0.3 150)"
        onValueChange={onValueChange}
      />,
    );
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, "matches").mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      if (selector === ":focus-visible") return this === document.activeElement;
      return matches.call(this, selector);
    });
    act(() => screen.getByRole("img", { name: "New color" }).focus());
    expect((await screen.findByText(/^Outside sRGB\./)).textContent).toMatch(
      /^Outside sRGB\./,
    );
    const chroma = screen.getByLabelText("Chroma") as HTMLInputElement;
    fireEvent.change(chroma, { target: { value: "0.2" } });
    fireEvent.blur(chroma);
    expect(onValueChange).toHaveBeenLastCalledWith(
      "oklch(70% 0.2 150)",
      expect.objectContaining({ notation: "oklch" }),
    );
  });

  it("draws an unresolved token as hatching, not as a color", () => {
    render(
      <ColorPicker
        defaultValue="#0a6bd6"
        newUnresolved
        previousUnresolved
        onRestorePrevious={() => {}}
      />,
    );
    const next = screen.getByRole("img", { name: "New color" });
    expect(next.hasAttribute("data-unresolved")).toBe(true);
    expect(next.style.backgroundColor).toBe("");
    expect(
      (
        screen.getByRole("button", {
          name: "Previous color",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it("stays opaque sRGB when opaque: no opacity, no wide formats, no value field", () => {
    render(<ColorPicker defaultValue="#0a6bd6" opaque />);
    expect(screen.queryByRole("slider", { name: "Opacity" })).toBeNull();
    expect(screen.queryByLabelText("Color value")).toBeNull();
  });
});
