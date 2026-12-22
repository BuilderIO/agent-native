import { describe, expect, it } from "vitest";

import { areScreenPropsEqual } from "./MultiScreenCanvas";

type Props = Parameters<typeof areScreenPropsEqual>[0];

const screen = (breakpointWidths?: number[]) =>
  ({ id: "s1", breakpointWidths }) as Props["screen"];

const metadata = {} as Props["metadata"];
const geometry = {} as Props["geometry"];

function propsFor(
  frame: Props["screen"],
  renderBreakpointContent?: Props["renderBreakpointContent"],
) {
  return {
    screen: frame,
    metadata,
    geometry,
    renderBreakpointContent,
  } as Props;
}

describe("areScreenPropsEqual", () => {
  it("ignores a new breakpoint renderer on a screen with no breakpoint frames", () => {
    const frame = screen();
    expect(
      areScreenPropsEqual(
        propsFor(frame, () => null),
        propsFor(frame, () => null),
      ),
    ).toBe(true);
  });

  it("re-renders a screen with breakpoint frames when the renderer changes", () => {
    const frame = screen([375, 768]);
    expect(
      areScreenPropsEqual(
        propsFor(frame, () => null),
        propsFor(frame, () => null),
      ),
    ).toBe(false);
  });

  it("keeps a screen with breakpoint frames when the renderer is the same", () => {
    const frame = screen([375]);
    const render = () => null;
    expect(
      areScreenPropsEqual(propsFor(frame, render), propsFor(frame, render)),
    ).toBe(true);
  });
});
