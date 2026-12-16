import type { Config } from "@react-router/dev/config";

import { buildPrerenderPaths } from "./app/vite-sitemap-plugin";

// PR CI sets this to render every Nth page: the full ~2300-page prerender costs ~4.5 min
// and the production deploy still renders all of them.
const sampleEvery =
  Number(process.env.AGENT_NATIVE_DOCS_PRERENDER_SAMPLE_EVERY) || 1;

export default {
  appDirectory: "app",
  ssr: true,
  routeDiscovery: { mode: "initial" },
  prerender: {
    paths: () =>
      buildPrerenderPaths().filter((_, index) => index % sampleEvery === 0),
    concurrency: 8,
  },
} satisfies Config;
