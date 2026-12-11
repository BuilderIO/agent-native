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
  await act(async () =>
    press(screen.getByRole("combobox", { name: "Weight" })),
  );
  await screen.findByRole("listbox");
  return { onValueChange };
}

const optionNames = () =>
  screen.getAllByRole("option").map((option) => option.textContent);

// oracle-change: one list, weights then a separator and the tokens, instead of Weights and Tokens tabs
it("lists the weights, then the tokens after a separator, with Detach first when bound", async () => {
  await openPicker({ value: "700" });
  expect(optionNames()).toEqual([
    "Regular 400",
    "Bold 700",
    "font-weight-bold700",
  ]);
  expect(screen.getByRole("group", { name: "Tokens" })).toBeTruthy();
  expect(screen.queryByText("Tokens")).toBeNull();
  expect(screen.getByRole("option", { selected: true }).textContent).toBe(
    "Bold 700",
  );
  cleanup();

  const onDetach = vi.fn();
  const { onValueChange } = await openPicker({
    value: "var(--font-weight-bold)",
    onDetach,
  });
  expect(optionNames()).toEqual([
    "Regular 400",
    "Bold 700",
    "Detach token",
    "font-weight-bold700",
  ]);
  expect(screen.getByRole("option", { selected: true }).textContent).toBe(
    "font-weight-bold700",
  );
  await act(async () =>
    press(screen.getByRole("option", { name: "Detach token" })),
  );
  expect(onDetach).toHaveBeenCalledTimes(1);
  expect(onValueChange).not.toHaveBeenCalled();
});

it("names the bound token on its trigger and writes var() on choose", async () => {
  const { onValueChange } = await openPicker({ value: "400" });
  await act(async () =>
    press(screen.getByRole("option", { name: /font-weight-bold/ })),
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
  // oracle-change: a bound weight shows a chip with the weight it resolves to, not the token name
  expect(screen.getByRole("combobox", { name: "Weight" }).textContent).toBe(
    "Bold 700",
  );
});

it("says when tokens are loading or failed", async () => {
  await openPicker({ tokens: { status: "loading" } });
  const loading = screen.getByRole("option", { name: "Loading tokens" });
  expect(loading.getAttribute("aria-disabled")).toBe("true");
  cleanup();
  await openPicker({ tokens: { status: "error" } });
  expect(
    screen.getByRole("option", { name: "Couldn't load tokens." }),
  ).toBeTruthy();
});

it("lists no tokens row, and no separator, when the design has no weight tokens", async () => {
  await openPicker({ tokens: { status: "ready", tokens: [] } });
  expect(optionNames()).toEqual(["Regular 400", "Bold 700"]);
  expect(document.querySelectorAll(".select-separator")).toHaveLength(0);
});

it("draws a separator above an option that starts a section", async () => {
  await openPicker({
    tokens: undefined,
    options: [
      { value: "400", label: "Regular" },
      { value: "400 italic", label: "Regular Italic", separatorBefore: true },
    ],
  });
  expect(document.querySelectorAll(".select-separator")).toHaveLength(1);
});
