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

// oracle-change: ENG-14616 makes Size a token combobox; a click on the field opens its one list (the chevron is decoration), which falls back to the type scale when the design has no font-size tokens.
function openSizes() {
  const input = container.querySelector<HTMLInputElement>(
    'input[aria-label="editPanel.labels.size"]',
  );
  if (!input) throw new Error("missing size field");
  act(() => input.click());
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

// oracle-change: the Basics/Details tabs became one Formatting settings dialog, so the tab test is replaced by one that covers every row
describe("Formatting dialog", () => {
  it("stacks every row in one dialog and writes case, wrap and keep words", async () => {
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
    const dialog = control('[role="dialog"]');
    expect(dialog.querySelector('[role="tablist"]')).toBeNull();
    expect(dialog.textContent).toContain("Forms in Motion");
    for (const row of [
      "alignmentLabel",
      "caseLabel",
      "decorationLabel",
      "wrapLabel",
      "keepWords",
      "textBox",
      "truncation",
    ]) {
      expect(dialog.textContent).toContain(
        `editPanel.typographyDetails.${row}`,
      );
    }
    expect(onStyleChange).not.toHaveBeenCalled();
    act(() => control('[aria-label="editPanel.textCases.uppercase"]').click());
    expect(onStyleChange).toHaveBeenLastCalledWith(
      "textTransform",
      "uppercase",
    );
    const keepWordsOn = Array.from(
      dialog.querySelectorAll<HTMLElement>("button"),
    ).find((button) => button.textContent === "editPanel.typographyDetails.on");
    if (!keepWordsOn) throw new Error("missing Keep words On");
    act(() => keepWordsOn.click());
    expect(onStyleChange).toHaveBeenLastCalledWith("wordBreak", "keep-all");
  });
});
