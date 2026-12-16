import type { Plugin, Rule } from "postcss";

const scope = ":where([data-house-mail])";
const entries = /(?:^|\/)house\/house-[a-z-]+\.css$/;
const paint =
  /^(?:--|color$|background(?:-color)?$|border-(?:color|radius)$|corner-shape$|box-shadow$|outline(?:-color|-style|-width|-offset)?$|font-(?:family|size|weight)$|text-decoration(?:-color|-line|-style)?$)/;
const aliases: Record<string, string> = {
  button: "button",
  "icon-button": "button[aria-label]",
  "menu-popup": '[data-house-mail-surface="menu"]',
  "menu-item": ':is([role="menuitem"], [role="option"])',
  "menu-checkbox-item": '[role="menuitemcheckbox"]',
  "menu-radio-item": '[role="menuitemradio"]',
  "menu-submenu-trigger": '[role="menuitem"][aria-haspopup="menu"]',
  "menu-separator": '[role="separator"]',
  "tooltip-popup": '[data-house-mail-surface="tooltip"]',
  "popover-popup": '[data-house-mail-surface="popover"]',
  "dialog-popup":
    ':is([data-house-mail-surface="dialog"], [data-house-mail-surface="alert"])',
  "alert-dialog-popup": '[data-house-mail-surface="alert"]',
  input: 'input:not([type="checkbox"]):not([type="radio"])',
  "input-control": 'input:not([type="checkbox"]):not([type="radio"])',
  separator: '[role="separator"]:not([aria-valuenow])',
};
const partClass = new RegExp(
  `\\.(${Object.keys(aliases)
    .sort((a, b) => b.length - a.length)
    .join("|")})(?![\\w-])`,
  "g",
);

function isPart(rule: Rule) {
  return (
    rule.source?.input.file?.includes("/design-system/css/parts/") ?? false
  );
}

function adaptPart(rule: Rule) {
  if (!isPart(rule)) return;
  if (!partClass.test(rule.selector)) {
    partClass.lastIndex = 0;
    rule.remove();
    return;
  }
  partClass.lastIndex = 0;
  rule.selector = rule.selector
    .replace(partClass, (matched, name: string) => aliases[name] ?? matched)
    .replace(
      /\[data-active\]/g,
      ':is([data-active="true"], .is-active, [aria-current="page"])',
    )
    .replace(/\[data-popup-open\]/g, '[data-state="open"]')
    .replace(/\[data-disabled\]/g, ":is([data-disabled], :disabled)")
    .replace(
      /\[data-variant="ghost"\]/g,
      ':is([data-variant="ghost"], :not([data-variant]))',
    );
  rule.walkDecls((decl) => {
    if (!paint.test(decl.prop)) decl.remove();
  });
  if (!rule.nodes.length) rule.remove();
}

export function scopeMailHouseStyles(): Plugin {
  return {
    postcssPlugin: "mail-house-scope",
    Once(root) {
      if (!entries.test(root.source?.input.file ?? "")) return;
      root.walkComments((comment) => {
        comment.remove();
      });
      root.walkAtRules("layer", (layer) => {
        if (layer.params === "components" && layer.nodes) {
          const file = layer.source?.input.file ?? "";
          if (file.includes("/design-system/css/parts/"))
            layer.replaceWith(...layer.nodes);
        }
      });
      root.walkRules((rule) => {
        adaptPart(rule);
        if (!rule.parent) return;
        for (
          let parent: typeof root.parent | typeof rule.parent = rule.parent;
          parent;
          parent = parent.parent
        ) {
          if (parent.type === "rule") return;
          if (parent.type === "atrule" && parent.name.includes("keyframes"))
            return;
        }
        const part = isPart(rule);
        rule.selectors = rule.selectors.map((selector) => {
          if (selector.includes("[data-house-mail")) return selector;
          if (selector.includes(":root"))
            return selector.replace(/:root/g, scope);
          if (/^\.(dark|light)(?:\W|$)/.test(selector))
            return selector.replace(/^(\.(?:dark|light))/, `$1 ${scope}`);
          if (selector.includes("::"))
            return `${part ? "[data-house-mail]" : scope} ${selector}`;
          return `${part ? "[data-house-mail]" : scope} :is(${selector})`;
        });
      });
    },
  };
}
