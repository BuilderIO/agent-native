// AN Studio, Inspector page, frames 5508:11169 (Position) and 5508:11410
// (Layout). Keep these measurements independent of the tokens under test.
export function checkInspectorGrid(panel: Element, width: number) {
  const bounds = panel.getBoundingClientRect();
  const rtl = getComputedStyle(panel).direction === "rtl";
  const errors: string[] = [];
  function check(name: string, actual: number, expected: number) {
    if (Math.abs(actual - expected) > 0.5)
      errors.push(`${name}: expected ${expected}px, got ${actual}px`);
  }
  function left(box: DOMRect) {
    return rtl ? bounds.right - box.right : box.left - bounds.left;
  }
  function field(
    label: string,
    x: number,
    size: number,
    inset: number,
    value?: string,
  ) {
    const input = panel.querySelector<HTMLInputElement>(
      `input[aria-label="${label}"]`,
    );
    const frame = input?.closest(".number-field");
    if (!input || !frame) throw new Error(`Missing inspector field: ${label}`);
    const box = frame.getBoundingClientRect();
    check(label + " x", left(box), x);
    check(label + " width", box.width, size);
    check(label + " height", box.height, 24);
    check(label + " value", left(input.getBoundingClientRect()), x + inset);
    const prefix = frame
      .querySelector(".number-field-scrub-area label")
      ?.getBoundingClientRect();
    if (
      !prefix ||
      !prefix.width ||
      prefix.height > box.height ||
      left(prefix) < left(box) ||
      left(prefix) + prefix.width > left(box) + inset
    )
      errors.push(`${label} prefix is missing, wraps or overlaps the value`);
    if (value !== undefined && input.value !== value)
      errors.push(`${label}: expected ${value}, got ${input.value}`);
    if (!input.clientWidth || input.scrollWidth > input.clientWidth)
      errors.push(`${label} clips "${input.value}"`);
    return box;
  }
  check("Inspector", bounds.width, width);
  const third = (width - 40) / 3;
  const x = field("X-position", 16, third, 24);
  const y = field("Y-position", 24 + third, third, 24);
  const rotation = field("Rotation", 32 + third * 2, third, 24);
  check("Y row", y.top, x.top);
  check("Rotation row", rotation.top, x.top);
  const half = (width - 72) / 2;
  const w = field("W size in pixels", 16, half, 24);
  const h = field("H size in pixels", 24 + half, half, 24);
  check("H row", h.top, w.top);
  check(
    "Min width row",
    field("Min width", 16, half, 44, "200").top,
    w.top + 32,
  );
  check(
    "Min height row",
    field("Min height", 24 + half, half, 44, "100").top,
    w.top + 32,
  );
  check(
    "Max width row",
    field("Max width", 16, half, 44, "1440").top,
    w.top + 64,
  );
  check(
    "Max height row",
    field("Max height", 24 + half, half, 44, "1080").top,
    w.top + 64,
  );
  const lock = panel
    .querySelector('[aria-label="Lock aspect ratio"]')
    ?.getBoundingClientRect();
  if (!lock) throw new Error("Missing aspect ratio lock");
  check("Lock center", left(lock) + lock.width / 2, width - 24);
  check("Lock width", lock.width, 24);
  check("Lock row", lock.top, w.top);
  if (errors.length) throw new Error(errors.join("\n"));
}
