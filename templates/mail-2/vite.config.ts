import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { scopeHouseKitStyles } from "@agent-native/toolkit/app/house/scope-css";
import { scopeSettingsStyles } from "@agent-native/toolkit/app/house/settings-scope-css";
import { agentNative } from "@agent-native/core/vite";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig, type Plugin } from "vite";

const require = createRequire(import.meta.url);

function loadTablerIconMap(): Map<string, string> {
  const map = new Map<string, string>();
  const entry = join(
    dirname(require.resolve("@tabler/icons-react/package.json")),
    "dist",
    "esm",
    "tabler-icons-react.mjs",
  );
  const content = readFileSync(entry, "utf8");
  const lineRe =
    /^export\s*\{([^}]+)\}\s*from\s*'\.\/icons\/([^']+\.mjs)';\s*$/gm;
  let lineMatch: RegExpExecArray | null;
  while ((lineMatch = lineRe.exec(content)) !== null) {
    const exportsPart = lineMatch[1];
    const file = lineMatch[2];
    if (!exportsPart || !file) continue;
    for (const part of exportsPart.split(",")) {
      const m = part.trim().match(/^default\s+as\s+([A-Za-z0-9_$]+)$/);
      if (m?.[1]) map.set(m[1], file);
    }
  }
  return map;
}

function malformedThreadUrlPlugin(): Plugin {
  return {
    name: "mail-malformed-thread-url",
    enforce: "pre",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (request.method !== "GET" && request.method !== "HEAD") {
          next();
          return;
        }
        const url = new URL(request.url ?? "/", "http://mail.local");
        if (!isMalformedThreadUrl(url.pathname)) {
          next();
          return;
        }
        url.pathname = escapeMalformedThreadUrl(url.pathname);
        response.statusCode = 302;
        response.setHeader("Location", `${url.pathname}${url.search}`);
        response.end();
      });
    },
  };
}

function directTablerIconsPlugin(): Plugin {
  let iconMap: Map<string, string> | undefined;
  return {
    name: "direct-tabler-icons",
    enforce: "pre",
    apply: "build",
    transform(code, id) {
      if (!code.includes("@tabler/icons-react")) return null;
      const cleanId = id.split("?")[0] ?? id;
      if (!/\.(?:[cm]?[jt]sx?)$/.test(cleanId)) return null;
      if (cleanId.includes("@tabler/icons-react")) return null;
      iconMap ??= loadTablerIconMap();
      const map = iconMap;
      const next = code.replace(
        /\bimport\s*\{([^}]+)\}\s*from\s*["']@tabler\/icons-react["'];?/g,
        (full, rawSpecs: string) => {
          const specs = rawSpecs
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          if (specs.length === 0) return full;
          if (specs.some((s) => /^type\s+/.test(s))) return full;
          const direct: string[] = [];
          const fallback: string[] = [];
          for (const spec of specs) {
            const m = spec.match(
              /^([A-Za-z0-9_$]+)(?:\s+as\s+([A-Za-z0-9_$]+))?$/,
            );
            const exported = m?.[1];
            const local = m?.[2] ?? exported;
            const file = exported ? map.get(exported) : undefined;
            if (file && local) {
              direct.push(
                `import ${local} from "@tabler/icons-react/dist/esm/icons/${file}";`,
              );
            } else {
              fallback.push(spec);
            }
          }
          if (direct.length === 0) return full;
          if (fallback.length > 0) {
            direct.push(
              `import { ${fallback.join(", ")} } from "@tabler/icons-react";`,
            );
          }
          return direct.join("\n");
        },
      );
      return next !== code ? { code: next, map: null } : null;
    },
  };
}

function lazyToolkitBoundariesPlugin(): Plugin {
  return {
    name: "lazy-toolkit-boundaries",
    enforce: "pre",
    apply: "build",
    transform(code, id) {
      const cleanId = (id.split("?")[0] ?? id).replace(/\\/g, "/");
      if (cleanId.endsWith("/app/shared/AppShellSkeleton.tsx")) {
        const next = code
          .replace(
            'import { PromptHome } from "../../app-shell/PromptHome.js";',
            'import { Suspense as __AnSuspense, lazy as __anLazy, type ComponentProps as __AnProps } from "react";\nconst __PromptHomeLazy = __anLazy(() => import("../../app-shell/PromptHome.js").then((m) => ({ default: m.PromptHome })));\nfunction PromptHome(props: __AnProps<typeof __PromptHomeLazy>) { return <__AnSuspense fallback={null}><__PromptHomeLazy {...props} /></__AnSuspense>; }',
          )
          .replace(
            'import { AgentSuggestionBar } from "../../composer/AgentSuggestionBar.js";',
            'const __AgentSuggestionBarLazy = __anLazy(() => import("../../composer/AgentSuggestionBar.js").then((m) => ({ default: m.AgentSuggestionBar })));\nfunction AgentSuggestionBar(props: __AnProps<typeof __AgentSuggestionBarLazy>) { return <__AnSuspense fallback={null}><__AgentSuggestionBarLazy {...props} /></__AnSuspense>; }',
          );
        if (next !== code) return { code: next, map: null };
      }
      if (cleanId.endsWith("/app/chat/ConnectToYourAgent.tsx")) {
        const next = code.replace(
          'import { McpHostMark } from "../resources/McpAccessSettings.js";',
          'import { Suspense as __AnSuspense, lazy as __anLazy, type ComponentProps as __AnProps } from "react";\nconst __McpHostMarkLazy = __anLazy(() => import("../resources/McpAccessSettings.js").then((m) => ({ default: m.McpHostMark })));\nfunction McpHostMark(props: __AnProps<typeof __McpHostMarkLazy>) { return <__AnSuspense fallback={null}><__McpHostMarkLazy {...props} /></__AnSuspense>; }',
        );
        if (next !== code) return { code: next, map: null };
      }
      return null;
    },
  };
}

import { scopeMailHouseStyles } from "./app/house/house-css.ts";
import {
  escapeMalformedThreadUrl,
  isMalformedThreadUrl,
} from "./shared/malformed-thread-url.ts";

const reactRouterPlugins = reactRouter as unknown as () => any[];
const agentNativePlugins = agentNative as unknown as (
  options?: Parameters<typeof agentNative>[0],
) => any[];
const workspaceAgentKit = resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "../../packages/agentkit",
);

function appSource(): string {
  const configured = process.env.AGENT_NATIVE_BUILD_ID;
  if (configured) return configured;
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: fileURLToPath(new URL(".", import.meta.url)),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "development";
  }
}

export default defineConfig(({ command }) => ({
  css: {
    postcss: {
      plugins: [
        scopeSettingsStyles(),
        scopeMailHouseStyles(),
        scopeHouseKitStyles("mail-2", "house-v2.css"),
      ],
    },
  },
  define: {
    __MAIL_APP_SOURCE__: JSON.stringify(appSource()),
  },
  optimizeDeps: {
    include: [
      "dexie",
      "zod",
      "@agent-native/toolkit > @base-ui/react",
      "@agent-native/toolkit > culori",
      "@agent-native/toolkit > date-fns",
      "@agent-native/toolkit > highlight.js",
      "@agent-native/toolkit > react-day-picker",
      "@agent-native/toolkit > recharts",
      "react-markdown",
      "remark-gfm",
    ],
  },
  server: {
    warmup: {
      clientFiles: [
        "./app/entry.client.tsx",
        "./app/root.tsx",
        "./app/routes/mail-workspace.tsx",
        "./app/components/mail/MailWorkspace.tsx",
      ],
      ssrFiles: ["./app/root.tsx", "./app/routes/mail-workspace.tsx"],
    },
    fs: {
      allow: existsSync(resolve(workspaceAgentKit, "package.json"))
        ? [workspaceAgentKit]
        : [],
    },
  },
  plugins: [
    directTablerIconsPlugin(),
    malformedThreadUrlPlugin(),
    lazyToolkitBoundariesPlugin(),
    ...reactRouterPlugins(),
    ...agentNativePlugins({
      ...(command === "build" ? { routeWarmup: "intent" } : {}),
      ssrStubs: ["shiki"],
    }),
    {
      name: "lazy-toolkit-locales",
      config: () => ({
        define: { __AGENT_NATIVE_LAZY_TOOLKIT_LOCALES__: "true" },
      }),
    },
  ],
}));
