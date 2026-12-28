import path from "node:path";
import { fileURLToPath } from "node:url";

import { type Plugin, runnerImport } from "vite";

const guides = fileURLToPath(
  new URL("./components/store-site/guides/", import.meta.url),
);
const full = path.join(guides, "groups/index.ts");
const virtual = {
  "virtual:guide-summary": "guideSummary",
  "virtual:guide-cards": "guideCards",
} as const;

/**
 * Gives the browser a summary of the guides in place of all of them. The server
 * build keeps every guide, so pages still arrive as complete HTML.
 */
/** `swap: false` serves only the virtual modules, for tests. */
export function guideSplitPlugin({ swap = true } = {}): Plugin {
  return {
    name: "docs-guide-split",
    enforce: "pre",
    config: () =>
      swap ? { define: { "import.meta.env.GUIDES_SPLIT": "true" } } : {},
    async resolveId(source, importer, options) {
      if (source in virtual) return "\0" + source;
      if (!swap || this.environment.name !== "client") return;
      if (!source.includes("groups")) return;
      const found = await this.resolve(source, importer, {
        ...options,
        skipSelf: true,
      });
      if (found && path.normalize(found.id) === full)
        return path.join(guides, "groups/client.ts");
    },
    async load(id) {
      const name = id.slice(1) as keyof typeof virtual;
      if (!id.startsWith("\0") || !(name in virtual)) return;
      const options = { configFile: false } as const;
      const { module: data } = await runnerImport<{ groups: unknown }>(
        full,
        options,
      );
      const { module: summary } = await runnerImport<
        Partial<Record<string, (groups: unknown) => unknown>>
      >(path.join(guides, "summary.ts"), options);
      const make = summary[virtual[name]];
      if (!make) throw new Error("Missing " + virtual[name]);
      return "export default " + JSON.stringify(make(data.groups));
    },
  };
}
