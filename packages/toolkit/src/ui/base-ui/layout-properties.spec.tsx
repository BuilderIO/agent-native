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
  evaluateRelativeEdit,
  LayoutDimensions,
  PropertyNumber,
  resizeLayout,
} from "./layout-properties.js";

afterEach(cleanup);
it("applies the same relative duration to each original and rejects invalid math", () => {
  const options = { min: 1, max: 30, unit: "s" };
  expect(
    [8, 14, 29].map(
      (value) => evaluateRelativeEdit("Mixed+2s", value, options)?.value,
    ),
  ).toEqual([10, 16, 30]);
  expect(evaluateRelativeEdit("Mixed/0", 8, options)).toBeNull();
});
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
    commitText: (text: string) => void;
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

it("commits text handed to its api as if it were typed", () => {
  const apiRef = { current: null } as React.MutableRefObject<null | {
    resetDraft: () => void;
    commitText: (text: string) => void;
    focus: () => void;
    blur: () => void;
  }>;
  const onEdit = vi.fn();
  render(
    <PropertyNumber
      label="Width"
      value={40}
      onEdit={onEdit}
      expressions={{}}
      apiRef={apiRef}
    />,
  );
  act(() => apiRef.current?.commitText("45"));
  expect(onEdit).toHaveBeenCalledWith(
    expect.objectContaining({ phase: "commit", value: 45 }),
  );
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

it.each([
  ["+2", 22],
  ["*0.75", 15],
  ["*1.125", 23],
  ["*2+3", 43],
  ["/2", 10],
])(
  "evaluates %s before applying the field's bounds and precision",
  (text, expected) => {
    const onEdit = vi.fn();
    render(
      <PropertyNumber
        label="Duration"
        value={20}
        min={10}
        max={50}
        expressions={{ precision: 0 }}
        onEdit={onEdit}
      />,
    );
    typeAndLeave(screen.getByRole("textbox"), text);
    expect(onEdit.mock.calls).toEqual([
      [{ phase: "commit", value: expected, source: "commit" }],
    ]);
    expect(
      evaluateRelativeEdit("Mixed" + text, 20, {
        min: 10,
        max: 50,
        precision: 0,
      })?.value,
    ).toBe(expected);
  },
);

it("rounds mixed and single expression ties the same way", () => {
  expect(evaluateRelativeEdit("Mixed-0.5", -1, { precision: 0 })?.value).toBe(
    -2,
  );
});

function nudgeRelativeDraft(value: number | null) {
  const onEdit = vi.fn(),
    onRelativeEdit = vi.fn();
  render(
    <PropertyNumber
      label="Width"
      value={value}
      expressions={{}}
      onEdit={onEdit}
      onRelativeEdit={onRelativeEdit}
    />,
  );
  const field = screen.getByRole("textbox");
  act(() => field.focus());
  fireEvent.input(field, { target: { value: "*2" } });
  fireEvent.keyDown(field, { key: "ArrowUp" });
  fireEvent.blur(field);
  return { onEdit, onRelativeEdit };
}

it("nudges a mixed relative draft once before blur", () => {
  const { onEdit, onRelativeEdit } = nudgeRelativeDraft(null);
  expect(onEdit).not.toHaveBeenCalled();
  expect(onRelativeEdit).toHaveBeenCalledTimes(1);
  const edit = onRelativeEdit.mock.calls.at(0)?.[0];
  expect(edit.delta).toBeUndefined();
  expect(
    [10, 20].map((n) => evaluateRelativeEdit(edit.expression, n)?.value),
  ).toEqual([21, 41]);
});

it("nudges a single relative draft once before blur", () => {
  const { onEdit, onRelativeEdit } = nudgeRelativeDraft(20);
  expect(onRelativeEdit).not.toHaveBeenCalled();
  expect(onEdit.mock.calls).toEqual([
    [{ phase: "commit", value: 41, source: "keyboard" }],
  ]);
});

it("nudges an absolute draft on a mixed selection as one replacement", () => {
  const onEdit = vi.fn(),
    onRelativeEdit = vi.fn();
  render(
    <PropertyNumber
      label="Width"
      value={null}
      expressions={{}}
      onEdit={onEdit}
      onRelativeEdit={onRelativeEdit}
    />,
  );
  const field = screen.getByRole("textbox");
  fireEvent.input(field, { target: { value: "12" } });
  fireEvent.keyDown(field, { key: "ArrowDown" });
  fireEvent.blur(field);
  expect(onEdit.mock.calls).toEqual([
    [{ phase: "commit", value: 11, source: "keyboard" }],
  ]);
  expect(onRelativeEdit).not.toHaveBeenCalled();
});

it.each([20, null])(
  "rejects invalid drafts without nudging the old value (value %s)",
  (value) => {
    const onEdit = vi.fn(),
      onRelativeEdit = vi.fn(),
      onInvalidExpression = vi.fn();
    render(
      <PropertyNumber
        label="Width"
        value={value}
        expressions={{}}
        onEdit={onEdit}
        onRelativeEdit={onRelativeEdit}
        onInvalidExpression={onInvalidExpression}
      />,
    );
    const field = screen.getByRole<HTMLInputElement>("textbox");
    act(() => field.focus());
    fireEvent.input(field, { target: { value: "/0" } });
    fireEvent.keyDown(field, { key: "ArrowUp" });
    expect(field.value).toBe("/0");
    fireEvent.keyDown(field, { key: "Enter" });
    expect(onInvalidExpression).toHaveBeenCalledWith("/0");
    expect(onEdit).not.toHaveBeenCalled();
    expect(onRelativeEdit).not.toHaveBeenCalled();
  },
);

it("skips keyboard edits for read-only fields and nudges beyond the limit", () => {
  const onEdit = vi.fn();
  const props = { label: "Width", value: 20, max: 20, expressions: {}, onEdit };
  const view = render(<PropertyNumber {...props} readOnly />);
  fireEvent.keyDown(screen.getByRole("textbox"), { key: "ArrowDown" });
  view.rerender(<PropertyNumber {...props} />);
  fireEvent.keyDown(screen.getByRole("textbox"), { key: "ArrowUp" });
  expect(onEdit).not.toHaveBeenCalled();
});

it("preserves input hints alongside an invalid edit and never references a missing message", () => {
  const props = {
    label: "Width",
    value: 20,
    error: "Too wide",
    inputProps: { "aria-describedby": "hint", "aria-invalid": false },
    onEdit: vi.fn(),
  };
  const view = render(<PropertyNumber {...props} />);
  const field = screen.getByRole("textbox");
  expect(field.getAttribute("aria-invalid")).toBe("true");
  expect(field.getAttribute("aria-describedby")).toBe(
    "hint " + screen.getByRole("alert").id,
  );
  view.rerender(<PropertyNumber {...props} bare />);
  expect(screen.getByRole("textbox").getAttribute("aria-describedby")).toBe(
    "hint",
  );
});

it("keeps an explicit x relative to each selected original", () => {
  const onEdit = vi.fn(),
    onRelativeEdit = vi.fn();
  render(
    <PropertyNumber
      label="Width"
      value={null}
      expressions={{}}
      onEdit={onEdit}
      onRelativeEdit={onRelativeEdit}
    />,
  );
  typeAndLeave(screen.getByRole("textbox"), "x * 2");
  expect(onEdit).not.toHaveBeenCalled();
  expect(onRelativeEdit).toHaveBeenCalledWith({ expression: "Mixed* 2" });
});

it("discards an invalid expression on Escape and releases its API on unmount", () => {
  const onEdit = vi.fn(),
    onInvalidExpression = vi.fn();
  const apiRef = { current: null };
  const view = render(
    <PropertyNumber
      label="Width"
      value={20}
      expressions={{}}
      onEdit={onEdit}
      apiRef={apiRef}
      onInvalidExpression={onInvalidExpression}
    />,
  );
  const field = screen.getByRole<HTMLInputElement>("textbox");
  act(() => field.focus());
  fireEvent.change(field, { target: { value: "/0" } });
  fireEvent.keyDown(field, { key: "Escape" });
  const restored = screen.getByRole<HTMLInputElement>("textbox");
  expect(restored.value).toBe("20");
  expect(document.activeElement).toBe(restored);
  fireEvent.blur(restored);
  expect(onInvalidExpression).not.toHaveBeenCalled();
  expect(onEdit).not.toHaveBeenCalled();
  view.unmount();
  expect(apiRef.current).toBeNull();
});

it("ignores a blur immediately following an ancestor lock", () => {
  const onEdit = vi.fn();
  const view = render(
    <fieldset>
      <PropertyNumber
        label="Width"
        value={20}
        expressions={{}}
        onEdit={onEdit}
      />
    </fieldset>,
  );
  const field = screen.getByRole("textbox");
  act(() => field.focus());
  fireEvent.input(field, { target: { value: "40" } });
  const fieldset = view.container.querySelector("fieldset");
  if (!fieldset) throw new Error("Missing fieldset");
  fieldset.disabled = true;
  fireEvent.blur(field);
  expect(onEdit).not.toHaveBeenCalled();
});

it("applies the nudge before the final bounds check, like a mixed edit", () => {
  const onEdit = vi.fn();
  render(
    <PropertyNumber
      label="Width"
      value={20}
      min={10}
      expressions={{}}
      onEdit={onEdit}
    />,
  );
  const field = screen.getByRole("textbox");
  fireEvent.input(field, { target: { value: "*0.25" } });
  fireEvent.keyDown(field, { key: "ArrowUp" });
  expect(onEdit.mock.calls).toEqual([
    [{ phase: "commit", value: 10, source: "keyboard" }],
  ]);
});
