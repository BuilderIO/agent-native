import typography from "@tailwindcss/typography";

const CLASS_ATTRIBUTE_WORD = /\[class~="(-?[_a-zA-Z][_a-zA-Z0-9-]*)"\]/g;

export function classWordsAsClassSelectors(selector) {
  return selector.replace(CLASS_ATTRIBUTE_WORD, ".$1");
}

function rewriteRules(value) {
  if (Array.isArray(value)) return value.map(rewriteRules);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, nested]) => [
      classWordsAsClassSelectors(key),
      rewriteRules(nested),
    ]),
  );
}

function rewriteVariant(selector) {
  if (typeof selector === "string") return classWordsAsClassSelectors(selector);
  if (Array.isArray(selector)) return selector.map(rewriteVariant);
  return selector;
}

/**
 * The official typography plugin, with its class tests written as class
 * selectors.
 *
 * The plugin keeps `not-prose` working with `[class~="not-prose"] *` inside
 * every `.prose` rule. Browsers decide what to restyle from the selector
 * alone, so that pattern tells them any change to any element's `class`
 * attribute can change how its whole subtree matches. On a page with no
 * `.prose` element at all, adding one class to the editor root restyled its
 * twenty thousand descendants, and opening one table cell's menu paid for that
 * several times.
 *
 * `[class~="not-prose"]` and `.not-prose` match the same elements, so this
 * rewrites one into the other and nothing else changes. Only a change to
 * `not-prose` itself can then restyle a subtree.
 */
export default function typographyWithClassSelectors(options) {
  const plugin = typography(options);
  return {
    ...plugin,
    handler(api) {
      return plugin.handler({
        ...api,
        addVariant: (name, selector, ...rest) =>
          api.addVariant(name, rewriteVariant(selector), ...rest),
        addComponents: (components, ...rest) =>
          api.addComponents(rewriteRules(components), ...rest),
      });
    },
  };
}

typographyWithClassSelectors.__isOptionsFunction = true;
