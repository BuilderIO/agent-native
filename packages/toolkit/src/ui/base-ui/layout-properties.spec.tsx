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
  LayoutDimensions,
  PropertyNumber,
  resizeLayout,
} from "./layout-properties.js";

afterEach(cleanup);
it("cancels pending work when a replacement selection unmounts its property input", () => {
  const first = vi.fn(),
    second = vi.fn();
  const view = render(
    <PropertyNumber key="a" label="Width" value={40} onEdit={first} />,
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Width" }), {
    target: { value: "90" },
  });
  expect(first).toHaveBeenLastCalledWith({ phase: "preview", value: 90 });
  view.rerender(
    <PropertyNumber key="b" label="Width" value={90} onEdit={second} />,
  );
  expect(first).toHaveBeenLastCalledWith({ phase: "cancel" });
  expect(second).not.toHaveBeenCalled();
});
it("keeps the visible numeric field and its text selection focused after Escape", () => {
  const onEdit = vi.fn();
  render(<PropertyNumber label="Width" value={123} onEdit={onEdit} />);
  const getInput = () =>
    screen.getByRole<HTMLInputElement>("textbox", { name: "Width" });
  const input = getInput();
  act(() => input.focus());
  fireEvent.input(input, { target: { value: "4567" } });
  input.setSelectionRange(1, 4, "backward");
  fireEvent.keyDown(input, { key: "Escape" });

  const restored = getInput();
  expect(restored.value).toBe("123");
  expect(restored.id).toBe(input.id);
  expect(document.activeElement).toBe(restored);
  expect([
    restored.selectionStart,
    restored.selectionEnd,
    restored.selectionDirection,
  ]).toEqual([1, 3, "backward"]);
  expect(onEdit).toHaveBeenLastCalledWith({ phase: "cancel" });
});

it.each(["readOnly", "disabled"] as const)(
  "discards a typed preview when the field becomes %s",
  (mode) => {
    const onEdit = vi.fn();
    const props = { label: "Width", value: 40, onEdit };
    const view = render(<PropertyNumber {...props} />);
    const field = () =>
      screen.getByRole<HTMLInputElement>("textbox", { name: "Width" });
    act(() => field().focus());
    fireEvent.input(field(), { target: { value: "90" } });
    view.rerender(<PropertyNumber {...props} {...{ [mode]: true }} />);
    expect(onEdit.mock.calls.map(([edit]) => edit)).toEqual([
      { phase: "preview", value: 90 },
      { phase: "cancel" },
    ]);
    expect(field().value).toBe("40");
    expect(document.activeElement === field()).toBe(mode === "readOnly");
    view.rerender(<PropertyNumber {...props} />);
    fireEvent.blur(field());
    expect(onEdit).toHaveBeenCalledTimes(2);
  },
);

it("cancels a nested field edit when an ancestor fieldset locks, respecting the first legend", async () => {
  const edit = vi.fn(),
    editLegend = vi.fn();
  const { container } = render(
    <fieldset>
      <legend>
        <PropertyNumber label="Scale" value={1} onEdit={editLegend} />
      </legend>
      <fieldset>
        <PropertyNumber label="Width" value={40} onEdit={edit} />
      </fieldset>
    </fieldset>,
  );
  const outer = container.querySelector("fieldset");
  if (!outer) throw new Error("Missing outer fieldset");
  const width = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Width",
  });
  act(() => width.focus());
  fireEvent.input(width, { target: { value: "90" } });
  await act(async () => {
    outer.disabled = true;
  });
  expect(edit.mock.calls.map(([change]) => change)).toEqual([
    { phase: "preview", value: 90 },
    { phase: "cancel" },
  ]);
  expect(screen.getByRole("textbox", { name: "Width" })).toHaveProperty(
    "value",
    "40",
  );
  outer.disabled = false;
  const scale = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Scale",
  });
  act(() => scale.focus());
  fireEvent.input(scale, { target: { value: "2" } });
  await act(async () => {
    outer.disabled = true;
  });
  expect(scale.value).toBe("2");
  expect(editLegend).toHaveBeenCalledTimes(1);
});

it("clamps a locked resize against both axes without discarding unrelated properties", () => {
  const initial = {
    id: "nav",
    width: 60,
    height: 30,
    aspectRatio: 2,
    padding: 8,
  };
  const limits = { min: 20, max: 100 };
  expect(resizeLayout(initial, { axis: "width", value: 26 }, limits)).toEqual({
    ...initial,
    width: 40,
    height: 20,
  });
  expect(resizeLayout(initial, { axis: "height", value: 80 }, limits)).toEqual({
    ...initial,
    width: 100,
    height: 50,
  });
  expect(
    resizeLayout(
      { ...initial, aspectRatio: null },
      { axis: "height", value: 80 },
      limits,
    ),
  ).toEqual({ ...initial, aspectRatio: null, height: 80 });
});

it("only offers a new ratio lock when both axes can fit the configured limits", () => {
  const props = {
    width: 401,
    height: 100,
    locked: false,
    limits: { min: 25, max: 100 },
    onLockChange: vi.fn(),
    onEdit: vi.fn(),
  };
  const view = render(<LayoutDimensions {...props} />);
  const lock = screen.getByRole("button", { name: "Lock aspect ratio" });
  fireEvent.click(lock);
  expect(props.onLockChange).not.toHaveBeenCalled();
  view.rerender(<LayoutDimensions {...props} width={400} />);
  fireEvent.click(lock);
  expect(props.onLockChange.mock.lastCall?.[0]).toBe(true);
  view.rerender(<LayoutDimensions {...props} locked />);
  fireEvent.click(lock);
  expect(props.onLockChange.mock.lastCall?.[0]).toBe(false);
});

it("keeps locked dimensions finite at the representable limits of a tall frame", () => {
  const frame = {
    width: Number.MIN_VALUE,
    height: 1,
    aspectRatio: Number.MIN_VALUE,
  };
  expect(resizeLayout(frame, { axis: "height", value: 2 })).toEqual({
    ...frame,
    width: 2 * Number.MIN_VALUE,
    height: 2,
  });
});

it("accepts the exact limit ratio from either resize handle", () => {
  const frame = { width: 9, height: 7, aspectRatio: 9 / 7 };
  for (const axis of ["width", "height"] as const) {
    expect(resizeLayout(frame, { axis, value: 8 }, { min: 7, max: 9 })).toBe(
      frame,
    );
  }
});

it("preserves the property draft when its host consumes Enter or Escape", () => {
  const onEdit = vi.fn();
  render(
    <div onKeyDownCapture={(event) => event.preventDefault()}>
      <PropertyNumber label="Width" value={40} onEdit={onEdit} />
    </div>,
  );
  const input = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Width",
  });
  act(() => input.focus());
  fireEvent.input(input, { target: { value: "91" } });
  for (const key of ["Enter", "Escape"]) {
    fireEvent.keyDown(input, { key });
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe("91");
  }
  expect(onEdit.mock.calls).toEqual([[{ phase: "preview", value: 91 }]]);
});

function typeAndLeave(input: HTMLElement, text: string) {
  act(() => input.focus());
  fireEvent.change(input, { target: { value: text } });
  fireEvent.blur(input);
}

it.each([
  ["+10", 50],
  ["-5", 35],
  ["*2", 80],
  ["/2", 20],
  ["10+5", 15],
])("reads %s as an expression and commits %d", (text, expected) => {
  const onEdit = vi.fn();
  render(
    <PropertyNumber
      label="Width"
      value={40}
      onEdit={onEdit}
      expressions={{}}
    />,
  );
  typeAndLeave(screen.getByRole("textbox", { name: "Width" }), text);
  expect(onEdit.mock.calls.map(([edit]) => edit)).toEqual([
    { phase: "commit", value: expected, source: "commit" },
  ]);
});

it("shows its unit, reads it back, and leaves a bare operator without one alone", () => {
  const onEdit = vi.fn();
  render(
    <PropertyNumber
      label="Angle"
      value={90}
      onEdit={onEdit}
      expressions={{ unit: "deg", displayUnit: "°" }}
    />,
  );
  const input = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Angle",
  });
  expect(input.value).toBe("90°");
  typeAndLeave(input, "+45°");
  expect(onEdit).toHaveBeenCalledWith({
    phase: "commit",
    value: 135,
    source: "commit",
  });
});

it("lets a field opt out of relative minus so a negative number types as itself", () => {
  const onEdit = vi.fn();
  render(
    <PropertyNumber
      label="X"
      value={40}
      onEdit={onEdit}
      expressions={{ relativeOperators: "+*/" }}
    />,
  );
  typeAndLeave(screen.getByRole("textbox", { name: "X" }), "-5");
  expect(onEdit).toHaveBeenCalledWith({
    phase: "commit",
    value: -5,
    source: "commit",
  });
});

it("shows a mixed value as its placeholder and commits the first thing typed", () => {
  const onEdit = vi.fn();
  render(
    <PropertyNumber
      label="Radius"
      value={null}
      placeholder="Mixed"
      onEdit={onEdit}
      expressions={{}}
    />,
  );
  const input = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Radius",
  });
  expect(input.value).toBe("");
  expect(input.placeholder).toBe("Mixed");
  typeAndLeave(input, "12");
  expect(onEdit).toHaveBeenCalledWith({
    phase: "commit",
    value: 12,
    source: "commit",
  });
});

it("hands a relative expression on a mixed value to the host, with a nudge's distance", () => {
  const onEdit = vi.fn();
  const onRelativeEdit = vi.fn();
  render(
    <PropertyNumber
      label="Radius"
      value={null}
      placeholder="Mixed"
      onEdit={onEdit}
      onRelativeEdit={onRelativeEdit}
      expressions={{}}
    />,
  );
  const input = screen.getByRole("textbox", { name: "Radius" });
  typeAndLeave(input, "*2");
  expect(onRelativeEdit).toHaveBeenLastCalledWith({ expression: "Mixed*2" });
  typeAndLeave(input, "Mixed+3");
  expect(onRelativeEdit).toHaveBeenLastCalledWith({ expression: "Mixed+3" });
  fireEvent.keyDown(input, { key: "ArrowUp", shiftKey: true });
  expect(onRelativeEdit).toHaveBeenLastCalledWith({
    expression: "Mixed+(10)",
    delta: 10,
  });
  expect(onEdit).not.toHaveBeenCalled();
});

it("nudges from what it shows with the arrow keys by its step, ten with Shift and a tenth with Alt", () => {
  const onEdit = vi.fn();
  render(
    <PropertyNumber
      label="Width"
      value={40}
      step={2}
      onEdit={onEdit}
      expressions={{}}
    />,
  );
  const input = screen.getByRole("textbox", { name: "Width" });
  fireEvent.keyDown(input, { key: "ArrowUp" });
  fireEvent.keyDown(input, { key: "ArrowDown", shiftKey: true });
  fireEvent.keyDown(input, { key: "ArrowUp", altKey: true });
  expect(onEdit.mock.calls.map(([edit]) => edit)).toEqual([
    { phase: "commit", value: 42, source: "keyboard" },
    { phase: "commit", value: 22, source: "keyboard" },
    { phase: "commit", value: 22.2, source: "keyboard", altKey: true },
  ]);
});

it("hands typed text to onTextCommit instead of parsing it, and shows what it accepts", () => {
  const onEdit = vi.fn();
  const onTextCommit = vi.fn((text: string) =>
    text === "auto"
      ? ({ accepted: true, displayValue: "Auto" } as const)
      : ({ accepted: false } as const),
  );
  const onDraftChange = vi.fn();
  render(
    <PropertyNumber
      label="Line height"
      value={20}
      textValue="Auto"
      onEdit={onEdit}
      expressions={{}}
      onTextCommit={onTextCommit}
      onDraftChange={onDraftChange}
    />,
  );
  const input = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Line height",
  });
  expect(input.value).toBe("Auto");
  typeAndLeave(input, "huge");
  expect(onDraftChange).toHaveBeenCalledWith("huge");
  expect(onTextCommit).toHaveBeenCalledWith("huge");
  expect(input.value).toBe("Auto");
  typeAndLeave(input, "auto");
  expect(onTextCommit).toHaveBeenLastCalledWith("auto");
  expect(onEdit).not.toHaveBeenCalled();
});

it("drops a typed draft on Escape and through its api", () => {
  const apiRef = { current: null } as React.MutableRefObject<null | {
    resetDraft: () => void;
    focus: () => void;
    blur: () => void;
  }>;
  render(
    <PropertyNumber
      label="Width"
      value={40}
      onEdit={vi.fn()}
      expressions={{}}
      apiRef={apiRef}
    />,
  );
  const input = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Width",
  });
  act(() => input.focus());
  fireEvent.change(input, { target: { value: "99" } });
  expect(input.value).toBe("99");
  act(() => apiRef.current?.resetDraft());
  expect(
    screen.getByRole<HTMLInputElement>("textbox", { name: "Width" }).value,
  ).toBe("40");
});

it("renders its field alone when bare", () => {
  const { container } = render(
    <PropertyNumber label="Width" value={40} onEdit={vi.fn()} bare />,
  );
  expect(container.querySelector(".inspector-field")).toBeNull();
  expect(container.firstElementChild?.classList.contains("number-field")).toBe(
    true,
  );
});

it("scrubs from the live value when the owner applies previews elsewhere and keeps its value prop", () => {
  const onEdit = vi.fn();
  render(
    <PropertyNumber
      label="Gap"
      value={120}
      prefix="Gap"
      expressions={{}}
      onEdit={onEdit}
    />,
  );
  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Gap" });
  const area = input
    .closest(".number-field")
    ?.querySelector<HTMLElement>(".number-field-scrub-area");
  if (!area) throw new Error("no scrub area");
  const scrub = (movementX: number) => {
    const move = new PointerEvent("pointermove", { bubbles: true });
    Object.defineProperty(move, "movementX", {
      value: movementX,
      configurable: true,
    });
    Object.defineProperty(move, "movementY", { value: 0 });
    act(() => {
      window.dispatchEvent(move);
    });
  };
  act(() => {
    fireEvent.pointerDown(area, { pointerType: "mouse", button: 0 });
  });
  scrub(2.75);
  expect(input.value).toBe("122");
  scrub(3.25);
  expect(input.value).toBe("126");
  scrub(-10);
  expect(input.value).toBe("116");
  act(() => {
    window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
  });
  expect(onEdit.mock.calls.map(([edit]) => [edit.phase, edit.value])).toEqual([
    ["preview", 122],
    ["preview", 126],
    ["preview", 116],
    ["commit", 116],
  ]);
});
