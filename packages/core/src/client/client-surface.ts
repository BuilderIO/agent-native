export type ClientSurface = "web" | "electron" | "tauri";

interface SurfaceGlobals {
  __TAURI_INTERNALS__?: unknown;
  __TAURI__?: unknown;
  agentNativeDesktop?: unknown;
  process?: {
    versions?: {
      electron?: unknown;
    };
  };
}

const EMBEDDED_DESKTOP_UA_RE =
  /\b(?:AgentNativeDesktop|ChatGPT|Claude|Codex|Electron|T3Code|T3-Code|Cursor|Windsurf|Antigravity)\b/i;

export function getClientSurface(): ClientSurface {
  if (typeof window === "undefined") return "web";
  const w = window as unknown as SurfaceGlobals;
  if (w.__TAURI_INTERNALS__ || w.__TAURI__) return "tauri";
  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
  if (
    EMBEDDED_DESKTOP_UA_RE.test(ua) ||
    w.agentNativeDesktop ||
    Boolean(w.process?.versions?.electron)
  ) {
    return "electron";
  }
  return "web";
}
