import { parseInteractRect, type InteractRect } from "./interact-capture.js";

export const INTERACT_PIN_STYLE = "agent-native:interact-pin-style";
export const INTERACT_PIN_TEXT = "agent-native:interact-pin-text";
export const INTERACT_PIN_TEXT_RESULT = "agent-native:interact-pin-text-result";
export const INTERACT_PIN_CLEAR = "agent-native:interact-pin-clear";
export const INTERACT_PIN_FOCUS = "agent-native:interact-pin-focus";
export const INTERACT_PIN_RECTS = "agent-native:interact-pin-rects";
export const INTERACT_MARK_STYLE = "agent-native:interact-mark-style";

export const INTERACT_PIN_STYLE_PROPERTIES = [
  "fontFamily",
  "fontWeight",
  "fontSize",
  "textAlign",
  "color",
  "lineHeight",
  "letterSpacing",
  "backgroundColor",
  "borderRadius",
  "gap",
] as const;

export type InteractPinStyleProperty =
  (typeof INTERACT_PIN_STYLE_PROPERTIES)[number];

export function isInteractPinStyleProperty(
  value: unknown,
): value is InteractPinStyleProperty {
  return (
    typeof value === "string" &&
    (INTERACT_PIN_STYLE_PROPERTIES as readonly string[]).includes(value)
  );
}

export interface InteractMarkStyle {
  styles: Partial<Record<InteractPinStyleProperty, string>>;
  text: string | null;
  layout: "flex" | "grid" | "block";
}

export function parseInteractMarkStyle(
  value: unknown,
): InteractMarkStyle | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const rawStyles = record.styles;
  if (!rawStyles || typeof rawStyles !== "object") return null;
  const styles: InteractMarkStyle["styles"] = {};
  for (const [property, raw] of Object.entries(rawStyles)) {
    if (isInteractPinStyleProperty(property) && typeof raw === "string") {
      styles[property] = raw;
    }
  }
  const layout =
    record.layout === "flex" || record.layout === "grid"
      ? record.layout
      : "block";
  return {
    styles,
    text: typeof record.text === "string" ? record.text : null,
    layout,
  };
}

export function parseInteractPinRects(
  value: unknown,
): Record<string, InteractRect | null> | null {
  if (!value || typeof value !== "object") return null;
  const rects: Record<string, InteractRect | null> = {};
  for (const [pinId, raw] of Object.entries(value)) {
    rects[pinId] = raw === null ? null : parseInteractRect(raw);
  }
  return rects;
}

export interface InteractPinChange {
  from: string;
  to: string;
}

export interface InteractPin {
  id: string;
  screenId: string;
  layerId: string;
  label: string;
  selector: string;
  styles: Partial<Record<InteractPinStyleProperty, InteractPinChange>>;
  text?: InteractPinChange;
  note?: string;
}

export function interactPinHasEdits(pin: InteractPin): boolean {
  return Object.keys(pin.styles).length > 0 || pin.text !== undefined;
}

export function interactPinIsEmpty(pin: InteractPin): boolean {
  return !interactPinHasEdits(pin) && !pin.note?.trim();
}

export function withInteractPinStyle(
  pin: InteractPin,
  property: InteractPinStyleProperty,
  from: string,
  to: string,
): InteractPin {
  const start = pin.styles[property]?.from ?? from;
  const styles = { ...pin.styles };
  if (start === to) delete styles[property];
  else styles[property] = { from: start, to };
  return { ...pin, styles };
}

export function withInteractPinText(
  pin: InteractPin,
  from: string,
  to: string,
): InteractPin {
  const start = pin.text?.from ?? from;
  const { text: _previous, ...rest } = pin;
  return start === to ? rest : { ...rest, text: { from: start, to } };
}

export function nextInteractPinId(pins: readonly InteractPin[]): string {
  const used = new Set(pins.map((pin) => pin.id));
  for (let index = pins.length + 1; ; index += 1) {
    const id = `pin-${index}`;
    if (!used.has(id)) return id;
  }
}

const AGENT_PROPERTY_LABELS: Record<InteractPinStyleProperty, string> = {
  fontFamily: "Font",
  fontWeight: "Weight",
  fontSize: "Font size",
  textAlign: "Align",
  color: "Color",
  lineHeight: "Line height",
  letterSpacing: "Letter spacing",
  backgroundColor: "Fill",
  borderRadius: "Radius",
  gap: "Gap",
};

export function interactPinChangeLines(pin: InteractPin): string[] {
  const lines = Object.entries(pin.styles).map(([property, change]) => {
    const label = AGENT_PROPERTY_LABELS[property as InteractPinStyleProperty];
    return `${label} ${change.from || "unset"} → ${change.to}`;
  });
  if (pin.text) lines.push(`Text "${pin.text.from}" → "${pin.text.to}"`);
  return lines;
}

export function formatInteractPinsForAgent(
  pins: readonly InteractPin[],
  screens: ReadonlyMap<string, string>,
): string {
  return pins
    .map((pin, index) => {
      const screen = screens.get(pin.screenId) ?? pin.screenId;
      const lines = [
        `${index + 1}. ${pin.label} (layer id: "${pin.layerId}", screen: "${screen}", screen id: "${pin.screenId}", selector: ${JSON.stringify(pin.selector)})`,
        ...interactPinChangeLines(pin).map((line) => `   - ${line}`),
      ];
      if (pin.note?.trim()) lines.push(`   - Note: ${pin.note.trim()}`);
      return lines.join("\n");
    })
    .join("\n");
}
