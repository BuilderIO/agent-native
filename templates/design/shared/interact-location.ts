import type { FrameLocation } from "./app-frames.js";

export const INTERACT_LOCATION_KEY = "design-interact-location";
export const STATE_PARAM = "an-state";

export type InteractRoute = Omit<FrameLocation, "width">;

export interface InteractLocation extends InteractRoute {
  designId: string;
  screenId: string;
}

export function routeWithState({ route, state }: InteractRoute): string {
  const url = new URL(route, "http://interact.invalid");
  if (state) url.searchParams.set(STATE_PARAM, state);
  else url.searchParams.delete(STATE_PARAM);
  return `${url.pathname}${url.search}${url.hash}`;
}

export function splitRouteState(routePath: string): InteractRoute {
  const url = new URL(routePath, "http://interact.invalid");
  const state = url.searchParams.get(STATE_PARAM) || undefined;
  url.searchParams.delete(STATE_PARAM);
  return {
    route: `${url.pathname}${url.search}${url.hash}`,
    ...(state ? { state } : {}),
  };
}

export function parseInteractLocation(
  value: unknown,
  designId: string,
): InteractLocation | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as Record<string, unknown>;
  if (
    entry.designId !== designId ||
    typeof entry.screenId !== "string" ||
    !entry.screenId ||
    typeof entry.route !== "string" ||
    !entry.route.startsWith("/") ||
    entry.route.startsWith("//")
  ) {
    return null;
  }
  return {
    designId,
    screenId: entry.screenId,
    route: entry.route,
    ...(typeof entry.state === "string" && entry.state
      ? { state: entry.state }
      : {}),
  };
}

export function screenIdAtRoute(
  screens: ReadonlyArray<{ id: string; url?: string }>,
  routePath: string,
): string | undefined {
  const { route } = splitRouteState(routePath);
  return screens.find((screen) => {
    if (!screen.url || !URL.canParse(screen.url)) return false;
    const url = new URL(screen.url);
    return (
      splitRouteState(`${url.pathname}${url.search}${url.hash}`).route === route
    );
  })?.id;
}
