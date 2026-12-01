import { fail } from "@agent-native/core/action";
import {
  generate,
  parse as parseCss,
  walk,
  type Atrule,
  type CssNode,
  type Rule,
} from "css-tree";
import { parse, type DefaultTreeAdapterTypes } from "parse5";
import { z } from "zod";

const offsetRange = z.object({
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
});
const declarationSchema = z.object({
  authoredValue: z.string(),
  important: z.boolean(),
  media: z.array(z.string()),
  declarationRange: offsetRange,
  valueRange: offsetRange,
});
const excludedSource = z.enum([
  "stylesheet-link",
  "css-import",
  "style-attribute",
  "other-selector",
  "other-rule-context",
  "property-registration",
  "foreign-style",
]);
export const rootVariableSourcesSchema = z.object({
  declarations: z.array(declarationSchema),
  truncated: z.boolean(),
  uninspectedSources: z.array(excludedSource),
});

export function rootCssVariableSources(
  html: string,
  property: string,
): z.infer<typeof rootVariableSourcesSchema> {
  const declarations: z.infer<typeof declarationSchema>[] = [];
  const excluded = new Set<z.infer<typeof excludedSource>>();
  const styles: DefaultTreeAdapterTypes.Element[] = [];
  const pending: DefaultTreeAdapterTypes.Node[] = [
    parse(html, { sourceCodeLocationInfo: true }),
  ];
  while (pending.length) {
    const node = pending.pop();
    if (!node || !("childNodes" in node)) continue;
    if ("tagName" in node) {
      const attr = (name: string) =>
        node.attrs.find((a) => a.name === name)?.value;
      if (attr("style") !== undefined) excluded.add("style-attribute");
      if (
        node.tagName === "link" &&
        attr("rel")?.toLowerCase().split(/\s+/).includes("stylesheet")
      )
        excluded.add("stylesheet-link");
      if (node.tagName === "style") {
        if (node.namespaceURI !== "http://www.w3.org/1999/xhtml")
          excluded.add("foreign-style");
        else if (
          !attr("type") ||
          attr("type")?.trim().toLowerCase() === "text/css"
        )
          styles.push(node);
      }
    }
    for (const child of node.childNodes) pending.push(child);
  }
  styles.sort(
    (a, b) =>
      (a.sourceCodeLocation?.startOffset ?? 0) -
      (b.sourceCodeLocation?.startOffset ?? 0),
  );
  let truncated = false;
  for (const style of styles) {
    const loc = style.sourceCodeLocation;
    if (!loc?.startTag) continue;
    const start = loc.startTag.endOffset;
    const css = html.slice(start, loc.endTag?.startOffset ?? loc.endOffset);
    const sheet = parseCss(css, {
      positions: true,
      parseAtrulePrelude: false,
      onParseError: () =>
        fail("A style block contains CSS the source inspector cannot parse.", {
          statusCode: 422,
          errorCode: "css_source_unreadable",
        }),
    });
    const ancestors: Array<Atrule | Rule> = [];
    const elementMedia = style.attrs
      .find((a) => a.name === "media")
      ?.value.trim();
    walk(sheet, {
      enter(n: CssNode) {
        if (n.type === "Rule" || n.type === "Atrule") {
          ancestors.push(n);
          if (n.type === "Atrule") {
            const name = n.name.toLowerCase();
            if (name === "import") excluded.add("css-import");
            if (
              name === "property" &&
              n.prelude &&
              generate(n.prelude).trim() === property
            )
              excluded.add("property-registration");
          }
        }
        if (n.type !== "Declaration" || n.property !== property) return;
        const owner = ancestors.length
          ? ancestors[ancestors.length - 1]
          : undefined;
        if (
          owner?.type !== "Rule" ||
          generate(owner.prelude).toLowerCase() !== ":root"
        ) {
          excluded.add("other-selector");
          return;
        }
        const media = elementMedia ? [elementMedia] : [];
        for (const ancestor of ancestors.slice(0, -1)) {
          if (
            ancestor.type !== "Atrule" ||
            ancestor.name.toLowerCase() !== "media" ||
            !ancestor.prelude
          ) {
            excluded.add("other-rule-context");
            return;
          }
          media.push(generate(ancestor.prelude).trim());
        }
        if (declarations.length === 32) {
          truncated = true;
          return;
        }
        if (!n.loc || !n.value.loc)
          fail("Declaration has no authored source range.", {
            statusCode: 422,
            errorCode: "css_source_unreadable",
          });
        const important =
          n.important === true ||
          (typeof n.important === "string" &&
            n.important.toLowerCase() === "important");
        const valueRange = {
          start: start + n.value.loc.start.offset,
          end:
            start +
            (n.important && !important
              ? n.loc.end.offset
              : n.value.loc.end.offset),
        };
        if (
          valueRange.end - valueRange.start > 4096 ||
          media.length > 8 ||
          media.some((m) => m.length > 512)
        )
          fail(
            "The authored value or its media context exceeds the supported response size.",
            { statusCode: 422, errorCode: "css_source_too_large" },
          );
        declarations.push({
          authoredValue: html.slice(valueRange.start, valueRange.end),
          important,
          media,
          declarationRange: {
            start: start + n.loc.start.offset,
            end: start + n.loc.end.offset,
          },
          valueRange,
        });
      },
      leave(n: CssNode) {
        if (n.type === "Rule" || n.type === "Atrule") ancestors.pop();
      },
    });
  }
  return { declarations, truncated, uninspectedSources: [...excluded].sort() };
}
