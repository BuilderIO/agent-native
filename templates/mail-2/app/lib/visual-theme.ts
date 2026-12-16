export type VisualTheme = "agent-native";

export function applyVisualTheme(root: HTMLElement) {
  for (const name of Array.from(root.classList)) {
    if (name.startsWith("Theme-")) root.classList.remove(name);
  }
  root.dataset.themeFamily = "agent-native";
}

export function getVisualThemeInitScript() {
  return 'document.documentElement.dataset.themeFamily = "agent-native"';
}
