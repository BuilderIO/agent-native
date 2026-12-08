// @vitest-environment happy-dom

import { FONT_SIZE_SCALE } from "@agent-native/toolkit/design-tweaks";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/core/client/uploads", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/uploads")
  >()),
  useFileUploadStatus: () => ({
    isSuccess: true,
    isError: false,
    data: { configured: true },
    refetch: vi.fn(),
  }),
}));

import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";

import type { ElementInfo } from "../types";
import { MIXED_VALUE } from "./selection-helpers";
import type { StyleChangeHandler } from "./style-change-types";
import { TypographyProperties } from "./typography-properties";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

function textElement(fontSize: string): ElementInfo {
  return {
    tagName: "P",
    classes: [],
    primitiveKind: "text",
    hasOwnText: true,
    textContent: "Hello",
    computedStyles: { color: "rgb(0, 0, 0)", fontSize },
    boundingRect: { x: 0, y: 0, width: 80, height: 20 },
    parentBoundingRect: { x: 0, y: 0, width: 800, height: 600 },
    isFlexChild: false,
    isFlexContainer: false,
    childElementCount: 0,
    sourceId: "text-1",
  };
}

function renderTypography(
  fontSize: string,
  content: Pick<ElementInfo, "textContent" | "htmlContent"> = {},
) {
  const onStyleChange = vi.fn<StyleChangeHandler>();
  act(() =>
    root.render(
      <TooltipProvider>
        <TypographyProperties
          element={{ ...textElement(fontSize), ...content }}
          onStyleChange={onStyleChange}
        />
      </TooltipProvider>,
    ),
  );
  const input = container.querySelector<HTMLInputElement>(
    'input[aria-label="editPanel.labels.size"]',
  );
  if (!input) throw new Error("missing size field");
  return { onStyleChange, input };
}

// oracle-change: ENG-14616 makes Size a token combobox; its chevron opens one list, which falls back to the type scale when the design has no font-size tokens.
function openSizes() {
  const trigger = container.querySelector<HTMLButtonElement>(
    "button[data-property-token-chevron]",
  );
  if (!trigger) throw new Error("missing size list trigger");
  act(() => trigger.click());
  return Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));
}

function scrubHandle(input: HTMLInputElement) {
  return container.querySelector<HTMLElement>(`label[for="${input.id}"]`);
}

function setDraft(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  if (!setter) throw new Error("missing input value setter");
  setter.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("typography font size field", () => {
  it("shows a bare number with a scrub handle and no stepper buttons", () => {
    const { input } = renderTypography("18px");

    expect(input.value).toBe("18");
    expect(container.textContent).not.toContain("px");
    // oracle-change: ENG-14616 makes Size a token combobox, scrubbed from its label like the other number fields.
    expect(scrubHandle(input)).not.toBeNull();
    expect(
      container.querySelector(
        '[aria-label*="ncrease"], [aria-label*="ecrease"]',
      ),
    ).toBeNull();
  });

  it("previews a scrub and commits it once on release", () => {
    const { onStyleChange, input } = renderTypography("14px");
    // oracle-change: ENG-14616 makes Size a token combobox, scrubbed from its label like the other number fields.
    const handle = scrubHandle(input);
    if (!handle) throw new Error("missing scrub handle");
    handle.setPointerCapture = vi.fn();
    handle.hasPointerCapture = vi.fn(() => true);
    handle.releasePointerCapture = vi.fn();
    const pointer = (type: string, clientX: number) =>
      Object.assign(new Event(type, { bubbles: true }), {
        pointerId: 1,
        clientX,
        button: 0,
      });

    act(() => {
      handle.dispatchEvent(pointer("pointerdown", 0));
    });
    act(() => {
      handle.dispatchEvent(pointer("pointermove", 6));
    });
    act(() => {
      handle.dispatchEvent(pointer("pointerup", 6));
    });

    // oracle-change: ENG-14616 scrubs Size through the shared scrub input, whose meta also names its source.
    expect(onStyleChange.mock.calls).toEqual([
      ["fontSize", "20px", expect.objectContaining({ phase: "preview" })],
      ["fontSize", "20px", expect.objectContaining({ phase: "commit" })],
    ]);
  });

  it("applies a typed Mixed expression to each element", () => {
    const { onStyleChange, input } = renderTypography(MIXED_VALUE);

    act(() => input.focus());
    act(() => setDraft(input, `${MIXED_VALUE}+2`));
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });

    expect(onStyleChange).toHaveBeenCalledWith(
      "fontSize",
      expect.any(String),
      expect.objectContaining({
        phase: "commit",
        relativeExpression: expect.objectContaining({
          expression: "Mixed+2",
          unit: "px",
          min: 1,
        }),
      }),
    );
  });

  it("lists the shared type scale with the current size highlighted", () => {
    renderTypography("14px");

    const options = openSizes();

    expect(options.map((option) => option.textContent)).toEqual(
      FONT_SIZE_SCALE.map(String),
    );
    // oracle-change: ENG-14616 marks the current size as the selected option of the combobox list.
    const current = options.find(
      (option) => option.getAttribute("aria-selected") === "true",
    );
    expect(current?.textContent).toBe("14");
  });

  it("commits a picked size", () => {
    const { onStyleChange } = renderTypography("14px");

    const option = openSizes().find((item) => item.textContent === "32");
    if (!option) throw new Error("missing 32 option");
    // oracle-change: ENG-14616 list rows pick on pointerdown so the field keeps focus, and a pick is a single committed write.
    act(() => {
      option.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    });

    expect(onStyleChange).toHaveBeenCalledWith("fontSize", "32px");
  });

  it("commits a typed size with one decimal and ignores invalid input", () => {
    const { onStyleChange, input } = renderTypography("14px");

    act(() => input.focus());
    act(() => setDraft(input, "15.55"));
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });
    act(() => setDraft(input, "0"));
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    });

    // oracle-change: ENG-14616 commits Size through the shared scrub input, whose meta also names its source and expression.
    expect(onStyleChange.mock.calls).toEqual([
      ["fontSize", "15.6px", expect.objectContaining({ phase: "commit" })],
    ]);
  });

  it("steps through the scale with the arrow keys", () => {
    const { onStyleChange, input } = renderTypography("14px");

    act(() => input.focus());
    act(() => {
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
      );
    });

    // oracle-change: ENG-14616 steps Size through the shared scrub input, whose meta also names its source.
    expect(onStyleChange).toHaveBeenCalledWith(
      "fontSize",
      "15px",
      expect.objectContaining({ phase: "commit" }),
    );
  });

  it("shows Mixed for a mixed selection", () => {
    const { input } = renderTypography(MIXED_VALUE);

    expect(input.value).toBe("");
    expect(input.placeholder).toBe(MIXED_VALUE);
  });
});

describe("Text resize mode on several layers", () => {
  it.each([
    [
      "differing widths",
      { width: MIXED_VALUE, height: "20px" },
      "editPanel.textResize.autoHeight",
      { height: "auto", whiteSpace: "normal" },
    ],
    [
      "auto widths",
      { width: "auto", height: "auto" },
      "editPanel.textResize.fixed",
      { whiteSpace: "normal" },
    ],
  ])(
    "leaves each layer its own width with %s",
    (_name, size, mode, expected) => {
      const onStylesChange = vi.fn();
      const element = textElement("16px");
      act(() =>
        root.render(
          <TooltipProvider>
            <TypographyProperties
              element={{
                ...element,
                computedStyles: { ...element.computedStyles, ...size },
              }}
              onStyleChange={vi.fn()}
              onStylesChange={onStylesChange}
              isMultiSelection
            />
          </TooltipProvider>,
        ),
      );
      const click = (label: string) => {
        const button = document.querySelector<HTMLButtonElement>(
          `button[aria-label="${label}"]`,
        );
        if (!button) throw new Error(`missing button: ${label}`);
        act(() => button.click());
      };
      click("editPanel.typographyDetails.label");
      click(mode);

      expect(onStylesChange.mock.calls[0]?.[0]).toEqual(expected);
    },
  );
});

describe("Typography details", () => {
  it("switches named panels from the keyboard and keeps the active panel when reopened", async () => {
    const { onStyleChange } = renderTypography("18px", {
      textContent: "Forms inMotion",
      htmlContent: "Forms in<br><em>Motion</em>",
    });
    function control(selector: string) {
      const node = document.querySelector<HTMLElement>(selector);
      if (!node) throw new Error(`Missing typography control: ${selector}`);
      return node;
    }
    const trigger = control('[aria-label="editPanel.typographyDetails.label"]');
    await act(async () => trigger.click());
    const list = control(
      '[role="tablist"][aria-label="editPanel.typographyDetails.label"]',
    );
    const basics = control('[role="tab"][aria-selected="true"]');
    expect(list.contains(basics)).toBe(true);
    expect(basics.textContent).toBe("editPanel.typographyDetails.basicsTab");
    const panel = () => control('[role="tabpanel"]:not([hidden])');
    expect(panel().getAttribute("aria-labelledby")).toBe(basics.id);
    expect(control('[role="dialog"]').textContent).toContain("Forms in Motion");
    const truncation = control(
      '[role="tabpanel"]:not([hidden]) input[type="checkbox"]',
    );
    expect(control(`label[for="${truncation.id}"]`).textContent).toBe(
      "editPanel.typographyDetails.truncateText",
    );
    const key = (node: HTMLElement, key: string) =>
      act(async () => {
        node.dispatchEvent(
          new KeyboardEvent("keydown", {
            key,
            bubbles: true,
            cancelable: true,
          }),
        );
      });
    act(() => basics.focus());
    await key(basics, "ArrowRight");
    const details = control('[role="tab"][aria-selected="true"]');
    expect(document.activeElement).toBe(details);
    expect(details.textContent).toBe("editPanel.typographyDetails.detailsTab");
    expect(panel().getAttribute("aria-labelledby")).toBe(details.id);
    expect(panel().textContent).toContain(
      "editPanel.typographyDetails.caseLabel",
    );
    expect(onStyleChange).not.toHaveBeenCalled();
    const uppercase = control('[aria-label="editPanel.textCases.uppercase"]');
    act(() => uppercase.click());
    expect(onStyleChange.mock.calls).toEqual([["textTransform", "uppercase"]]);
    await act(async () => trigger.click());
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    await act(async () => trigger.click());
    expect(control('[role="tab"][aria-selected="true"]').textContent).toBe(
      "editPanel.typographyDetails.detailsTab",
    );
  });
});
