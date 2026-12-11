import { parseInteractRect, type InteractRect } from "./interact-capture.js";

export const INTERACT_PIN_TEXT = "agent-native:interact-pin-text";
export const INTERACT_PIN_TEXT_RESULT = "agent-native:interact-pin-text-result";
export const INTERACT_PIN_CLEAR = "agent-native:interact-pin-clear";
export const INTERACT_PIN_FOCUS = "agent-native:interact-pin-focus";
export const INTERACT_PIN_RECTS = "agent-native:interact-pin-rects";
export const INTERACT_MARK_STYLE = "agent-native:interact-mark-style";

export interface InteractMarkStyle {
  text: string | null;
}

export function parseInteractMarkStyle(
  value: unknown,
): InteractMarkStyle | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  return { text: typeof record.text === "string" ? record.text : null };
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
  text?: InteractPinChange;
  note?: string;
}

export function interactPinHasEdits(pin: InteractPin): boolean {
  return pin.text !== undefined;
}

export function interactPinIsEmpty(pin: InteractPin): boolean {
  return !interactPinHasEdits(pin) && !pin.note?.trim();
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

export function interactPinChangeLines(pin: InteractPin): string[] {
  return pin.text ? [`Text "${pin.text.from}" → "${pin.text.to}"`] : [];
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
