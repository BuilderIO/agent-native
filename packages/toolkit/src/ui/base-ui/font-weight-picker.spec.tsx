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
  FontWeightPicker,
  type FontWeightPickerProps,
} from "./font-weight-picker.js";

afterEach(cleanup);

const options = [
  { value: "400", label: "Regular 400" },
  { value: "700", label: "Bold 700" },
];

const tokens: FontWeightPickerProps["tokens"] = {
  status: "ready",
  tokens: [
    { name: "font-weight-bold", cssVar: "--font-weight-bold", value: "700" },
  ],
};

function press(element: Element) {
  fireEvent.pointerDown(element, { pointerType: "mouse", button: 0 });
  fireEvent.mouseDown(element, { button: 0 });
  fireEvent.pointerUp(element, { pointerType: "mouse", button: 0 });
  fireEvent.mouseUp(element, { button: 0 });
  fireEvent.click(element, { button: 0 });
}

async function openPicker(props: Partial<FontWeightPickerProps>) {
  const onValueChange = vi.fn();
  render(
    <FontWeightPicker
      aria-label="Weight"
      value="400"
      options={options}
      tokens={tokens}
      onValueChange={onValueChange}
      {...props}
    />,
  );
  await act(async () => press(screen.getByRole("button", { name: "Weight" })));
  return { onValueChange };
}

const optionNames = () =>
  screen.getAllByRole("option").map((option) => option.textContent);

it("opens on Weights for a plain weight and on Tokens for a bound one", async () => {
  await openPicker({ value: "700" });
  expect(optionNames()).toEqual(["Regular 400", "Bold 700"]);
  expect(screen.getByRole("option", { selected: true }).textContent).toBe(
    "Bold 700",
  );
  cleanup();

  await openPicker({ value: "var(--font-weight-bold)", onDetach: vi.fn() });
  expect(optionNames()).toEqual(["Detach token", "font-weight-bold700"]);
  expect(screen.getByRole("option", { selected: true }).textContent).toBe(
    "font-weight-bold700",
  );
});

it("names the bound token on its trigger and writes var() on choose", async () => {
  const { onValueChange } = await openPicker({ value: "400" });
  await act(async () => press(screen.getByRole("button", { name: "Tokens" })));
  await act(async () =>
    fireEvent.click(screen.getByRole("option", { name: /font-weight-bold/ })),
  );
  expect(onValueChange).toHaveBeenCalledWith("var(--font-weight-bold)");
  cleanup();

  render(
    <FontWeightPicker
      aria-label="Weight"
      value="var(--font-weight-bold)"
      options={options}
      tokens={tokens}
      onValueChange={vi.fn()}
    />,
  );
  expect(screen.getByRole("button", { name: "Weight" }).textContent).toBe(
    "font-weight-bold",
  );
});

it("moves with the arrow keys and chooses with Enter", async () => {
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
  const { onValueChange } = await openPicker({ value: "400" });
  const list = screen.getByRole("listbox");
  fireEvent.keyDown(list, { key: "ArrowDown" });
  fireEvent.keyDown(list, { key: "Enter" });
  expect(onValueChange).toHaveBeenCalledWith("700");
});
