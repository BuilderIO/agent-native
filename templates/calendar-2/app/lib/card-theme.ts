import {
  EMBEDDED_THEME_CHANGE_EVENT,
  parseEmbeddedThemeUpdate,
  type NormalizedEmbeddedThemeUpdate,
  type ResolvedTheme,
} from "@agent-native/core/client/theme";

export function parseColorSchemeParam(search: string): ResolvedTheme | null {
  const value = new URLSearchParams(search).get("colorScheme");
  return value === "dark" || value === "light" ? value : null;
}

export function getColorSchemeOverrideInitScript(): string {
  return `(function(){var scheme=new URLSearchParams(window.location.search).get("colorScheme");if(scheme!=="dark"&&scheme!=="light")return;var root=document.documentElement;root.classList.remove("light","dark");root.classList.add(scheme);root.setAttribute("data-theme",scheme);root.style.colorScheme=scheme;})();`;
}

export function isTrustedEmbeddedThemeMessage(event: MessageEvent): boolean {
  if (typeof window === "undefined") return false;
  if (window.parent !== window && event.source === window.parent) {
    return true;
  }
  if (event.source === window || event.source === null) {
    return (
      !event.origin ||
      event.origin === "null" ||
      event.origin === window.location.origin
    );
  }
  return false;
}

export function parseEmbeddedThemeChangeDetail(
  detail: unknown,
): NormalizedEmbeddedThemeUpdate | null {
  const parsed = parseEmbeddedThemeUpdate(detail);
  if (parsed) return parsed;
  if (typeof detail !== "object" || detail === null || "type" in detail) {
    return null;
  }
  return parseEmbeddedThemeUpdate({
    ...detail,
    type: EMBEDDED_THEME_CHANGE_EVENT,
  });
}
