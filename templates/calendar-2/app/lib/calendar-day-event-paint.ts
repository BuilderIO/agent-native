import { googleEventColorForId } from "@shared/event-colors";
import { jch } from "d3-cam02";

import {
  calendarViewEventHexColor,
  type CalendarViewEvent,
} from "@/components/views/calendar-view-events";

const hues: Record<string, string> = {
  red: "#ed201d",
  coral: "#d06b65",
  orange: "#fd7941",
  yellow: "#f4be40",
  lime: "#b3dc6d",
  grass: "#7bd149",
  green: "#5ecc89",
  mint: "#92e1c1",
  blue: "#4ca8df",
  sapphire: "#4986e8",
  indigo: "#9a9cfe",
  violet: "#b99afe",
  purple: "#985df6",
  pink: "#f691b3",
  blush: "#cca6ad",
  brown: "#ac725f",
  gray: "#b8b8b8",
};
const cache = new Map<string, Record<string, string>>();
const white = "rgb(255, 255, 255)";

function relativeLuminance(css: string) {
  const [r, g, b] = (css.match(/\d+(\.\d+)?/g) ?? [])
    .slice(0, 3)
    .map((channel) => {
      const value = Number(channel) / 255;
      return value <= 0.03928
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrastRatio(a: string, b: string) {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort(
    (x, y) => y - x,
  );
  return (hi! + 0.05) / (lo! + 0.05);
}

export function calendarDayEventPaintStyle(event: CalendarViewEvent) {
  const calendarHex =
    calendarViewEventHexColor(event) ?? hues[event.calendarColor] ?? hues.gray!;
  const override =
    event.provider === "google_calendar"
      ? googleEventColorForId(event.colorId)
      : undefined;
  const eventHex = override ? hues[override.displayToken]! : calendarHex;
  const key = `${calendarHex}/${eventHex}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const paint: Record<string, string> = {};
  const calendarAppearance = jch(calendarHex);
  const appearance = jch(eventHex);
  for (const dark of [false, true]) {
    const theme = dark ? "dark" : "light";
    const chromatic = appearance.C >= 5;
    const color = (lightness: number, chroma: number) =>
      jch(lightness, chroma, appearance.h).toString();
    const backgroundScale = dark ? 1.03 : 0.97;
    const backgroundChroma = dark ? 1 : 1.1;
    const values = {
      fill: color(dark ? 20 : 95, appearance.C * 0.4),
      selected: color(
        appearance.J * backgroundScale,
        appearance.C * backgroundChroma,
      ),
      title: color(
        dark ? 100 : 30,
        chromatic ? (dark ? 30 : 70) : appearance.C,
      ),
      time: color(dark ? 55 : 35, chromatic ? (dark ? 35 : 60) : appearance.C),
      "dim-title": color(
        dark ? 67 : 29,
        chromatic ? (dark ? 15 : 25) : appearance.C,
      ),
      "dim-time": color(dark ? 65 : 31, chromatic ? 20 : appearance.C),
      "dim-selected": color(dark ? 25 : 84, appearance.C * 0.5),
      ribbon: jch(
        calendarAppearance.J * backgroundScale,
        calendarAppearance.C * backgroundChroma,
        calendarAppearance.h,
      ).toString(),
      "ribbon-secondary": jch(
        dark ? 20 : 95,
        calendarAppearance.C * 0.4,
        calendarAppearance.h,
      ).toString(),
      "dim-ribbon": jch(
        dark ? 25 : 84,
        calendarAppearance.C * 0.5,
        calendarAppearance.h,
      ).toString(),
    };
    const ink = color(4, appearance.C * 0.3);
    const textOn = (fill: string) =>
      contrastRatio(fill, white) >= contrastRatio(fill, ink) ? white : ink;
    const withSelectedText = {
      ...values,
      "selected-text": textOn(values.selected),
      "dim-selected-text": textOn(values["dim-selected"]),
    };
    for (const [name, value] of Object.entries(withSelectedText))
      paint[`--calendar-day-${name}-${theme}`] = value;
  }
  if (cache.size >= 256) cache.delete(cache.keys().next().value!);
  cache.set(key, paint);
  return paint;
}
