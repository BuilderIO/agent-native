import type { FrameCaptureScope, FrameLocation } from "./app-frames.js";
import {
  designScreenSourceTypeFromData,
  normalizeDesignSourceType,
} from "./source-mode";

export const INTERACT_LOCATION_KEY = "design-interact-location";
export const STATE_PARAM = "an-state";

export type InteractRoute = Omit<FrameLocation, "width">;

export interface InteractLocation extends InteractRoute {
  designId: string;
  screenId: string;
}

export function isSameOriginRoute(route: unknown): route is string {
  return (
    typeof route === "string" &&
    route.startsWith("/") &&
    !route.startsWith("//") &&
    !route.includes("\\")
  );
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
    !isSameOriginRoute(entry.route)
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

export function appFrameScope(metadata: unknown): FrameCaptureScope | null {
  const scope = (metadata as { appCapture?: { scope?: unknown } } | null)
    ?.appCapture?.scope;
  if (scope === "page" || scope === "viewport") return scope;
  return scope &&
    typeof scope === "object" &&
    typeof (scope as { nodeId?: unknown }).nodeId === "string"
    ? { nodeId: (scope as { nodeId: string }).nodeId }
    : null;
}

// The server guards writes on the screen's own type. The editor's check,
// isLiveAppScreen, also covers address-only screens that inherit the type.
export function isLiveAppFrame(metadata: unknown): boolean {
  const sourceType = normalizeDesignSourceType(
    (metadata as { sourceType?: unknown } | null)?.sourceType,
  );
  return sourceType === "fusion" && appFrameScope(metadata) === null;
}

// Only a screen holding an app address inherits the design's type, so hand-made
// HTML screens stay editable. The server still accepts writes to inherited
// address-only screens; the editor locks them so a duplicate can't become a second live screen.
export function isLiveAppScreen(
  data: Record<string, unknown>,
  screen: { id: string; content: string },
): boolean {
  const screens = data.screenMetadata;
  const metadata =
    screens && typeof screens === "object"
      ? (screens as Record<string, Record<string, unknown>>)[screen.id]
      : undefined;
  const sourceType = URL.canParse(screen.content)
    ? designScreenSourceTypeFromData(data, screen.id)
    : metadata?.sourceType;
  return isLiveAppFrame({ ...metadata, sourceType });
}

export function frameRoute(
  screen: { url?: string },
  metadata: unknown,
): InteractRoute | null {
  const captured = (
    metadata as { appCapture?: { location?: Record<string, unknown> } } | null
  )?.appCapture?.location;
  if (captured && isSameOriginRoute(captured.route)) {
    return {
      route: captured.route,
      ...(typeof captured.state === "string" && captured.state
        ? { state: captured.state }
        : {}),
    };
  }
  if (!screen.url || !URL.canParse(screen.url)) return null;
  const url = new URL(screen.url);
  return splitRouteState(`${url.pathname}${url.search}${url.hash}`);
}

export function screenIdAtLocation(
  frames: ReadonlyArray<{ id: string } & InteractRoute>,
  routePath: string,
): string | undefined {
  const at = splitRouteState(routePath);
  return frames.find(
    (frame) => frame.route === at.route && frame.state === at.state,
  )?.id;
}
