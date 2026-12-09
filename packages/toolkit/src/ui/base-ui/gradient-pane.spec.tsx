// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  GradientPane,
  type GradientPaneValue,
  nearestStopId,
  nextStopPosition,
  parseStopPositionDraft,
} from "./gradient-pane.js";

afterEach(cleanup);

const value: GradientPaneValue = {
  kind: "linear",
  angle: 90,
  stops: [
    { id: "a", color: "#171717", position: 0 },
    { id: "b", color: "#0a6bd6", position: 100 },
  ],
};

function pane(props: Partial<React.ComponentProps<typeof GradientPane>> = {}) {
  return (
    <GradientPane
      value={value}
      onChange={() => {}}
      selectedStopId="a"
      onSelectedStopChange={() => {}}
      {...props}
    />
  );
}

describe("GradientPane", () => {
  it("has a row per stop with its position and color", () => {
    render(pane());
    const rows = document.querySelectorAll("[data-stop-row]");
    expect(rows).toHaveLength(2);
    expect(
      (screen.getAllByLabelText("Stop color")[1] as HTMLInputElement).value,
    ).toBe("0A6BD6");
    expect(
      (screen.getAllByLabelText("Stop position")[1] as HTMLInputElement).value,
    ).toBe("100");
  });

  it("adds a stop halfway across the widest gap and commits", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    const onSelected = vi.fn();
    render(pane({ onChange, onCommit, onSelectedStopChange: onSelected }));
    fireEvent.click(screen.getByRole("button", { name: "Add stop" }));
    const next = onChange.mock.calls.at(-1)?.[0] as GradientPaneValue;
    expect(next.stops).toHaveLength(3);
    expect(next.stops.at(-1)?.position).toBe(50);
    expect(onSelected).toHaveBeenCalledOnce();
    expect(onCommit).toHaveBeenCalledOnce();
  });

  it("keeps two stops: the last pair cannot be removed", () => {
    render(pane());
    for (const button of screen.getAllByRole("button", {
      name: "Remove stop",
    }))
      expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it("commits a typed hex color, keeping the stop's opacity", () => {
    const onChange = vi.fn();
    const onCommit = vi.fn();
    render(pane({ onChange, onCommit }));
    const field = screen.getAllByLabelText("Stop color")[0] as HTMLInputElement;
    fireEvent.change(field, { target: { value: "ff0000" } });
    fireEvent.blur(field);
    const next = onChange.mock.calls.at(-1)?.[0] as GradientPaneValue;
    expect(next.stops[0]?.color).toBe("#ff0000");
    expect(onCommit).toHaveBeenCalledOnce();
  });

  it("offers the type select only for more than one kind", () => {
    const { rerender } = render(pane());
    expect(
      screen.queryByRole("combobox", { name: "Gradient type" }),
    ).toBeNull();
    rerender(pane({ kinds: ["linear", "radial"], onKindChange: () => {} }));
    expect(
      screen.getByRole("combobox", { name: "Gradient type" }),
    ).toBeTruthy();
  });

  it("leaves out the type and settings for a list of stops only", () => {
    render(pane({ stopsOnly: true, kinds: ["linear", "radial"] }));
    expect(
      screen.queryByRole("combobox", { name: "Gradient type" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Gradient settings" }),
    ).toBeNull();
  });
});

describe("stop helpers", () => {
  it("reads a position draft, clamped, and rejects text", () => {
    expect(parseStopPositionDraft(" 40 ")).toBe(40);
    expect(parseStopPositionDraft("140")).toBe(100);
    expect(parseStopPositionDraft("")).toBeNull();
    expect(parseStopPositionDraft("x")).toBeNull();
  });

  it("selects the stop nearest a removed one", () => {
    expect(nearestStopId(value.stops, 10)).toBe("a");
    expect(nearestStopId(value.stops, 90)).toBe("b");
    expect(nearestStopId([], 10)).toBeNull();
  });

  it("places a new stop in the widest gap", () => {
    expect(nextStopPosition(value.stops)).toBe(50);
  });
});
