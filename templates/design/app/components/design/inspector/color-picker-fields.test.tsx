// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ColorValueField } from "./color-picker-fields";

let root: Root | null = null;
let container: HTMLElement | null = null;

afterEach(async () => {
  await act(async () => root?.unmount());
  container?.remove();
  root = null;
  container = null;
});

function typeInto(input: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  setter?.call(input, text);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("ColorValueField", () => {
  it("never shows a # while a hex is typed, committed or settled", async () => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    const onCommit = vi.fn();
    await act(async () => {
      root?.render(
        <ColorValueField
          css="#3d8a3d"
          ariaLabel="Color"
          disabled={false}
          onCommit={onCommit}
        />,
      );
    });
    const input = container.querySelector<HTMLInputElement>("input");
    if (!input) throw new Error("Expected the color input");
    expect(input.value).toBe("3D8A3D");

    const seen: string[] = [];
    await act(async () => {
      input.focus();
      typeInto(input, "#ff0000");
    });
    seen.push(input.value);
    await act(async () => input.blur());
    seen.push(input.value);

    expect(onCommit).toHaveBeenCalledOnce();
    expect(seen.every((value) => !value.includes("#"))).toBe(true);
    expect(seen[1]).toBe("FF0000");
  });
});
