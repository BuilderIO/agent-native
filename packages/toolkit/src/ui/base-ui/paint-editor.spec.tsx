// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import {
  GradientEndpoint,
  GradientStop,
  GradientTrack,
  PaintColorField,
  PaintEditor,
  PaintGradientStops,
  type PaintColor,
  type PaintStop,
} from "./paint-editor.js";

afterEach(cleanup);

it("keeps the canvas handle controlled and reports editing keys within its range", () => {
  const onValueChange = vi.fn();
  const stop = (value: number) => (
    <GradientTrack
      layout="canvas"
      start={{ x: 0, y: 30 }}
      end={{ x: 140, y: 30 }}
    >
      <GradientStop
        layout="canvas"
        point={{ x: value, y: 44 }}
        color="red"
        value={value}
        aria-label="Middle stop"
        onValueChange={onValueChange}
      />
    </GradientTrack>
  );
  const { rerender } = render(stop(50));
  const handle = screen.getByRole("slider", { name: "Middle stop" });
  handle.focus();
  expect(handle.getAttribute("aria-valuemax")).toBe("100");
  fireEvent.keyDown(handle, { key: "ArrowRight" });
  expect(onValueChange).toHaveBeenLastCalledWith(51);
  expect(handle.getAttribute("aria-valuenow")).toBe("50");
  fireEvent.keyDown(handle, { key: "PageUp" });
  expect(onValueChange).toHaveBeenLastCalledWith(60);
  fireEvent.keyDown(handle, { key: "Home", ctrlKey: true });
  fireEvent.keyDown(handle, { key: "Home", isComposing: true });
  expect(onValueChange).toHaveBeenCalledTimes(2);
  rerender(stop(100));
  fireEvent.keyDown(handle, { key: "ArrowUp" });
  expect(onValueChange).toHaveBeenCalledTimes(2);
  fireEvent.keyDown(handle, { key: "Home" });
  expect(onValueChange).toHaveBeenLastCalledWith(0);
  expect(document.activeElement).toBe(handle);
});

it("lets the canvas endpoint reach 360 degrees and keeps disabled handles out of tab order", () => {
  const onValueChange = vi.fn();
  const { rerender } = render(
    <GradientEndpoint
      point={{ x: 140, y: 30 }}
      value={90}
      aria-label="Gradient end"
      onValueChange={onValueChange}
    />,
  );
  const handle = screen.getByRole("slider", { name: "Gradient end" });
  fireEvent.keyDown(handle, { key: "End" });
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(360);
  rerender(
    <GradientEndpoint
      point={{ x: 140, y: 30 }}
      value={90}
      aria-label="Gradient end"
      onValueChange={onValueChange}
      disabled
    />,
  );
  expect(handle.getAttribute("aria-disabled")).toBe("true");
  expect(handle.tabIndex).toBe(-1);
  fireEvent.keyDown(handle, { key: "Home" });
  expect(onValueChange).toHaveBeenCalledTimes(1);
});

it.each([true, false])(
  "discards an unmounted stop editor without rewriting removed stops (cancel handler %s)",
  (withHandler) => {
    const stops: PaintStop[] = [
      { id: "a", offset: 0, color: { value: "transparent" } },
      { id: "b", offset: 100, color: { value: "currentColor" } },
    ];
    const onChange = vi.fn();
    const cancel = vi.fn();
    const editor = render(
      <PaintGradientStops
        stops={stops}
        onChange={onChange}
        onCancelPreview={withHandler ? cancel : undefined}
      />,
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Stop position" }), {
      target: { value: "30" },
    });
    expect(onChange).toHaveBeenCalledWith(
      [{ ...stops[0], offset: 30 }, stops[1]],
      "preview",
    );
    onChange.mockClear();
    editor.unmount();
    expect(onChange).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledTimes(withHandler ? 1 : 0);
  },
);

it("restores a canceled stop preview without sending a commit to legacy consumers", () => {
  const onChange = vi.fn();
  const editor = (stops: readonly PaintStop[]) => (
    <PaintGradientStops stops={stops} onChange={onChange} />
  );
  const { rerender } = render(editor(three));
  const input = screen.getByRole("textbox", { name: "Stop position" });
  fireEvent.change(input, { target: { value: "30" } });
  expect(onChange).toHaveBeenCalledExactlyOnceWith(
    [{ ...three[0], offset: 30 }, three[1], three[2]],
    "preview",
  );
  rerender(editor(onChange.mock.calls[0][0]));
  fireEvent.keyDown(input, { key: "Escape" });
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(onChange).toHaveBeenLastCalledWith(three, "preview");
});

it("reports one cancellation and no history entry when an opacity preview is abandoned", async () => {
  const onEdit = vi.fn();
  const paint = {
    id: "1",
    kind: "solid" as const,
    color: { value: "red" },
    opacity: 100,
    visible: true,
  };
  const { unmount } = render(<PaintEditor value={[paint]} onEdit={onEdit} />);
  fireEvent.click(screen.getByRole("button", { name: /Edit Solid/i }));
  const field = await screen.findByRole("textbox", { name: "Opacity" });
  fireEvent.input(field, { target: { value: "25" } });
  fireEvent.keyDown(field, { key: "Escape" });
  unmount();
  expect(onEdit.mock.calls).toEqual([
    [{ phase: "preview", value: [{ ...paint, opacity: 25 }] }],
    [{ phase: "cancel" }],
  ]);
});

it("discards a literal draft when the host binds the field to a token", () => {
  const onChange = vi.fn();
  const field = (value: PaintColor) => (
    <PaintColorField value={value} onChange={onChange} />
  );
  const editor = render(field({ value: "red" }));
  const input = screen.getByRole<HTMLInputElement>("textbox");
  fireEvent.change(input, { target: { value: "blue" } });
  editor.rerender(field({ token: "ink", value: "black" }));
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.getByRole("combobox").textContent).toContain(
    "Unavailable token",
  );
  fireEvent.blur(input);
  editor.rerender(field({ value: "green" }));
  expect(screen.getByRole<HTMLInputElement>("textbox").value).toBe("green");
  expect(onChange).not.toHaveBeenCalled();
});

it.each([{ isComposing: true }, { keyCode: 229 }])(
  "keeps a color draft active during input-method confirmation or cancellation (%o)",
  (composition) => {
    const onChange = vi.fn();
    render(<PaintColorField value={{ value: "red" }} onChange={onChange} />);
    const input = screen.getByRole<HTMLInputElement>("textbox");
    input.focus();
    fireEvent.change(input, { target: { value: "blue" } });
    for (const key of ["Escape", "Enter"]) {
      expect(fireEvent.keyDown(input, { key, ...composition })).toBe(true);
      expect(document.activeElement).toBe(input);
      expect(input.value).toBe("blue");
    }
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.value).toBe("red");
  },
);

it("closes portaled paint controls and discards a preview when the panel locks", async () => {
  const onValueChange = vi.fn(),
    cancel = vi.fn();
  const { container } = render(
    <fieldset>
      <PaintEditor
        value={[
          {
            id: "ink",
            kind: "solid",
            visible: true,
            opacity: 100,
            color: { value: "red" },
          },
        ]}
        onValueChange={onValueChange}
        onCancelPreview={cancel}
      />
    </fieldset>,
  );
  const fieldset = container.querySelector("fieldset");
  if (!fieldset) throw new Error("Missing fieldset");
  const trigger = screen.getByRole("button", { name: /Edit Solid/i });
  fireEvent.click(trigger);
  const field = await screen.findByRole("textbox", { name: "Opacity" });
  fireEvent.input(field, { target: { value: "50" } });
  expect(onValueChange).toHaveBeenCalledTimes(1);
  await act(async () => {
    fieldset.disabled = true;
    fireEvent.input(field, { target: { value: "20" } });
    fireEvent.blur(field);
  });
  expect(onValueChange).toHaveBeenCalledTimes(1);
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("dialog")).toBeNull();
  await act(async () => {
    fieldset.disabled = false;
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Edit Solid/i }));
  expect(await screen.findByRole("dialog")).toBeTruthy();
});

const three: PaintStop[] = [
  { id: "a", offset: 0, color: { value: "red" } },
  { id: "b", offset: 50, color: { value: "green" } },
  { id: "c", offset: 100, color: { value: "blue" } },
];

function required<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("expected a value");
  return value;
}

it("removes the stop on Delete or double-click, keeping two stops", async () => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 200, 16),
  );
  const onChange = vi.fn();
  const { rerender } = render(
    <PaintGradientStops stops={three} onChange={onChange} />,
  );
  const thumb = required((await screen.findAllByRole("slider"))[1]);
  fireEvent.keyDown(thumb, { key: "Delete" });
  expect(onChange).toHaveBeenLastCalledWith([three[0], three[2]], "commit");
  fireEvent.doubleClick(required(screen.getAllByRole("slider")[2]));
  expect(onChange).toHaveBeenLastCalledWith([three[0], three[1]], "commit");
  onChange.mockClear();
  rerender(
    <PaintGradientStops
      stops={[required(three[0]), required(three[2])]}
      onChange={onChange}
    />,
  );
  fireEvent.keyDown(required(screen.getAllByRole("slider")[0]), {
    key: "Backspace",
  });
  expect(onChange).not.toHaveBeenCalled();
});

it("adds a stop where the bar is pressed and reports the selected stop", () => {
  const onChange = vi.fn();
  const onSelected = vi.fn();
  const { container } = render(
    <PaintGradientStops
      stops={three}
      createId={() => "new"}
      onChange={onChange}
      onSelectedStopChange={onSelected}
      renderStop={(stop) => <output>{stop.id}</output>}
    />,
  );
  const control = required(
    container.querySelector(".paint-editor-stops [data-orientation]")
      ?.firstElementChild,
  );
  vi.spyOn(control, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 200, 16),
  );
  fireEvent.pointerDown(control, { button: 0, clientX: 150 });
  const [next, phase] = required(onChange.mock.calls.at(-1));
  expect(phase).toBe("commit");
  expect(next.map((s: PaintStop) => [s.id, s.offset])).toEqual([
    ["a", 0],
    ["b", 50],
    ["new", 75],
    ["c", 100],
  ]);
  expect(onSelected).toHaveBeenLastCalledWith("new");
  expect(screen.getByText("a")).toBeTruthy();
});

it("places a pressed stop between the pins' centers and insets the ramp the same way", () => {
  const onChange = vi.fn();
  const { container } = render(
    <PaintGradientStops
      stops={three}
      createId={() => "new"}
      onChange={onChange}
      renderStop={(stop) => <output>{stop.id}</output>}
    />,
  );
  const control = required(
    container.querySelector(".paint-editor-stops [data-orientation]")
      ?.firstElementChild,
  );
  vi.spyOn(control, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 200, 16),
  );
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(20);
  fireEvent.pointerDown(control, { button: 0, clientX: 100 });
  const [next] = required(onChange.mock.calls.at(-1));
  expect(next.map((s: PaintStop) => s.offset)).toEqual([0, 50, 50, 100]);
  const track = required(
    container.querySelector<HTMLElement>(".paint-editor-gradient"),
  );
  expect(track.style.getPropertyValue("--paint-editor-gradient")).toContain(
    "var(--paint-editor-gradient-inset)",
  );
  vi.restoreAllMocks();
});
