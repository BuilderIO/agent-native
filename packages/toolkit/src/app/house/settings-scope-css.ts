import type { Plugin } from "postcss";

export function scopeSettingsStyles(entry = "house-settings.css"): Plugin {
  return {
    postcssPlugin: "settings-house-scope",
    Once(root) {
      if (!root.source?.input.file?.includes(entry)) return;
      root.walkRules((rule) => {
        if (rule.selector.includes("[data-house-settings]")) return;
        for (
          let parent: typeof root.parent | typeof rule.parent = rule.parent;
          parent;
          parent = parent.parent
        ) {
          if (parent.type === "rule") return;
          if (parent.type === "atrule" && parent.name.includes("keyframes"))
            return;
        }
        rule.selectors = rule.selectors.map((selector) => {
          if (selector.includes(":root")) {
            return selector.replace(/:root/g, ":where([data-house-settings])");
          }
          if (/^\.(dark|light)(?:\W|$)/.test(selector)) {
            return selector.replace(
              /^(\.(?:dark|light))/,
              "$1 :where([data-house-settings])",
            );
          }
          if (/::/.test(selector)) {
            return `:where([data-house-settings]) ${selector}`;
          }
          return `:where([data-house-settings]) :is(${selector})`;
        });
      });
    },
  };
}
