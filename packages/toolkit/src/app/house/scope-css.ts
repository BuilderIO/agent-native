import type { AnyNode, AtRule, Plugin, Root, Rule } from "postcss";

const houseStylesheet = /toolkit\/(?:dist|src)\/app\/house\/styles\.css$/;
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

function scopeTarget(appId?: string): string {
  return appId ? `[data-an-house-app="${appId}"]` : "[data-an-house-app]";
}

function insideKeyframes(rule: Rule): boolean {
  let parent: AnyNode | undefined = rule.parent;
  while (parent) {
    if (parent.type === "rule") return true;
    if (
      parent.type === "atrule" &&
      (parent.name.includes("keyframes") ||
        (parent.name === "scope" && parent.params.includes("[data-app-theme=")))
    ) {
      return true;
    }
    parent = parent.parent;
  }
  return false;
}

function rewriteSelector(selector: string, target: string): string {
  if (selector.includes(":scope") || selector.includes("[data-app-theme=")) {
    return selector;
  }

  if (selector.includes("[data-an-house-app")) {
    return selector.replace(/\[data-an-house-app\]/g, target);
  }

  if (selector.includes(":root")) {
    return selector.replace(/:root/g, `:where(${target})`);
  }

  const appearanceMatch = /^(\.(?:dark|light))(.*)$/.exec(selector);
  if (appearanceMatch) {
    // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
    const cls = appearanceMatch[1] ?? "";
    // oxlint-disable-next-line typescript/no-unnecessary-condition -- toolkit tsconfig does not enable noUncheckedIndexedAccess, so the type hides a value that is undefined at runtime
    const rest = appearanceMatch[2] ?? "";
    const suffix = rest.trimStart();
    if (!suffix) {
      return `:is(${cls} ${target}, ${cls}${target})`;
    }
    if (rest.startsWith(":")) {
      return `:is(${cls}${rest} ${target}, ${cls}${target}${rest})`;
    }
    return `${cls} ${target} ${suffix}`;
  }

  if (selector.includes("::")) {
    return `:where(${target}) ${selector}`;
  }

  return `:where(${target}) :is(${selector})`;
}

export function scopeHouseKitStyles(
  appId?: string,
  entry: string | readonly string[] = "house-v2.css",
): Plugin {
  const target = scopeTarget(appId);
  const entries = typeof entry === "string" ? [entry] : entry;
  return {
    postcssPlugin: "house-kit-scope",
    Once(root, { AtRule: AtRuleCtor }) {
      const file = root.source?.input.file;
      if (
        !file ||
        (!entries.some((name) => file.includes(name)) &&
          !houseStylesheet.test(file))
      )
        return;
      root.walkComments((comment) => {
        comment.remove();
      });
      root.walkRules((rule) => {
        if (insideKeyframes(rule)) return;
        rule.selectors = rule.selectors.map((selector) =>
          rewriteSelector(selector, target),
        );
      });
      ensureTailwindLayerOrder(root, AtRuleCtor);
    },
  };
}
