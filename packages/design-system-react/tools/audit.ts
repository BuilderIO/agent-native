export interface InputMeasurement {
  field: number;
  start: number;
  end: number;
  rings: number;
  clipped: boolean;
  focused?: boolean;
  slotOffset?: number;
  collapsed?: boolean;
}

/** Pass this self-contained function to Playwright page.evaluate inside the themed document. */
export function measureInterface(): InputMeasurement[] {
  const result: InputMeasurement[] = [];
  for (const frame of document.querySelectorAll<HTMLElement>(
    "[data-design-system] .input",
  )) {
    if (
      frame.parentElement?.closest(".input") ||
      frame.closest("[data-design-content]") ||
      !frame.checkVisibility({
        visibilityProperty: true,
        opacityProperty: true,
      })
    )
      continue;
    const box = frame.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const children = Array.from(frame.children).filter(
      (el) => el.getBoundingClientRect().width > 0,
    );
    if (!children.length) continue;
    const scale = frame.offsetWidth ? box.width / frame.offsetWidth : 1;
    const edges = children.map((el) => {
      const rect = el.getBoundingClientRect(),
        css = getComputedStyle(el);
      return [
        (rect.left - box.left) / scale + parseFloat(css.paddingLeft),
        (box.right - rect.right) / scale + parseFloat(css.paddingRight),
      ] as const;
    });
    const rings = [frame, ...frame.querySelectorAll(":focus-within")].filter(
      (el) => {
        const css = getComputedStyle(el);
        return (
          el.matches(":focus-within") &&
          css.outlineStyle !== "none" &&
          css.outlineStyle !== "hidden" &&
          parseFloat(css.outlineWidth) > 0 &&
          css.outlineColor !== "transparent" &&
          !/^(?:rgba\(.*?,\s*0\)|.*\/\s*0\))$/.test(css.outlineColor)
        );
      },
    ).length;
    const left = Math.min(...edges.map((e) => e[0])),
      right = Math.min(...edges.map((e) => e[1]));
    const rtl = getComputedStyle(frame).direction === "rtl";
    const control = frame.querySelector<HTMLElement>(":scope > .input-control");
    const icons = frame.querySelectorAll(
      ":scope > .input-slot > :is(svg,button)",
    );
    let slotOffset = 0;
    for (const icon of icons) {
      const rect = icon.getBoundingClientRect();
      if (rect.width && rect.height) {
        const offset = Math.abs(
          rect.top + rect.height / 2 - box.top - box.height / 2,
        );
        slotOffset = Math.max(slotOffset, offset);
      }
    }
    let collapsed = false;
    if (control) {
      const style = getComputedStyle(control);
      collapsed =
        control.clientWidth -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight) <
        1;
    }
    result.push({
      field: result.length,
      start: rtl ? right : left,
      end: rtl ? left : right,
      rings,
      focused: !!frame.querySelector(".input-control:focus-visible"),
      clipped:
        frame.scrollWidth > frame.clientWidth + 1 ||
        frame.scrollHeight > frame.clientHeight + 1,
      collapsed,
      slotOffset,
    });
  }
  return result;
}

function valid(value: unknown, index: number): value is InputMeasurement {
  if (!value || typeof value !== "object") return false;
  const finite = (n: unknown): n is number =>
    typeof n === "number" && Number.isFinite(n);
  return (
    "field" in value &&
    value.field === index &&
    "start" in value &&
    finite(value.start) &&
    "end" in value &&
    finite(value.end) &&
    "rings" in value &&
    finite(value.rings) &&
    Number.isSafeInteger(value.rings) &&
    value.rings >= 0 &&
    "clipped" in value &&
    typeof value.clipped === "boolean" &&
    (!("focused" in value) || typeof value.focused === "boolean") &&
    (!("collapsed" in value) || typeof value.collapsed === "boolean") &&
    (!("slotOffset" in value) ||
      (finite(value.slotOffset) && value.slotOffset >= 0))
  );
}

export function auditInterface(values: unknown) {
  if (!Array.isArray(values) || !values.length)
    throw new Error(
      "Measure visible themed Input frames with measureInterface() first.",
    );
  return values.flatMap((value: unknown, index) => {
    if (!valid(value, index))
      throw new Error("Invalid field measurement " + index);
    const feedback: {
      field: number;
      code: string;
      message: string;
      severity: "advice";
    }[] = [];
    function advise(code: string, message: string) {
      feedback.push({ field: index, code, message, severity: "advice" });
    }
    if (Math.abs(value.start - value.end) > 1)
      advise(
        "input-insets",
        "Restore matching InputSlot insets. Remove local padding and measure both edges again.",
      );
    if (value.rings > 1)
      advise(
        "double-outline",
        "Keep one frame outline. Use a ghost input inside the slot and preserve keyboard focus visibility.",
      );
    if (value.focused && !value.rings)
      advise(
        "missing-outline",
        "No outline was detected on the keyboard-focused field. Restore its frame outline or verify an equivalent visible indicator.",
      );
    if (value.clipped)
      advise(
        "input-overflow",
        "Allow the value to shrink and keep trailing actions inside the frame.",
      );
    if (value.collapsed)
      advise(
        "collapsed-value",
        "No width remains for the editable value. Shorten or move slot content and check the narrowest panel.",
      );
    if (value.slotOffset !== undefined && value.slotOffset > 1)
      advise(
        "slot-alignment",
        "Center slot icons and buttons vertically. Remove local offsets or extra block padding.",
      );
    return feedback;
  });
}
