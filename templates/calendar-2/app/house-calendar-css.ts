import type { AtRule, Plugin, Root } from "postcss";

const scope = "[data-house-calendar]";
const appearance = /\.(dark|light)(?![\w-])/g;
const appearanceAttribute = '[data-house-appearance="$1"]';
const TAILWIND_LAYER_ORDER = "theme, base, components, utilities";

function ensureTailwindLayerOrder(root: Root, AtRuleCtor: typeof AtRule): void {
  const layers: AtRule[] = [];
  root.walkAtRules("layer", (rule) => {
    layers.push(rule);
  });
  if (
    layers.length === 0 ||
    layers.some(
      (rule) =>
        rule.params.replace(/\s+/g, " ").trim() === TAILWIND_LAYER_ORDER,
    )
  ) {
    return;
  }

  const decl = new AtRuleCtor({ name: "layer", params: TAILWIND_LAYER_ORDER });
  const anchor = root.nodes.find(
    (node) =>
      node.type !== "comment" &&
      !(
        node.type === "atrule" &&
        (node.name === "charset" || node.name === "import")
      ),
  );
  if (anchor) {
    root.insertBefore(anchor, decl);
  } else {
    root.append(decl);
  }
}

export function scopeHouseCalendarStyles(): Plugin {
  return {
    postcssPlugin: "calendar-house-scope",
    Once(root, { AtRule: AtRuleCtor }) {
      const cleanFile = root.source?.input.file?.split("?")[0];
      if (cleanFile?.endsWith("house-v2.css")) {
        ensureTailwindLayerOrder(root, AtRuleCtor);
        return;
      }
      if (!cleanFile?.endsWith("house-calendar.css")) return;
      root.walkComments((comment) => {
        comment.remove();
      });
      root.walkAtRules("layer", (rule) => {
        if (
          rule.params === "components" &&
          rule.source?.input.file?.includes("/design-system/css/parts/")
        )
          rule.replaceWith(...(rule.nodes ?? []));
      });
      root.walkAtRules("scope", (rule) => {
        rule.params = `(${scope}:is(${rule.params
          .slice(1, -1)
          .replace(appearance, appearanceAttribute)}))`;
      });
      root.walkRules((rule) => {
        rule.selector = rule.selector.replace(appearance, appearanceAttribute);
      });
      root.walkRules((rule) => {
        for (
          let parent: typeof root.parent | typeof rule.parent = rule.parent;
          parent;
          parent = parent.parent
        ) {
          if (
            parent.type === "rule" ||
            (parent.type === "atrule" && parent.name.includes("keyframes"))
          )
            return;
        }
        rule.selectors = rule.selectors.map((selector) => {
          if (selector.includes("[data-house-calendar")) return selector;
          if (selector.startsWith(":scope")) return selector;
          if (selector.includes(":root"))
            return selector.replace(/:root/g, `:where(${scope})`);
          return /^[.[:]/.test(selector)
            ? `:is(:where(${scope})${selector}, :where(${scope}) ${selector})`
            : `:where(${scope}) ${selector}`;
        });
      });
      ensureTailwindLayerOrder(root, AtRuleCtor);
    },
  };
}
