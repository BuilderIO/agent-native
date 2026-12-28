import { agentNative } from "@agent-native/core/vite";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

import { reviewCards } from "./app/components/store-site/guides/review-card-data";
import { betaNoindexHeadersPlugin } from "./app/vite-beta-noindex-plugin";
import { modsIndexRevisionPlugin } from "./app/vite-mods-index-plugin";
import { sitemapPlugin } from "./app/vite-sitemap-plugin";
import { prerenderWorkers } from "./scripts/vite-prerender-workers";

const reactRouterPlugins = reactRouter as unknown as () => any[];
const agentNativePlugins = agentNative as unknown as (
  options?: Parameters<typeof agentNative>[0],
) => any[];

export default defineConfig({
  plugins: [
    // Precompute shared cards so the browser does not import every article
    // to build the index. Loaders and development keep the live source.
    {
      name: "docs-review-cards",
      apply: "build",
      enforce: "pre",
      load(id) {
        if (
          this.environment.name !== "client" ||
          !id.endsWith("/app/components/store-site/guides/review-card-data.ts")
        )
          return;
        return (
          "export const reviewCards = " + JSON.stringify(reviewCards) + ";"
        );
      },
    },
    tailwindcss(),
    prerenderWorkers(),
    ...reactRouterPlugins(),
    sitemapPlugin(),
    betaNoindexHeadersPlugin(),
    modsIndexRevisionPlugin(),
    ...agentNativePlugins({
      tailwind: false,
      // Syntax highlighting is hydrated after the document loads. Keeping
      // Shiki out of the SSR graph avoids loading its language catalog on a
      // cold docs Function just to render the initial Markdown shell.
      // These render in the browser only — the server just passes the fence
      // source through (app/components/docBlocks.tsx), and MermaidBlock draws
      // it in a post-mount effect. Core already classifies all three as
      // browser-only (BROWSER_ONLY_SERVER_LIBS), but that list stubs Nitro's
      // graph, and Vite's SSR build resolves them to relative chunk paths
      // first, so Nitro never sees the bare specifier. Stubbing here is what
      // actually reaches them. Measured on the netlify preset: server function
      // 62.8MB -> 55.9MB, and the deploy uploads two copies of it, so 125.6MB
      // -> 111.8MB. Excalidraw does not resolve from this package directly; it
      // arrives through @agent-native/core, which is why naming it still works.
      // Do not stub Tiptap or ProseMirror: Toolkit editor modules call them at
      // module scope, and SSR chunking can place them in an eagerly imported
      // server chunk even though docs do not render the editor UI.
      // lowlight stays real (core's doc block highlighter runs server-side via
      // preloadDocBlocksContent), and so do yjs/y-protocols/lib0 (core collab
      // uses yjs on the server).
      // Deliberately NOT stubbing "vgpu": the hero ocean renderer imports its
      // named exports at module scope, and a stub exports nothing, so the SSR
      // build fails on MISSING_EXPORT rather than tree-shaking cleanly. It is
      // also unnecessary -- the Dawn native adapter is reachable only through
      // the `vgpu/node` entry, which nothing here imports. The browser runtime
      // that does land in the server graph is inert JS, and
      // tests/hero-background-bundle.test.ts holds the line that matters:
      // no @vgpu/adapter-node and no .node binary in dist/server.
      ssrStubs: [
        "shiki",
        "mermaid",
        "@excalidraw/excalidraw",
        "@excalidraw/mermaid-to-excalidraw",
        "@assistant-ui/react",
      ],
      // The home page reaches these only in the browser, after Vite's startup
      // scan. Each one missing here makes the first page load 504 on stale
      // optimized deps and force a full reload once Vite re-bundles.
      optimizeDeps: {
        include: [
          "@radix-ui/react-dialog",
          "gray-matter",
          "@agent-native/core > @agent-native/agentkit > @ag-ui/core",
          "@agent-native/core > @amplitude/analytics-browser",
          "@agent-native/core > @mcp-b/webmcp-polyfill",
          "@agent-native/core > @noble/hashes/sha2.js",
          "@agent-native/core > @noble/hashes/utils.js",
          "@agent-native/core > @opentelemetry/api",
          "@agent-native/core > entities/decode",
          "@agent-native/core > idb-keyval",
          "@agent-native/toolkit > @radix-ui/react-dialog",
          "@agent-native/toolkit > @radix-ui/react-dropdown-menu",
          "@agent-native/toolkit > culori",
        ],
      },
      routeWarmup: "intent",
    }),
  ],
});
