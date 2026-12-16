export type VisualTheme = "agent-native" | "original";

export function resolveVisualTheme(
  search: string,
  family?: string | null,
): VisualTheme {
  const parameters = new URLSearchParams(search);
  const pinned = parameters.get("theme-family");
  const requested =
    pinned === "original" || pinned === "agent-native"
      ? pinned
      : parameters.get("theme");
  if (requested === "original" || requested === "agent-native") {
    return requested;
  }

  return family === "agent-native" ? "agent-native" : "original";
}

export function applyVisualTheme(
  root: HTMLElement,
  theme: VisualTheme,
  referenceAvailable = true,
) {
  const search = root.ownerDocument?.defaultView?.location.search ?? "";
  theme = referenceAvailable
    ? resolveVisualTheme(search, theme)
    : "agent-native";
  for (const name of Array.from(root.classList)) {
    if (name.startsWith("Theme-")) root.classList.remove(name);
  }

  if (theme === "original") {
    root.setAttribute("data-replica-theme", "original");
    return;
  }

  root.removeAttribute("data-replica-theme");
}

export function getVisualThemeInitScript() {
  return '(()=>{const root=document.documentElement;const parameters=new URLSearchParams(location.search);const pinned=parameters.get("theme-family");const requested=pinned==="original"||pinned==="agent-native"?pinned:parameters.get("theme");const family=requested==="original"||requested==="agent-native"?requested:root.getAttribute("data-theme-family");const original=family!=="agent-native";for(const name of Array.from(root.classList)){if(name.startsWith("Theme-"))root.classList.remove(name)}if(original){root.setAttribute("data-replica-theme","original")}else{root.removeAttribute("data-replica-theme")}})()';
}
